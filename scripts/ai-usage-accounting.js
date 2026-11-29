'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const SCHEMA = 'ai-usage-ledger-v1';

class LedgerError extends Error {
    constructor(message, line = null, field = null, exitCode = 1) {
        super(message);
        this.name = 'LedgerError';
        this.line = line;
        this.field = field;
        this.exitCode = exitCode;
    }
}

function ledgerError(message, line, field) {
    return new LedgerError(message, line, field, 1);
}

function isSafeInteger(value) {
    return Number.isSafeInteger(value) && value >= 0;
}

function canonicalUuid(value) {
    return typeof value === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
}

function canonicalTimestamp(value) {
    if (typeof value !== 'string') return false;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
    const date = new Date(value);
    return Number.isFinite(date.valueOf()) && date.toISOString() === value;
}

function validateRecord(record, line) {
    if (record === null || typeof record !== 'object' || Array.isArray(record)) {
        throw ledgerError('top-level JSON value must be an object', line, null);
    }

    if (record.schema !== SCHEMA) throw ledgerError('schema must be ai-usage-ledger-v1', line, 'schema');

    const allowed = new Set(['schema', 'id', 'timestamp', 'usd_cents', 'credits_used', 'label']);
    for (const key of Object.keys(record)) {
        if (!allowed.has(key)) throw ledgerError(`unknown field: ${key}`, line, key);
    }

    if (!canonicalUuid(record.id)) throw ledgerError('invalid canonical UUID', line, 'id');
    if (!canonicalTimestamp(record.timestamp)) throw ledgerError('invalid canonical timestamp', line, 'timestamp');
    if (!isSafeInteger(record.usd_cents)) throw ledgerError('usd_cents must be a non-negative safe integer', line, 'usd_cents');
    if (!isSafeInteger(record.credits_used)) throw ledgerError('credits_used must be a non-negative safe integer', line, 'credits_used');
    if (Object.prototype.hasOwnProperty.call(record, 'label')) {
        if (typeof record.label !== 'string' || record.label.trim().length === 0) {
            throw ledgerError('label must be a non-empty string', line, 'label');
        }
    }

    const missing = ['schema', 'id', 'timestamp', 'usd_cents', 'credits_used'].filter((key) => !Object.prototype.hasOwnProperty.call(record, key));
    if (missing.length > 0) throw ledgerError(`missing required field: ${missing[0]}`, line, missing[0]);
    return record;
}

function decodeUtf8(buffer) {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    try {
        return decoder.decode(buffer);
    } catch {
        throw ledgerError('ledger contains invalid UTF-8');
    }
}

function serializeRecord(record) {
    const keys = ['schema', 'id', 'timestamp', 'usd_cents', 'credits_used'];
    const result = {};
    for (const key of keys) result[key] = record[key];
    if (Object.prototype.hasOwnProperty.call(record, 'label')) result.label = record.label;
    return JSON.stringify(result);
}

function parseLedgerBuffer(buffer) {
    const text = decodeUtf8(buffer);
    if (text.includes('\0')) throw ledgerError('ledger contains an embedded NUL');
    if (text.length === 0) return [];

    const records = [];
    const ids = new Map();
    const lines = text.endsWith('\n') ? text.slice(0, -1).split('\n') : text.split('\n');
    for (let i = 0; i < lines.length; i += 1) {
        const lineNumber = i + 1;
        const line = lines[i];
        if (line.length === 0) throw ledgerError('blank line', lineNumber, null);
        if (line.includes('\r')) throw ledgerError('line contains a carriage return', lineNumber, null);

        let parsed;
        try {
            parsed = JSON.parse(line);
        } catch (error) {
            throw ledgerError(`malformed JSON: ${error.message}`, lineNumber, null);
        }

        const record = validateRecord(parsed, lineNumber);
        if (ids.has(record.id)) {
            throw ledgerError(`duplicate id ${record.id}; first at line ${ids.get(record.id)}, duplicate at line ${lineNumber}`, lineNumber, 'id');
        }
        ids.set(record.id, lineNumber);
        records.push(record);
    }
    return records;
}

function readLedger(filePath) {
    let buffer;
    try {
        buffer = fs.readFileSync(filePath);
    } catch (error) {
        if (error && error.code === 'ENOENT') return [];
        if (error && (error.code === 'EISDIR' || error.code === 'ENOTDIR' || error.code === 'EACCES')) {
            throw new LedgerError(`cannot read ledger: ${error.message}`, null, null, 3);
        }
        throw error;
    }
    return parseLedgerBuffer(buffer);
}

function readLedgerRequired(filePath) {
    if (!fs.existsSync(filePath)) {
        throw new LedgerError('ledger not found', null, null, 1);
    }
    return readLedger(filePath);
}

function appendRecord(filePath, record, overrides = {}) {
    const ops = Object.assign({}, fs, overrides);
    const normalized = Object.assign({}, record);
    if (normalized.label === undefined) delete normalized.label;
    validateRecord(normalized, null);

    let existing = [];
    try {
        const buffer = ops.readFileSync(filePath);
        existing = parseLedgerBuffer(buffer);
    } catch (error) {
        if (error && error.code === 'ENOENT') existing = [];
        else if (error instanceof LedgerError) throw error;
        else throw new LedgerError(`cannot read ledger: ${error.message}`, null, null, 3);
    }

    if (existing.some((existingRecord) => existingRecord.id === normalized.id)) {
        throw ledgerError(`duplicate id ${normalized.id}; append rejected before write`, null, 'id');
    }

    rewriteLedger(filePath, existing.concat(normalized), overrides);
    return normalized;
}

function rewriteLedger(filePath, records, overrides = {}) {
    const ops = Object.assign({}, fs, overrides);
    const directory = path.dirname(filePath);
    const base = path.basename(filePath);
    const tempPath = path.join(directory, `.${base}.tmp-${process.pid}-${crypto.randomBytes(6).toString('hex')}`);
    const payload = records.length === 0
        ? Buffer.alloc(0)
        : Buffer.from(`${records.map(serializeRecord).join('\n')}\n`, 'utf8');

    let fd = null;
    try {
        ops.mkdirSync(directory, { recursive: true });
        fd = ops.openSync(tempPath, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL, 0o600);
        ops.writeSync(fd, payload, 0, payload.length, null);
        ops.fsyncSync(fd);
        ops.closeSync(fd);
        fd = null;

        const written = ops.readFileSync(tempPath);
        if (!written.equals(payload)) throw new Error('written bytes differ from serialized ledger');
        parseLedgerBuffer(written);

        ops.renameSync(tempPath, filePath);
        return;
    } catch (error) {
        if (fd !== null) {
            try { ops.closeSync(fd); } catch {}
        }
        try { ops.unlinkSync(tempPath); } catch {}
        if (error instanceof LedgerError) throw error;
        throw new LedgerError(`atomic rewrite failed: ${error.message}`, null, null, 3);
    }
}

function updateRecord(filePath, id, patch) {
    if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) throw ledgerError('update patch must be an object', null, null);

    const patchKeys = new Set(['usd_cents', 'credits_used', 'timestamp', 'label', 'clearLabel']);
    for (const key of Object.keys(patch)) {
        if (!patchKeys.has(key)) throw ledgerError(`unknown field: ${key}`, null, key);
    }

    const hasClearLabel = Object.prototype.hasOwnProperty.call(patch, 'clearLabel');
    const hasLabel = Object.prototype.hasOwnProperty.call(patch, 'label');
    if (hasClearLabel && hasLabel) throw ledgerError('label and clearLabel are mutually exclusive', null, 'label');
    if (hasClearLabel && patch.clearLabel !== true) throw ledgerError('clearLabel must be true', null, 'clearLabel');

    const records = readLedgerRequired(filePath);
    const index = records.findIndex((record) => record.id === id);
    if (index === -1) throw new LedgerError('ledger record not found', null, null, 1);

    const updated = Object.assign({}, records[index]);
    for (const key of ['usd_cents', 'credits_used', 'timestamp']) {
        if (Object.prototype.hasOwnProperty.call(patch, key)) updated[key] = patch[key];
    }
    if (hasClearLabel || (hasLabel && patch.label === null)) delete updated.label;
    else if (hasLabel) updated.label = patch.label;

    validateRecord(updated, null);
    const replacement = records.slice();
    replacement[index] = updated;
    rewriteLedger(filePath, replacement);
    return updated;
}

function deleteRecord(filePath, id) {
    const records = readLedgerRequired(filePath);
    const index = records.findIndex((record) => record.id === id);
    if (index === -1) throw new LedgerError('ledger record not found', null, null, 1);

    const replacement = records.slice();
    replacement.splice(index, 1);
    rewriteLedger(filePath, replacement);
    return { deleted: true, id };
}

function co2Kg(creditsUsed) {
    const tenths = BigInt(creditsUsed) * 2n;
    return Number(tenths) / 10;
}

function withDerived(record) {
    return Object.assign({}, record, { co2_kg: co2Kg(record.credits_used) });
}

function summarize(records) {
    const totalUsd = records.reduce((sum, record) => {
        const total = sum + record.usd_cents;
        if (!Number.isSafeInteger(total) || total < 0) {
            throw ledgerError('aggregate usd_cents exceeds safe integer range', null, 'usd_cents');
        }
        return total;
    }, 0);
    const totalCredits = records.reduce((sum, record) => {
        const total = sum + record.credits_used;
        if (!Number.isSafeInteger(total) || total < 0) {
            throw ledgerError('aggregate credits_used exceeds safe integer range', null, 'credits_used');
        }
        return total;
    }, 0);
    return {
        record_count: records.length,
        usd_cents: totalUsd,
        credits_used: totalCredits,
        co2_kg: co2Kg(totalCredits),
    };
}

function filterRecords(records, options = {}) {
    return records.filter((record) => {
        if (options.label !== undefined && record.label !== options.label) return false;
        if (options.since !== undefined && record.timestamp < `${options.since}T00:00:00.000Z`) return false;
        if (options.until !== undefined && record.timestamp > `${options.until}T23:59:59.999Z`) return false;
        return true;
    });
}

const USAGE = `Usage:
  node scripts/ai-usage-accounting.js add --usd-cents <integer> --credits-used <integer> [--timestamp <UTC-ISO>] [--label <text>] [--json]
  node scripts/ai-usage-accounting.js list [--label <text>] [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--json]
  node scripts/ai-usage-accounting.js show <id> [--json]
  node scripts/ai-usage-accounting.js update <id> [--usd-cents <integer>] [--credits-used <integer>] [--label <text> | --clear-label] [--timestamp <UTC-ISO>] [--json]
  node scripts/ai-usage-accounting.js delete <id> [--json]
  node scripts/ai-usage-accounting.js summary [--label <text>] [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--json]
  node scripts/ai-usage-accounting.js validate [--json]
  node scripts/ai-usage-accounting.js --help

Global: --file <absolute-ledger-path> may appear before or after the command.`;

function usageError(message) {
    throw new LedgerError(message, null, null, 2);
}

function parseIntegerOption(name, value) {
    if (typeof value !== 'string' || !/^\d+$/.test(value)) {
        usageError(`${name} must be a non-negative integer`);
    }
    const number = Number(value);
    if (!isSafeInteger(number)) usageError(`${name} must be a non-negative safe integer`);
    return number;
}

function parseDateOption(name, value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        usageError(`${name} must be a valid YYYY-MM-DD UTC date`);
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== value) {
        usageError(`${name} must be a valid YYYY-MM-DD UTC date`);
    }
    return value;
}

function parseLabel(value) {
    if (typeof value !== 'string' || value.trim().length === 0) usageError('label must be a non-empty string');
    return value;
}

function extractGlobalOptions(argv) {
    let json = false;
    let help = false;
    let fileOverride;
    let jsonCount = 0;
    let helpCount = 0;
    const fileCount = argv.filter((arg) => arg === '--file').length;
    if (fileCount > 1) usageError('--file may be specified only once');

    const valueOptions = new Set(['--usd-cents', '--credits-used', '--timestamp', '--label', '--since', '--until']);
    const remaining = [];
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (valueOptions.has(arg)) {
            remaining.push(arg);
            if (i + 1 < argv.length) {
                remaining.push(argv[i + 1]);
                i += 1;
            }
        } else if (arg === '--json') {
            jsonCount += 1;
            if (jsonCount > 1) usageError('--json may be specified only once');
            json = true;
        } else if (arg === '--help') {
            helpCount += 1;
            if (helpCount > 1) usageError('--help may be specified only once');
            help = true;
        } else if (arg === '--file') {
            if (i + 1 >= argv.length) usageError('--file requires an absolute path');
            const value = argv[i + 1];
            i += 1;
            if (!path.isAbsolute(value)) usageError('--file must be an absolute path');
            fileOverride = value;
        } else {
            remaining.push(arg);
        }
    }
    return { json, help, remaining, fileOverride };
}

function parseCommandOptions(argv) {
    const options = {};
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (!arg.startsWith('--')) usageError(`unexpected argument: ${arg}`);
        if (arg === '--clear-label') {
            if (options.clearLabel) usageError('--clear-label may be specified only once');
            options.clearLabel = true;
            continue;
        }
        if (i + 1 >= argv.length) usageError(`${arg} requires a value`);
        const name = arg.slice(2);
        if (Object.prototype.hasOwnProperty.call(options, name)) usageError(`${arg} may be specified only once`);
        options[name] = argv[i + 1];
        i += 1;
    }
    return options;
}

function formatDollars(cents) {
    const centsBig = BigInt(cents);
    const dollars = centsBig / 100n;
    const remainder = centsBig % 100n;
    return `$${dollars}.${remainder.toString().padStart(2, '0')}`;
}

function formatHumanRecord(record) {
    const label = Object.prototype.hasOwnProperty.call(record, 'label') ? record.label : '(none)';
    return `${record.timestamp} ${formatDollars(record.usd_cents)} ${record.credits_used} credits ${co2Kg(record.credits_used).toFixed(1)} kg ${label} ${record.id}`;
}

function printJson(value) {
    process.stdout.write(`${JSON.stringify(value)}\n`);
}

function printError(error) {
    let message = error instanceof Error ? error.message : String(error);
    if (error instanceof LedgerError && error.line !== null) {
        message = `ledger line ${error.line}: ${message}`;
        if (error.field !== null) message += ` (field: ${error.field})`;
    } else if (error instanceof LedgerError && error.field !== null) {
        message += ` (field: ${error.field})`;
    }
    process.stderr.write(`${message}\n`);
}

function jsonError(error) {
    const ledgerError = error instanceof LedgerError;
    const result = {
        status: 'error',
        exitCode: ledgerError ? error.exitCode : 4,
        message: error instanceof Error ? error.message : String(error),
    };
    if (ledgerError) {
        if (error.line !== null) result.line = error.line;
        if (error.field !== null) result.field = error.field;
    }
    printJson(result);
}

function argvRequestsJson(argv) {
    const valueOptions = new Set(['--usd-cents', '--credits-used', '--timestamp', '--label', '--since', '--until', '--file']);
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (valueOptions.has(arg)) i += 1;
        else if (arg === '--json') return true;
    }
    return false;
}

function resolveLedger(fileOverride) {
    return fileOverride || path.join(__dirname, '..', '.ai-usage.jsonl');
}

function runCli(argv) {
    const global = extractGlobalOptions(argv);
    if (global.help) {
        process.stdout.write(`${USAGE}\n`);
        return 0;
    }

    const [command, ...tail] = global.remaining;
    if (!command) throw usageError('missing command');

    const ledger = resolveLedger(global.fileOverride);
    if (command === 'add') {
        const options = parseCommandOptions(tail);
        const allowed = new Set(['usd-cents', 'credits-used', 'timestamp', 'label']);
        for (const key of Object.keys(options)) if (!allowed.has(key) && key !== 'json') usageError(`unknown option: --${key}`);
        if (!Object.prototype.hasOwnProperty.call(options, 'usd-cents')) usageError('--usd-cents is required');
        if (!Object.prototype.hasOwnProperty.call(options, 'credits-used')) usageError('--credits-used is required');

        const timestamp = options.timestamp === undefined ? new Date().toISOString() : options.timestamp;
        if (!canonicalTimestamp(timestamp)) usageError('timestamp must be canonical UTC ISO-8601 milliseconds ending in Z');
        const record = {
            schema: SCHEMA,
            id: crypto.randomUUID(),
            timestamp,
            usd_cents: parseIntegerOption('--usd-cents', options['usd-cents']),
            credits_used: parseIntegerOption('--credits-used', options['credits-used']),
        };
        if (options.label !== undefined) record.label = parseLabel(options.label);
        const added = appendRecord(ledger, record);
        if (global.json) printJson(withDerived(added));
        else process.stdout.write(`Added ${added.id}\n`);
        return 0;
    }

    if (command === 'list') {
        const options = parseCommandOptions(tail);
        for (const key of Object.keys(options)) if (!new Set(['label', 'since', 'until']).has(key)) usageError(`unknown option: --${key}`);
        let since;
        let until;
        if (options.since !== undefined) since = parseDateOption('--since', options.since);
        if (options.until !== undefined) until = parseDateOption('--until', options.until);
        if (since !== undefined && until !== undefined && since > until) usageError('--since must not be after --until');
        const records = filterRecords(readLedger(ledger), {
            label: options.label,
            since,
            until,
        });
        records.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        if (options.label !== undefined) {
            const exactLabel = parseLabel(options.label);
            const filtered = records.filter((record) => record.label === exactLabel);
            if (global.json) printJson(filtered.map(withDerived));
            else for (const record of filtered) process.stdout.write(`${formatHumanRecord(record)}\n`);
            return 0;
        }
        if (global.json) printJson(records.map(withDerived));
        else for (const record of records) process.stdout.write(`${formatHumanRecord(record)}\n`);
        return 0;
    }

    if (command === 'show') {
        if (tail.length === 0) usageError('show requires an id');
        const id = tail[0];
        if (tail.length > 1) {
            const options = parseCommandOptions(tail.slice(1));
            for (const key of Object.keys(options)) usageError(`unknown option: --${key}`);
        }
        if (!canonicalUuid(id)) usageError('id must be a canonical UUID');
        const records = readLedgerRequired(ledger);
        const record = records.find((item) => item.id === id);
        if (!record) throw new LedgerError('ledger record not found', null, null, 1);
        if (global.json) printJson(withDerived(record));
        else process.stdout.write(`Show: ${formatHumanRecord(record)}\n`);
        return 0;
    }

    if (command === 'update') {
        if (tail.length === 0) usageError('update requires an id');
        const id = tail[0];
        if (!canonicalUuid(id)) usageError('id must be a canonical UUID');
        const options = parseCommandOptions(tail.slice(1));
        const allowed = new Set(['usd-cents', 'credits-used', 'timestamp', 'label']);
        for (const key of Object.keys(options)) {
            if (key === 'clearLabel') continue;
            if (!allowed.has(key)) usageError(`unknown option: --${key}`);
        }
        if (options.label !== undefined && options.clearLabel) usageError('--label and --clear-label are mutually exclusive');
        if (Object.keys(options).length === 0) usageError('update requires at least one patch option');

        const patch = {};
        if (options['usd-cents'] !== undefined) patch.usd_cents = parseIntegerOption('--usd-cents', options['usd-cents']);
        if (options['credits-used'] !== undefined) patch.credits_used = parseIntegerOption('--credits-used', options['credits-used']);
        if (options.timestamp !== undefined) {
            if (!canonicalTimestamp(options.timestamp)) usageError('timestamp must be canonical UTC ISO-8601 milliseconds ending in Z');
            patch.timestamp = options.timestamp;
        }
        if (options.label !== undefined) patch.label = parseLabel(options.label);
        if (options.clearLabel) patch.label = undefined;

        let updated;
        const records = readLedgerRequired(ledger);
        const index = records.findIndex((record) => record.id === id);
        if (index === -1) throw new LedgerError('ledger record not found', null, null, 1);
        const next = Object.assign({}, records[index], patch);
        if (options.clearLabel) delete next.label;
        validateRecord(next, null);
        const replacement = records.slice();
        replacement[index] = next;
        rewriteLedger(ledger, replacement);
        updated = next;
        if (global.json) printJson(withDerived(updated));
        else process.stdout.write(`Updated ${updated.id}\n`);
        return 0;
    }

    if (command === 'delete') {
        if (tail.length === 0) usageError('delete requires an id');
        const id = tail[0];
        if (tail.length > 1) {
            const options = parseCommandOptions(tail.slice(1));
            for (const key of Object.keys(options)) usageError(`unknown option: --${key}`);
        }
        if (!canonicalUuid(id)) usageError('id must be a canonical UUID');
        const deleted = deleteRecord(ledger, id);
        if (global.json) printJson(deleted);
        else process.stdout.write(`Deleted ${deleted.id}\n`);
        return 0;
    }

    if (command === 'summary') {
        const options = parseCommandOptions(tail);
        for (const key of Object.keys(options)) if (!new Set(['label', 'since', 'until']).has(key)) usageError(`unknown option: --${key}`);
        let since;
        let until;
        if (options.since !== undefined) since = parseDateOption('--since', options.since);
        if (options.until !== undefined) until = parseDateOption('--until', options.until);
        if (since !== undefined && until !== undefined && since > until) usageError('--since must not be after --until');
        let records = filterRecords(readLedger(ledger), { label: options.label, since, until });
        if (options.label !== undefined) records = records.filter((record) => record.label === parseLabel(options.label));
        const summary = summarize(records);
        if (global.json) printJson(summary);
        else process.stdout.write(`${summary.record_count} records | ${formatDollars(summary.usd_cents)} | ${summary.credits_used} credits | ${summary.co2_kg.toFixed(1)} kg\n`);
        return 0;
    }

    if (command === 'validate') {
        if (tail.length > 0) {
            const options = parseCommandOptions(tail);
            for (const key of Object.keys(options)) usageError(`unknown option: --${key}`);
        }
        const records = readLedger(ledger);
        if (global.json) printJson({ valid: true, record_count: records.length });
        else process.stdout.write(`Valid: ${records.length} records\n`);
        return 0;
    }

    throw usageError(`unknown command: ${command}`);
}

module.exports = {
    SCHEMA,
    LedgerError,
    readLedger,
    readLedgerRequired,
    appendRecord,
    rewriteLedger,
    updateRecord,
    deleteRecord,
    summarize,
    filterRecords,
    withDerived,
    validateRecord,
    parseLedgerBuffer,
    serializeRecord,
    canonicalTimestamp,
    canonicalUuid,
    resolveLedger,
    co2Kg,
    formatDollars,
};

if (require.main === module) {
    let exitCode = 0;
    try {
        exitCode = runCli(process.argv.slice(2));
    } catch (error) {
        if (error instanceof LedgerError) {
            exitCode = error.exitCode;
            if (argvRequestsJson(process.argv.slice(2))) jsonError(error);
            else printError(error);
        } else {
            exitCode = 4;
            if (argvRequestsJson(process.argv.slice(2))) jsonError(error);
            else process.stderr.write(`internal error: ${error instanceof Error ? error.message : String(error)}\n`);
        }
    }
    process.exitCode = exitCode;
}
