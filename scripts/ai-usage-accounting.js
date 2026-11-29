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
        if (error && (error.code === 'EISDIR' || error.code === 'EACCES')) {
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

function appendRecord(filePath, record) {
    const normalized = Object.assign({}, record);
    if (normalized.label === undefined) delete normalized.label;
    validateRecord(normalized, null);

    let existing = Buffer.alloc(0);
    try {
        existing = fs.readFileSync(filePath);
    } catch (error) {
        if (error.code !== 'ENOENT') {
            throw new LedgerError(`cannot read ledger: ${error.message}`, null, null, 3);
        }
    }
    if (existing.length > 0) parseLedgerBuffer(existing);

    const line = Buffer.from(`${serializeRecord(normalized)}\n`, 'utf8');
    const needsSeparator = existing.length > 0 && existing[existing.length - 1] !== 10;
    const payload = needsSeparator ? Buffer.concat([Buffer.from('\n'), line]) : line;

    let fd;
    try {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fd = fs.openSync(filePath, fs.constants.O_WRONLY | fs.constants.O_APPEND | fs.constants.O_CREAT, 0o600);
        fs.writeSync(fd, payload, 0, payload.length, null);
        fs.fsyncSync(fd);
        fs.closeSync(fd);
        fd = null;
    } catch (error) {
        if (fd !== null) {
            try { fs.closeSync(fd); } catch {}
        }
        throw new LedgerError(`append failed: ${error.message}`, null, null, 3);
    }

    const rewritten = fs.readFileSync(filePath);
    parseLedgerBuffer(rewritten);
    return normalized;
}

function rewriteLedger(filePath, records) {
    const directory = path.dirname(filePath);
    const base = path.basename(filePath);
    const tempPath = path.join(directory, `.${base}.tmp-${process.pid}-${crypto.randomBytes(6).toString('hex')}`);
    const payload = records.length === 0
        ? Buffer.alloc(0)
        : Buffer.from(`${records.map(serializeRecord).join('\n')}\n`, 'utf8');

    let fd = null;
    try {
        fs.mkdirSync(directory, { recursive: true });
        fd = fs.openSync(tempPath, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL, 0o600);
        fs.writeSync(fd, payload, 0, payload.length, null);
        fs.fsyncSync(fd);
        fs.closeSync(fd);
        fd = null;

        const written = fs.readFileSync(tempPath);
        if (!written.equals(payload)) throw new Error('written bytes differ from serialized ledger');
        parseLedgerBuffer(written);

        fs.renameSync(tempPath, filePath);
        return;
    } catch (error) {
        if (fd !== null) {
            try { fs.closeSync(fd); } catch {}
        }
        try { fs.unlinkSync(tempPath); } catch {}
        if (error instanceof LedgerError) throw error;
        throw new LedgerError(`atomic rewrite failed: ${error.message}`, null, null, 3);
    }
}

function updateRecord(filePath, id, patch) {
    const records = readLedgerRequired(filePath);
    const index = records.findIndex((record) => record.id === id);
    if (index === -1) throw new LedgerError('ledger record not found', null, null, 1);

    const updated = Object.assign({}, records[index], patch);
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

function withDerived(record) {
    return Object.assign({}, record, { co2_kg: record.credits_used * 0.2 });
}

function summarize(records) {
    const totalUsd = records.reduce((sum, record) => sum + record.usd_cents, 0);
    const totalCredits = records.reduce((sum, record) => sum + record.credits_used, 0);
    return {
        record_count: records.length,
        usd_cents: totalUsd,
        credits_used: totalCredits,
        co2_kg: totalCredits * 0.2,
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
};
