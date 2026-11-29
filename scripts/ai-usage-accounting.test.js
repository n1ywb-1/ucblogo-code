'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const core = require('./ai-usage-accounting.js');

function cliTestEnv(t) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-cli-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const ledger = path.join(dir, 'ledger.jsonl');
    const script = path.join(__dirname, 'ai-usage-accounting.js');
    const run = (args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', cwd: os.tmpdir() });
    return { dir, ledger, run };
}

function writeSeed(ledger) {
    const seed = [
        { schema: 'ai-usage-ledger-v1', id: '00000000-0000-4000-8000-000000000001', timestamp: '2026-11-28T00:00:00.000Z', usd_cents: 125, credits_used: 10, label: 'Planning' },
        { schema: 'ai-usage-ledger-v1', id: '00000000-0000-4000-8000-000000000002', timestamp: '2026-11-28T23:59:59.999Z', usd_cents: 250, credits_used: 20 },
        { schema: 'ai-usage-ledger-v1', id: '00000000-0000-4000-8000-000000000003', timestamp: '2026-11-29T12:00:00.000Z', usd_cents: 875, credits_used: 0, label: 'planning' },
    ];
    fs.writeFileSync(ledger, `${seed.map((record) => JSON.stringify(record)).join('\n')}\n`);
}

test('missing ledger is a valid empty ledger', (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-core-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

    const ledger = path.join(dir, 'missing.jsonl');
    assert.deepEqual(core.readLedger(ledger), []);
    assert.equal(fs.existsSync(ledger), false);
});

test('strict validation rejects malformed JSON Lines with line and field details', () => {
    assert.throws(() => core.parseLedgerBuffer(Buffer.from('{"bad":true}\n')), (error) =>
        error instanceof core.LedgerError && error.line === 1 && error.field === 'schema');
    assert.throws(() => core.parseLedgerBuffer(Buffer.from('\n')), (error) =>
        error instanceof core.LedgerError && error.line === 1);
    assert.throws(() => core.parseLedgerBuffer(Buffer.from('[1,2]\n')), (error) =>
        error instanceof core.LedgerError && error.line === 1);
    assert.throws(() => core.parseLedgerBuffer(Buffer.from('{}\n')), (error) =>
        error instanceof core.LedgerError && error.field !== null);
});

test('strict validation rejects duplicate IDs', () => {
    const record = '"schema":"ai-usage-ledger-v1","id":"00000000-0000-4000-8000-000000000001","timestamp":"2026-11-28T00:00:00.000Z","usd_cents":125,"credits_used":10';
    assert.throws(() => core.parseLedgerBuffer(Buffer.from(`{${record}}\n{${record}}\n`)), (error) =>
        error instanceof core.LedgerError && error.field === 'id' && /duplicate id/.test(error.message));
});

test('append validates and leaves the original line unchanged', (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-core-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const ledger = path.join(dir, 'ledger.jsonl');

    const record = {
        schema: core.SCHEMA,
        id: '00000000-0000-4000-8000-000000000001',
        timestamp: '2026-11-28T18:26:23.123Z',
        usd_cents: 125,
        credits_used: 10,
        label: 'Planning',
    };

    core.appendRecord(ledger, record);
    const bytes = fs.readFileSync(ledger, 'utf8');
    assert.equal(bytes, `${JSON.stringify(record)}\n`);
    core.appendRecord(ledger, Object.assign({}, record, {
        id: '00000000-0000-4000-8000-000000000002',
        timestamp: '2026-11-29T12:00:00.123Z',
        usd_cents: 250,
        credits_used: 20,
    }, { label: undefined }));

    const rewritten = fs.readFileSync(ledger, 'utf8');
    assert.equal(rewritten.startsWith(bytes), true);
    assert.equal(rewritten.endsWith('\n'), true);
    assert.equal(core.readLedger(ledger).length, 2);
});

test('update and delete atomically rewrite and leave no sibling temp', (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-core-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const ledger = path.join(dir, 'ledger.jsonl');

    const first = {
        schema: core.SCHEMA,
        id: '00000000-0000-4000-8000-000000000001',
        timestamp: '2026-11-28T00:00:00.000Z',
        usd_cents: 125,
        credits_used: 10,
        label: 'Planning',
    };
    const second = {
        schema: core.SCHEMA,
        id: '00000000-0000-4000-8000-000000000002',
        timestamp: '2026-11-28T23:59:59.999Z',
        usd_cents: 250,
        credits_used: 20,
    };
    core.appendRecord(ledger, first);
    core.appendRecord(ledger, second);

    const updated = core.updateRecord(ledger, first.id, { usd_cents: 150, label: 'Replacement' });
    assert.equal(updated.usd_cents, 150);
    assert.equal(updated.credits_used, 10);
    assert.equal(updated.timestamp, first.timestamp);

    assert.deepEqual(core.deleteRecord(ledger, second.id), { deleted: true, id: second.id });
    assert.deepEqual(core.readLedger(ledger), [Object.assign({}, first, { usd_cents: 150, label: 'Replacement' })]);
    assert.deepEqual(fs.readdirSync(dir).filter((name) => name.includes('.tmp-')), []);

    core.deleteRecord(ledger, first.id);
    assert.equal(fs.existsSync(ledger), true);
    assert.equal(fs.readFileSync(ledger).length, 0);
});

test('summary and inclusive UTC filters derive CO2 from credits', () => {
    const records = [
        { schema: core.SCHEMA, id: '00000000-0000-4000-8000-000000000001', timestamp: '2026-11-28T00:00:00.000Z', usd_cents: 125, credits_used: 10, label: 'Planning' },
        { schema: core.SCHEMA, id: '00000000-0000-4000-8000-000000000002', timestamp: '2026-11-28T23:59:59.999Z', usd_cents: 250, credits_used: 20 },
        { schema: core.SCHEMA, id: '00000000-0000-4000-8000-000000000003', timestamp: '2026-11-29T12:00:00.000Z', usd_cents: 875, credits_used: 0, label: 'planning' },
    ];

    assert.deepEqual(core.summarize(records), {
        record_count: 3,
        usd_cents: 1250,
        credits_used: 30,
        co2_kg: 6,
    });
    assert.equal(core.filterRecords(records, { since: '2026-11-28', until: '2026-11-28' }).length, 2);
    assert.equal(core.filterRecords(records, { label: 'Planning' }).length, 1);
});

test('CLI --help succeeds through a subprocess', (t) => {
    const script = path.join(__dirname, 'ai-usage-accounting.js');
    const result = require('node:child_process').spawnSync(process.execPath, [script, '--help'], { encoding: 'utf8' });
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Usage:/);
    assert.equal(result.stderr, '');
});

test('CLI add, list, show, update, delete, summary, and validate use temp ledgers', (t) => {
    const { dir, ledger, run } = cliTestEnv(t);

    let result = run(['--file', ledger, 'add', '--usd-cents', '125', '--credits-used', '10', '--timestamp', '2026-11-28T18:26:23.123Z', '--label', 'Planning']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^Added [0-9a-f-]+\n$/);
    const addedLine = fs.readFileSync(ledger, 'utf8').trim();
    const added = JSON.parse(addedLine);

    result = run(['list', '--file', ledger, '--json']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout)[0].co2_kg, 2);

    result = run(['show', added.id, '--file', ledger, '--json']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).id, added.id);

    result = run(['--file', ledger, 'update', added.id, '--usd-cents', '150', '--json']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).usd_cents, 150);

    result = run(['--file', ledger, 'update', added.id, '--clear-label', '--json']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(Object.hasOwn(JSON.parse(result.stdout), 'label'), false);

    result = run(['--file', ledger, 'summary', '--since', '2026-11-28', '--until', '2026-11-28', '--json']);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), { record_count: 1, usd_cents: 150, credits_used: 10, co2_kg: 2 });

    result = run(['validate', '--file', ledger, '--json']);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), { valid: true, record_count: 1 });

    result = run(['--file', ledger, 'delete', added.id, '--json']);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), { deleted: true, id: added.id });
    assert.equal(fs.readFileSync(ledger, 'utf8'), '');
    assert.deepEqual(fs.readdirSync(dir).filter((name) => name.includes('.tmp-')), []);
});

test('CLI seed filtering, exact labels, UTC dates, and human/JSON outputs', (t) => {
    const { ledger, run } = cliTestEnv(t);
    writeSeed(ledger);

    let result = run(['--file', ledger, 'list', '--json']);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout).map((record) => record.id), [
        '00000000-0000-4000-8000-000000000003',
        '00000000-0000-4000-8000-000000000002',
        '00000000-0000-4000-8000-000000000001',
    ]);

    result = run(['list', '--file', ledger, '--label', 'Planning', '--json']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).length, 1);

    result = run(['summary', '--file', ledger, '--since', '2026-11-28', '--until', '2026-11-28', '--json']);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), { record_count: 2, usd_cents: 375, credits_used: 30, co2_kg: 6 });

    result = run(['list', '--file', ledger]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /\$8\.75 0 credits 0\.0 kg planning/);

    result = run(['summary', '--file', ledger]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, '3 records | $12.50 | 30 credits | 6.0 kg\n');
});

test('CLI usage, missing state, malformed ledger, and file override failures use exit codes', (t) => {
    const { dir, ledger, run } = cliTestEnv(t);

    let result = run(['--file', ledger, '--file', ledger, 'validate']);
    assert.equal(result.status, 2);

    result = run(['--file', 'relative.jsonl', 'validate']);
    assert.equal(result.status, 2);

    result = run(['--file']);
    assert.equal(result.status, 2);

    result = run(['show', '00000000-0000-4000-8000-000000000001', '--file', ledger]);
    assert.equal(result.status, 1);
    assert.equal(fs.existsSync(ledger), false);

    fs.writeFileSync(ledger, '\n');
    result = run(['validate', '--file', ledger]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /line 1/);

    result = run(['--file', ledger, 'update', '00000000-0000-4000-8000-000000000001']);
    assert.equal(result.status, 2);

    result = run(['--file', ledger, 'list', '--since', '2026-11-29', '--until', '2026-11-28']);
    assert.equal(result.status, 2);

    result = run(['unknown']);
    assert.equal(result.status, 2);

    result = run([]);
    assert.equal(result.status, 2);

    assert.deepEqual(fs.readdirSync(dir).filter((name) => name.includes('.tmp-')), []);
});

test('CLI add validates labels, quantities, timestamps, and mutual options', (t) => {
    const { ledger, run } = cliTestEnv(t);

    let result = run(['add', '--file', ledger, '--usd-cents', '125', '--credits-used', '10', '--label', '   ']);
    assert.equal(result.status, 2);
    assert.equal(fs.existsSync(ledger), false);

    result = run(['add', '--file', ledger, '--usd-cents', '-1', '--credits-used', '10']);
    assert.equal(result.status, 2);
    assert.equal(fs.existsSync(ledger), false);

    result = run(['add', '--file', ledger, '--usd-cents', '9007199254740992', '--credits-used', '10']);
    assert.equal(result.status, 2);
    assert.equal(fs.existsSync(ledger), false);

    result = run(['add', '--file', ledger, '--usd-cents', '125', '--credits-used', '10', '--timestamp', '2026-02-30T00:00:00.000Z']);
    assert.equal(result.status, 2);
    assert.equal(fs.existsSync(ledger), false);

    writeSeed(ledger);
    const id = '00000000-0000-4000-8000-000000000001';
    result = run(['update', '--file', ledger, id, '--label', 'X', '--clear-label']);
    assert.equal(result.status, 2);
});

test('ENOTDIR ledger reads use file-system exit 3', (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-enotdir-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const blocker = path.join(dir, 'blocker');
    const ledger = path.join(blocker, 'ledger.jsonl');
    fs.writeFileSync(blocker, 'not a directory');

    assert.throws(() => core.readLedger(ledger), (error) =>
        error instanceof core.LedgerError && error.exitCode === 3);

    const script = path.join(__dirname, 'ai-usage-accounting.js');
    const result = spawnSync(process.execPath, [script, '--file', ledger, 'validate'], {
        encoding: 'utf8',
        cwd: os.tmpdir(),
    });
    assert.equal(result.status, 3);
});

test('script-relative ledger resolution and repository isolation', (t) => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-script-'));
    const scriptsDir = path.join(tempRoot, 'scripts');
    const otherCwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-cwd-'));
    t.after(() => {
        fs.rmSync(tempRoot, { recursive: true, force: true });
        fs.rmSync(otherCwd, { recursive: true, force: true });
    });
    fs.mkdirSync(scriptsDir);
    const copiedScript = path.join(scriptsDir, 'ai-usage-accounting.js');
    fs.copyFileSync(path.join(__dirname, 'ai-usage-accounting.js'), copiedScript);
    const ledger = path.join(tempRoot, '.ai-usage.jsonl');
    const result = spawnSync(process.execPath, [copiedScript, 'add', '--usd-cents', '125', '--credits-used', '10', '--timestamp', '2026-11-28T18:26:23.123Z'], { encoding: 'utf8', cwd: otherCwd });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^Added [0-9a-f-]+\n$/);
    assert.equal(fs.existsSync(ledger), true);
    assert.equal(fs.readFileSync(ledger, 'utf8').trim().length > 0, true);
});

test('human show is a deterministic Show label while JSON show is record JSON', (t) => {
    const { dir, ledger, run } = cliTestEnv(t);
    writeSeed(ledger);

    const id = '00000000-0000-4000-8000-000000000001';
    const human = run(['show', id, '--file', ledger]);
    assert.equal(human.status, 0, human.stderr);
    assert.match(human.stdout, /^Show: 2026-11-28T00:00:00\.000Z \$1\.25 10 credits 2\.0 kg Planning /);

    const json = run(['show', id, '--file', ledger, '--json']);
    assert.equal(json.status, 0, json.stderr);
    assert.equal(JSON.parse(json.stdout).id, id);
});

test('injected close, flush, rename, and private-mode append failures use exit 3', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-injected-'));
    try {
        const ledger = path.join(dir, 'ledger.jsonl');
        const record = {
            schema: core.SCHEMA,
            id: '00000000-0000-4000-8000-000000000001',
            timestamp: '2026-11-28T00:00:00.000Z',
            usd_cents: 125,
            credits_used: 10,
        };

        const closeLedger = path.join(dir, 'close.jsonl');
        const closeFailure = {
            closeSync: () => { throw new Error('injected close failure'); },
        };
        assert.throws(() => core.appendRecord(closeLedger, record, closeFailure), (error) =>
            error instanceof core.LedgerError && error.exitCode === 3);

        const flushLedger = path.join(dir, 'flush.jsonl');
        const flushFailure = {
            fsyncSync: () => { throw new Error('injected flush failure'); },
        };
        assert.throws(() => core.appendRecord(flushLedger, record, flushFailure), (error) =>
            error instanceof core.LedgerError && error.exitCode === 3);

        const privateLedger = path.join(dir, 'private.jsonl');
        const privateModeFailure = {
            openSync: (filePath, flags, mode) => {
                if (mode === 0o600) throw new Error('injected private-mode open failure');
                return fs.openSync(filePath, flags, mode);
            },
        };
        assert.throws(() => core.appendRecord(privateLedger, record, privateModeFailure), (error) =>
            error instanceof core.LedgerError && error.exitCode === 3);

        fs.writeFileSync(ledger, `${JSON.stringify(record)}\n`);
        const renameFailure = {
            renameSync: () => { throw new Error('injected rename failure'); },
        };
        assert.throws(() => core.rewriteLedger(ledger, [record], renameFailure), (error) =>
            error instanceof core.LedgerError && error.exitCode === 3);
        assert.deepEqual(fs.readdirSync(dir).filter((name) => name.includes('.tmp-')), []);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test('duplicate append leaves ledger bytes unchanged', (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-core-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const ledger = path.join(dir, 'ledger.jsonl');
    const record = {
        schema: core.SCHEMA,
        id: '00000000-0000-4000-8000-000000000011',
        timestamp: '2026-11-28T00:00:00.000Z',
        usd_cents: 100,
        credits_used: 5,
    };
    core.appendRecord(ledger, record);
    const before = fs.readFileSync(ledger);
    assert.throws(() => core.appendRecord(ledger, record), (error) =>
        error instanceof core.LedgerError && error.field === 'id' && /before write/.test(error.message));
    assert.deepEqual(fs.readFileSync(ledger), before);
});

test('malformed, unknown, invalid UTF-8, and NUL ledgers fail specifically', (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-core-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const ledger = path.join(dir, 'ledger.jsonl');

    fs.writeFileSync(ledger, '{bad json}\n');
    assert.throws(() => core.readLedger(ledger), (error) =>
        error instanceof core.LedgerError && error.line === 1 && /malformed JSON/.test(error.message));

    fs.writeFileSync(ledger, '{"schema":"ai-usage-ledger-v1","id":"00000000-0000-4000-8000-000000000012","timestamp":"2026-11-28T00:00:00.000Z","usd_cents":1,"credits_used":1,"extra":true}\n');
    assert.throws(() => core.readLedger(ledger), (error) =>
        error instanceof core.LedgerError && error.field === 'extra');

    fs.writeFileSync(ledger, Buffer.from([0x7b, 0x22, 0xff, 0x7d, 0x0a]));
    assert.throws(() => core.readLedger(ledger), (error) =>
        error instanceof core.LedgerError && /invalid UTF-8/.test(error.message));

    fs.writeFileSync(ledger, Buffer.from('{"schema":"ai-usage-ledger-v1"}\n\u0000'));
    assert.throws(() => core.readLedger(ledger), (error) =>
        error instanceof core.LedgerError && /NUL/.test(error.message));
});

test('negative, unsafe, and missing update quantities fail without mutation', (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-core-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const ledger = path.join(dir, 'ledger.jsonl');
    const record = {
        schema: core.SCHEMA,
        id: '00000000-0000-4000-8000-000000000013',
        timestamp: '2026-11-28T00:00:00.000Z',
        usd_cents: 100,
        credits_used: 5,
    };
    core.appendRecord(ledger, record);
    const before = fs.readFileSync(ledger);

    for (const patch of [
        { usd_cents: -1 },
        { usd_cents: Number.MAX_SAFE_INTEGER + 1 },
        { credits_used: -1 },
        { credits_used: Number.MAX_SAFE_INTEGER + 1 },
    ]) {
        assert.throws(() => core.updateRecord(ledger, record.id, patch), (error) =>
            error instanceof core.LedgerError && error.field !== null);
        assert.deepEqual(fs.readFileSync(ledger), before);
    }

    assert.throws(() => core.updateRecord(ledger, record.id, { extra: 1 }), (error) =>
        error instanceof core.LedgerError && error.field === 'extra');
});

test('clearLabel removes only the optional label field', (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-core-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const ledger = path.join(dir, 'ledger.jsonl');
    const record = {
        schema: core.SCHEMA,
        id: '00000000-0000-4000-8000-000000000014',
        timestamp: '2026-11-28T00:00:00.000Z',
        usd_cents: 100,
        credits_used: 5,
        label: 'Planning',
    };
    core.appendRecord(ledger, record);

    const cleared = core.updateRecord(ledger, record.id, { clearLabel: true });
    assert.equal(Object.prototype.hasOwnProperty.call(cleared, 'label'), false);
    assert.deepEqual(core.readLedger(ledger), [Object.assign({}, record, { label: undefined })].map((value) => {
        delete value.label;
        return value;
    }));

    assert.throws(() => core.updateRecord(ledger, record.id, { label: 'Replacement', clearLabel: true }), core.LedgerError);
    assert.throws(() => core.updateRecord(ledger, record.id, { clearLabel: false }), core.LedgerError);
});

test('missing ledgers and unknown updates/deletes never create or mutate ledgers', (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-core-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const missing = path.join(dir, 'missing.jsonl');
    const unknown = '00000000-0000-4000-8000-000000000099';

    assert.throws(() => core.updateRecord(missing, unknown, { usd_cents: 1 }), (error) =>
        error instanceof core.LedgerError && error.message === 'ledger not found');
    assert.throws(() => core.deleteRecord(missing, unknown), (error) =>
        error instanceof core.LedgerError && error.message === 'ledger not found');
    assert.equal(fs.existsSync(missing), false);

    core.appendRecord(missing, {
        schema: core.SCHEMA,
        id: '00000000-0000-4000-8000-000000000015',
        timestamp: '2026-11-28T00:00:00.000Z',
        usd_cents: 1,
        credits_used: 1,
    });
    const before = fs.readFileSync(missing);
    assert.throws(() => core.updateRecord(missing, unknown, { usd_cents: 2 }), /ledger record not found/);
    assert.throws(() => core.deleteRecord(missing, unknown), /ledger record not found/);
    assert.deepEqual(fs.readFileSync(missing), before);
});

test('safe aggregate totals reject unsafe sums', (t) => {
    const record = {
        schema: core.SCHEMA,
        id: '00000000-0000-4000-8000-000000000016',
        timestamp: '2026-11-28T00:00:00.000Z',
        usd_cents: Number.MAX_SAFE_INTEGER,
        credits_used: Number.MAX_SAFE_INTEGER,
    };
    assert.throws(() => core.summarize([record, record]), (error) =>
        error instanceof core.LedgerError && error.field !== null);

    assert.deepEqual(core.summarize([
        { ...record, usd_cents: 125, credits_used: 10 },
        { ...record, usd_cents: 250, credits_used: 20 },
    ]), { record_count: 2, usd_cents: 375, credits_used: 30, co2_kg: 6 });
});

test('core operations remain isolated from the repository ledger', (t) => {
    const originalCwd = process.cwd();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-core-'));
    const otherCwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-other-cwd-'));
    t.after(() => {
        process.chdir(originalCwd);
        fs.rmSync(dir, { recursive: true, force: true });
        fs.rmSync(otherCwd, { recursive: true, force: true });
    });

    const tempLedger = path.join(dir, 'isolated.jsonl');
    process.chdir(otherCwd);
    core.appendRecord(tempLedger, {
        schema: core.SCHEMA,
        id: '00000000-0000-4000-8000-000000000017',
        timestamp: '2026-11-28T00:00:00.000Z',
        usd_cents: 1,
        credits_used: 1,
    });

    assert.equal(fs.existsSync(tempLedger), true);
    assert.equal(core.readLedger(tempLedger).length, 1);
    assert.equal(fs.existsSync(path.join(otherCwd, path.basename(tempLedger))), false);
});

test('bounded repair JSON, formatting, show, and option-value regressions', (t) => {
    const { ledger, run } = cliTestEnv(t);

    assert.equal(core.formatDollars(Number.MAX_SAFE_INTEGER), '$90071992547409.91');
    assert.equal(core.withDerived({ credits_used: 11 }).co2_kg, 2.2);

    writeSeed(ledger);

    for (const args of [
        ['validate', '--file', ledger, '--json', '--json'],
        ['show', '00000000-0000-4000-8000-000000000001', '--file', ledger, '--json', '--json'],
        ['unknown', '--json'],
    ]) {
        const result = run(args);
        assert.ok([1, 2].includes(result.status));
        assert.equal(result.stderr, '');
        const error = JSON.parse(result.stdout);
        assert.equal(error.status, 'error');
        assert.equal(error.exitCode, result.status);
        assert.equal(typeof error.message, 'string');
    }

    fs.writeFileSync(ledger, '\n');
    const malformed = run(['validate', '--file', ledger, '--json']);
    assert.equal(malformed.status, 1);
    assert.equal(malformed.stderr, '');
    assert.equal(JSON.parse(malformed.stdout).status, 'error');

    fs.writeFileSync(ledger, '');
    const id = '00000000-0000-4000-8000-000000000001';
    const human = run(['show', id, '--file', ledger]);
    assert.equal(human.status, 1);

    writeSeed(ledger);
    const labelJson = run(['--json', 'list', '--file', ledger, '--label', '--json']);
    assert.equal(labelJson.status, 0, labelJson.stderr);
    assert.deepEqual(JSON.parse(labelJson.stdout), []);

    const labelFile = run(['list', '--file', ledger, '--label', 'Planning']);
    assert.equal(labelFile.status, 0, labelFile.stderr);
    assert.match(labelFile.stdout, /Planning/);

    const show = run(['show', id, '--file', ledger]);
    assert.equal(show.status, 0, show.stderr);
    assert.match(show.stdout, /^Show: 2026-11-28T00:00:00\.000Z \$1\.25 10 credits 2\.0 kg Planning /);
});
