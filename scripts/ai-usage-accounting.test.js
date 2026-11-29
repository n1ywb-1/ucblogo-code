'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const core = require('./ai-usage-accounting.js');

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
