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
