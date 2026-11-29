# Test Plan: Minimal AI Usage Accounting MVP

**Task ID:** `AI-ACC-TP1`
**Target branch:** `wasm`
**Base revision:** `2229ed5bf8122eeb304ae55fcd4062050524c416`
**Target Plan:** `docs/plans/ai-usage-accounting-mvp.md`
**Target Plan SHA-256:** `c17e890960d299012b7ada0b5d0133af56941bd7de8649b0bbbb7b0da503134c`
**Implementation authorization:** None in this Test Plan assignment.

## 1. Purpose, scope, and exclusions

### Purpose

Define deterministic, isolated acceptance coverage for the repository-local AI usage accounting CLI.

The plan shall prove:

- JSON Lines storage and strict schema validation.
- CRUD and summary behavior.
- Human-readable and JSON output.
- UTC date and exact-label filtering.
- Atomic update/delete behavior.
- Exit-code and missing-ledger semantics.
- No real repository ledger is read or modified.

### Scope

- `scripts/ai-usage-accounting.js`
- `scripts/ai-usage-accounting.test.js`
- `package.json`
- `.gitignore`
- Optional concise `README.md` command example
- Temporary ledgers and test subprocesses only

### Exclusions

- Provider, invoice, token, prompt, model, project, commit, or repository-metadata ingestion
- Commit hooks or Git history changes
- Databases, migrations, encryption, remote storage, UI, or dashboards
- Concurrent writers or locking
- Historical ledger migration
- Web Edition, Wasm, native, browser, Lighthouse, TestCafe, or release builds
- Mutating or reading `/.ai-usage.jsonl` in tests

## 2. Artifacts and fixtures

### Source artifacts

- Implementation: `scripts/ai-usage-accounting.js`
- Tests: `scripts/ai-usage-accounting.test.js`
- Package commands:
  - `ai-usage`
  - `test:ai-usage`
- Ignore rule: `/.ai-usage.jsonl`
- Optional documentation: `README.md`

### Runtime fixture policy

Every test shall use a ledger under the operating system temporary directory. The CLI shall accept `--file <absolute-path>` before or after the command; both positions are identical. A repeated, relative, or missing `--file` value shall fail as usage error `2`.

The test helper shall:

- Create a unique temporary directory per test.
- Use a known ledger filename within that directory.
- Run CLI subprocesses with `spawnSync(process.execPath, ...)`.
- Clean the directory with `t.after(...)`.
- Never run mutations against the repository-local ledger.
- Assert that no sibling temp files remain after successful or failed rewrites.
- Assert that repository-local `/.ai-usage.jsonl` and repository ledger state remain unchanged after every test.

### Compact seed fixtures

Use fixed canonical records for deterministic tests:

```jsonl
{"schema":"ai-usage-ledger-v1","id":"00000000-0000-4000-8000-000000000001","timestamp":"2026-11-28T00:00:00.000Z","usd_cents":125,"credits_used":10,"label":"Planning"}
{"schema":"ai-usage-ledger-v1","id":"00000000-0000-4000-8000-000000000002","timestamp":"2026-11-28T23:59:59.999Z","usd_cents":250,"credits_used":20}
{"schema":"ai-usage-ledger-v1","id":"00000000-0000-4000-8000-000000000003","timestamp":"2026-11-29T12:00:00.000Z","usd_cents":875,"credits_used":0,"label":"planning"}
```

Expected summary for all records:

```json
{"record_count":3,"usd_cents":1250,"credits_used":30,"co2_kg":6}
```

This fixture is also the source for inclusive UTC-day, exact-label, and human-output assertions.

## 3. Environment, setup, and teardown

### Environment

- Repository Node.js runtime compatible with `node:test`, `node:assert/strict`, `crypto.randomUUID`, and `spawnSync`.
- Dependency-free implementation and tests.
- Linux primary execution environment.
- Platform-specific private-mode assertions run only where supported.

### Setup

Before each test:

1. Create an isolated temporary directory.
2. Construct a ledger fixture only when the test requires existing state.
3. Invoke the CLI from any safe working directory.
4. Pass `--file <temporary-ledger>` to every mutation or validation command.

### Teardown

After each test:

1. Assert any packet-specific sibling-temp cleanup if relevant.
2. Recursively remove the temporary directory.
3. Assert the repository-local `/.ai-usage.jsonl` was not created or modified.

### Repository isolation check

The test suite shall verify:

- Normal ledger resolution is script-relative by source-level or exported-path coverage.
- `--file` bypasses the normal repository ledger.
- No test writes or appends to `/.ai-usage.jsonl`.

## 4. Acceptance cases

### Add and record creation

| ID | Input/setup | Expected output/state | Exit |
|---|---|---|---|
| `ACC-ADD-01` | Empty temporary ledger; `add --usd-cents 125 --credits-used 10 --label Planning --timestamp 2026-11-28T18:26:23.123Z` | One canonical JSON line with generated lowercase UUID, supplied canonical timestamp, integer quantities, and label. Existing bytes are not altered outside appending. | `0` |
| `ACC-ADD-02` | Empty ledger; `add` with no timestamp | Record timestamp matches canonical UTC millisecond ISO-8601 and generated UUID. | `0` |
| `ACC-ADD-03` | Existing valid ledger; add a second record | Original first line remains byte-for-byte unchanged; new line is final and newline-terminated. | `0` |
| `ACC-ADD-04` | `add --usd-cents 125 --credits-used 10 --json` | Parseable JSON record containing `co2_kg: 2`; ledger does not contain `co2_kg`. | `0` |
| `ACC-ADD-05` | `add --usd-cents 125 --credits-used 10 --label "   "` | Label rejected by caller validation; no ledger creation. | `2` |
| `ACC-ADD-06` | Missing one required quantity or non-integer/negative quantity | Specific field validation diagnostic; no ledger creation. | `2` |
| `ACC-ADD-07` | Unsafe integer quantity, e.g. `9007199254740992` | Unsafe-integer diagnostic; no ledger creation. | `2` |
| `ACC-ADD-08A` | Invalid timestamp supplied to `add` | Timestamp caller-validation diagnostic; ledger unchanged or absent. | `2` |
| `ACC-ADD-08B` | Malformed existing ledger; `add` request | Ledger-validation diagnostic; no append. | `1` |

### List

| ID | Input/setup | Expected output/state | Exit |
|---|---|---|---|
| `ACC-LIST-01` | Seed fixture; no filters | Three records newest timestamp first. | `0` |
| `ACC-LIST-02` | Missing ledger | Empty list for human and `[]` for JSON. | `0` |
| `ACC-LIST-03` | `--label Planning` | Only the exact label record is returned; `planning` and other case variants do not match. | `0` |
| `ACC-LIST-04` | `--since 2026-11-28 --until 2026-11-28` | Includes `00:00:00.000Z` and `23:59:59.999Z`; excludes November 29. | `0` |
| `ACC-LIST-05` | `--since 2026-11-29` | November 29 record only. | `0` |
| `ACC-LIST-06` | `--until 2026-11-28` | November 28 records only. | `0` |
| `ACC-LIST-07` | Reversed or malformed date filter | Specific usage diagnostic; no ledger mutation. | `2` |
| `ACC-LIST-08` | `--json` | Only a parseable JSON array on stdout; each record includes derived `co2_kg`. | `0` |
| `ACC-READ-01` | Malformed ledger with `list`, `show`, or `summary` | Ledger-validation diagnostic; no mutation; not treated as missing or empty. | `1` |

### Show

| ID | Input/setup | Expected output/state | Exit |
|---|---|---|---|
| `ACC-SHOW-01` | Existing known UUID | Record returned with derived `co2_kg`, no ledger mutation. | `0` |
| `ACC-SHOW-02` | Unknown UUID | Not-found diagnostic on stderr. | `1` |
| `ACC-SHOW-03` | Missing ledger | Not-found diagnostic; ledger path remains absent. | `1` |
| `ACC-SHOW-04` | `show <id> --json` | Parseable record JSON only; no human text on stdout. | `0` |

### Update

| ID | Input/setup | Expected output/state | Exit |
|---|---|---|---|
| `ACC-UPDATE-01` | Existing record; update only `usd-cents` | Quantity changes; omitted credits, timestamp, and label remain unchanged. | `0` |
| `ACC-UPDATE-02` | Existing record; update only `credits-used` | Credit quantity changes; derived CO₂ differs only in output; no ledger `co2_kg` field is written. | `0` |
| `ACC-UPDATE-03` | Existing record; supply `--label Replacement` | Label is replaced exactly. | `0` |
| `ACC-UPDATE-04` | Existing labeled record; `--clear-label` | Label field is removed; ledger remains valid. | `0` |
| `ACC-UPDATE-05` | `--label X --clear-label` | Mutually-exclusive usage failure; ledger unchanged. | `2` |
| `ACC-UPDATE-06` | Existing record; patch values equal to current values | Success; ledger bytes are rewritten atomically, even though semantic values are unchanged. | `0` |
| `ACC-UPDATE-07` | Existing record; update only `--timestamp ...` | Timestamp changes and omitted fields remain unchanged. | `0` |
| `ACC-UPDATE-08` | Unknown UUID | Not-found diagnostic; ledger unchanged. | `1` |
| `ACC-UPDATE-09` | Missing ledger | Not-found diagnostic; ledger path remains absent and is not recreated. | `1` |
| `ACC-UPDATE-10A` | Invalid patch quantity, timestamp, or empty label | Caller validation diagnostic; ledger unchanged. | `2` |
| `ACC-UPDATE-10B` | Existing ledger is malformed | Ledger-validation diagnostic; ledger unchanged. | `1` |
| `ACC-UPDATE-11` | Bare `update <id>` with no patch options | Usage diagnostic; ledger unchanged. | `2` |
| `ACC-UPDATE-12` | Existing record; semantically identical patch with different representation | Success; ledger is rewritten atomically. | `0` |

### Delete

| ID | Input/setup | Expected output/state | Exit |
|---|---|---|---|
| `ACC-DELETE-01` | Delete one UUID from three records | Exactly that record disappears; remaining records preserve their original fields and values. | `0` |
| `ACC-DELETE-02` | Delete the final record | Ledger remains at the same path as a valid empty file, not an absent file. | `0` |
| `ACC-DELETE-03` | Unknown UUID | Not-found diagnostic; ledger unchanged. | `1` |
| `ACC-DELETE-04` | Missing ledger | Not-found diagnostic; ledger path remains absent. | `1` |
| `ACC-DELETE-05` | Malformed existing ledger and a delete request | Ledger validation failure; no rewrite occurs. | `1` |

### Summary

| ID | Input/setup | Expected output/state | Exit |
|---|---|---|---|
| `ACC-SUMMARY-01` | Seed fixture | `record_count:3`, `usd_cents:1250`, `credits_used:30`, `co2_kg:6`. | `0` |
| `ACC-SUMMARY-02` | Missing ledger | Zero record count and zero totals. | `0` |
| `ACC-SUMMARY-03` | 10-credit record | Human output contains `2.0 kg`; JSON output contains numeric `2` or `2.0`. | `0` |
| `ACC-SUMMARY-04` | `--label Planning` | Totals include only the exact `Planning` record. | `0` |
| `ACC-SUMMARY-05` | Inclusive November 28 UTC date range | Totals include both November 28 boundary records and exclude November 29. | `0` |
| `ACC-SUMMARY-06` | `--since` after `--until` or malformed date | Usage diagnostic; no ledger mutation. | `2` |

### Validate

| ID | Input/setup | Expected output/state | Exit |
|---|---|---|---|
| `ACC-VALIDATE-01` | Valid fixture | Success and record count. | `0` |
| `ACC-VALIDATE-02` | Missing ledger | Valid zero-record state. | `0` |
| `ACC-VALIDATE-03` | Blank line in file | Line-numbered blank-line diagnostic. | `1` |
| `ACC-VALIDATE-04` | Malformed JSON line | Line-numbered malformed-JSON diagnostic. | `1` |
| `ACC-VALIDATE-05` | Array or scalar top-level JSON | Line-numbered non-object diagnostic. | `1` |
| `ACC-VALIDATE-06` | Unknown field | Unknown-field name included in diagnostic. | `1` |
| `ACC-VALIDATE-07` | Duplicate UUID | Duplicate-ID and relevant lines/IDs included in diagnostic. | `1` |
| `ACC-VALIDATE-08` | Invalid UTF-8 bytes or embedded NUL | Invalid-UTF-8 or NUL diagnostic. | `1` |
| `ACC-VALIDATE-09` | Negative or unsafe integer | Field-specific quantity diagnostic. | `1` |
| `ACC-VALIDATE-10` | Wrong schema, noncanonical timestamp, or noncanonical UUID | Field-specific diagnostic. | `1` |
| `ACC-VALIDATE-11` | Empty optional label or whitespace-only label | Label-field diagnostic. | `1` |
| `ACC-VALIDATE-12` | Ledger containing `co2_kg` | Unknown-derived-field diagnostic. | `1` |
| `ACC-VALIDATE-13A` | `validate --json` on a valid ledger | Parseable JSON success includes record count. | `0` |
| `ACC-VALIDATE-13B` | `validate --json` on an invalid ledger | Parseable JSON error includes status, line, and field when applicable. | `1` |

### Human and JSON output

| ID | Input/setup | Expected output/state | Exit |
|---|---|---|---|
| `ACC-OUT-01` | Any successful `--json` operation | JSON only on stdout; diagnostics only on stderr. | `0` |
| `ACC-OUT-02` | Human add | `Added <uuid>` with no JSON. | `0` |
| `ACC-OUT-03` | Human show/update/delete | `Show`, `Updated <uuid>`, or `Deleted <uuid>` is deterministic and free of JSON. | `0` |
| `ACC-OUT-04` | Human list | One deterministic line per record, newest first, with `$`, whole credits, one-decimal kg, timestamp, and label or `(none)`. | `0` |
| `ACC-OUT-05` | Human summary | `N records | $X.XX | C credits | Y.Y kg`. | `0` |
| `ACC-OUT-06` | `update --json` | Parseable JSON object is the complete updated record, including derived `co2_kg`. | `0` |
| `ACC-OUT-07` | `delete --json` | Parseable JSON object exactly `{"deleted":true,"id":"<uuid>"}`. | `0` |

### Atomic storage and files

| ID | Input/setup | Expected output/state | Exit |
|---|---|---|---|
| `ACC-FILE-01` | Successful update/delete | Rewrite occurs through a sibling temporary file and `renameSync`-style replacement. | `0` |
| `ACC-FILE-02` | Successful update/delete | Written bytes match the in-memory ledger serialization and rewritten ledger passes strict validation. | `0` |
| `ACC-FILE-03` | Force rewrite or rename failure where injectable | Failure diagnostic, no new ledger for update/delete, and no sibling temp file remains. | `3` |
| `ACC-FILE-04` | Add append failure | `EACCES` or equivalent file error reported as file-system failure. | `3` |
| `ACC-FILE-05` | Private mode supported by platform | Add-created ledger mode is reduced to private permissions. | `0` |
| `ACC-FILE-06` | Deleting a final record | File exists, contains no bytes or a zero-byte valid empty file, and has no temp sibling. | `0` |
| `ACC-FILE-07` | Missing, relative, or repeated `--file` | Usage diagnostic; no repository ledger read or modified. | `2` |

### Help and exit semantics

| ID | Input/setup | Expected output/state | Exit |
|---|---|---|---|
| `ACC-EXIT-01` | `--help` | Determinable usage text on stdout. | `0` |
| `ACC-EXIT-02` | Bare invocation or unknown command | Usage/caller diagnostic on stderr. | `2` |
| `ACC-EXIT-03` | Unknown option, missing option value, or invalid numeric text | Usage diagnostic on stderr. | `2` |
| `ACC-EXIT-04` | Missing/unknown ID or invalid ledger state | State diagnostic on stderr. | `1` |
| `ACC-EXIT-05` | Directory/write/rename/flush failure | File-system diagnostic on stderr. | `3` |
| `ACC-EXIT-06` | Injected unexpected internal failure | Internal diagnostic and no stdout success payload. | `4` |

### Canonical validation detail

- UUID: canonical lowercase RFC 4122-shaped textual UUID, with generated/tested records using UUID v4 shape.
- Timestamp: exact `YYYY-MM-DDTHH:mm:ss.sssZ`; normalized calendar date/time and real leap-day checks.
- Integers: JavaScript safe integers and `>= 0`.
- Label: string with at least one non-whitespace character.
- Ledger: UTF-8, no NUL bytes, no blank lines, exactly one JSON object per physical line.
- JSON object keys: exact required and optional fields only.
- Duplicate IDs: reject the complete ledger regardless of command.
- Final newline: recommended by storage format and required in append tests; a missing final newline is not by itself invalid if the final line is complete.

## 5. Exact focused commands

### Primary unit/subprocess suite

```text
node --test scripts/ai-usage-accounting.test.js
npm run test:ai-usage
node scripts/ai-usage-accounting.js --help
```

### Packet-focused commands

```text
node --test --test-name-pattern="storage|validation|atomic|missing" scripts/ai-usage-accounting.test.js
node --test --test-name-pattern="CLI|JSON|human|filter|exit|help" scripts/ai-usage-accounting.test.js
npm run ai-usage -- validate --json --file /tmp/example-ledger.jsonl
```

The final example shall use a temporary test path created by the test harness, never a real or repository ledger.

### Package and formatting checks

```text
node -e "JSON.parse(require('node:fs').readFileSync('package.json', 'utf8'))"
node scripts/format-whitespace.js --check .gitignore scripts/ai-usage-accounting.js scripts/ai-usage-accounting.test.js package.json README.md

git diff --check
```

## 6. Red/green phases

### Required red baseline

Before implementation:

1. Test discovery shall succeed and the test file shall parse.
2. The test fixture shall create only temporary ledgers.
3. The implementation shall expose a no-op/stub or clearly absent behavior implemented inside the approved packet.
4. A focused acceptance test shall fail because the requested behavior is absent.
5. Valid red evidence shall not be caused by module/fixture `ENOENT`, syntax errors, stale artifacts, or infrastructure failure.
6. Each red result shall identify the missing operation and exact assertion.

Example acceptable red result:

- CLI returns `4`/“not implemented” instead of an `add` success `0`.
- Validation returns success instead of rejecting an unknown field.
- Update mutates no data instead of preserving omitted fields.

### Green sequence

1. Start with the smallest storage/validation test.
2. Implement only enough to pass it.
3. Rerun the exact focused command.
4. Add the next smallest test.
5. Repeat until storage partitions are green.
6. Move to CLI subprocess and output tests only after storage is integrated.
7. Run package and documentation checks independently.
8. Integrate and run the complete focused suite.

### Behavior-preserving refactor

Refactor is allowed only while the same green suite remains passing.

A successful refactor shall preserve:

- Exported function behavior.
- Subprocess exit codes.
- JSON shapes.
- Ledger bytes and validation.
- Atomic-write cleanup.
- Human text snapshots.

## 7. Mapped TDD packet boundaries

| Packet | Ownership | Execution | Dependencies | Focused acceptance |
|---|---|---|---|---|
| `CT-CORE` | Storage validation, JSON Lines, atomic rewrite, missing-ledger behavior, `.gitignore` | Serial active writer for implementation/test core | Approved Test Plan | Storage and validation IDs; update/delete atomic IDs |
| `CT-CLI` | Argument parsing, CRUD dispatch, human/JSON output, filters, help, exit codes | Serial after `CT-CORE` | `CT-CORE` green | `ACC-ADD`, `ACC-LIST`, `ACC-SHOW`, `ACC-UPDATE`, `ACC-DELETE`, `ACC-SUMMARY`, `ACC-OUT`, `ACC-EXIT` |
| `CT-PKG-DOC` | `package.json` package scripts and optional README example | May run parallel with `CT-CORE` | Approved Test Plan | Package JSON validity, focused npm command, example command accuracy |
| `INT-1` | Integrate accepted packet diffs | Serial reduction | `CT-CORE`, `CT-CLI`, `CT-PKG-DOC` | Complete test suite and diff checks |
| `REV-1` | Independent implementation review | Serial after integration | `INT-1` exact revision | Scope, privacy, atomicity, strict validation |
| `QA-1` | Aggregate stage QA | Serial after review | Exact final revision | Acceptance coverage and real-ledger isolation |

Parallel opportunity:

- `CT-CORE` and `CT-PKG-DOC` may run concurrently because they do not share a primary file.
- `CT-CLI` shall remain serial after core storage integration because it shares the implementation and test files.

## 8. Regression scope

Required:

- `node --test scripts/ai-usage-accounting.test.js`
- `npm run test:ai-usage`
- Package JSON parse
- Whitespace/diff checks
- Repository isolation assertion

Not required:

- `npm test`
- Web build or configure
- Emscripten, Binaryen, or Wasm build
- TestCafe/browser/Firefox/iPad
- Native or wxWidgets build
- Lighthouse
- Service-worker or PWA checks
- Broader source or acceptance suite
- Running or restarting a Web Edition server

The suite shall not become a hidden part of the general build without a separate approved scope change.

## 9. Stop criteria and residual limits

### Stop immediately

- A real ledger is read or mutated.
- The test process cannot isolate `--file` ledgers.
- Valid red evidence is masked by module syntax, fixture, stale artifact, or infrastructure failure.
- Any production or test edit touches excluded Web, native, or build surfaces.
- An unknown field, malformed ledger, or duplicate UUID is silently accepted.
- Update/delete recreates a missing ledger.
- Atomic rewrite leaves a temp sibling.
- Three consecutive fix-and-check attempts fail on the same issue.
- A requirement is ambiguous enough that it could alter schema, output, or exit semantics.

### Residual limits

- No cross-process locking or concurrent-writer guarantee.
- Atomic-write portability is platform-dependent; private mode is tested only where supported.
- No provider or real-world credit normalization.
- CO₂ uses ordinary JavaScript `credits_used * 0.2`.
- JSON can show `2` or `2.0`; human output shall show `2.0 kg`.
- Ledger data is private repository-local state and shall never be committed or fixture-backed.

## 10. Human approval checkpoint

This Test Plan requires independent QA and explicit human approval of the exact revision and artifact before implementation-stage work begins.

It does not itself authorize:

- Editing source or test files.
- Running implementation tests.
- Creating commits.
- Pushing branches.
- Starting combined-TDD implementation.
- Beginning Implement Changes.

The earlier implementation direction may establish the intended downstream sequence, but it does not replace the required Test Plan, exact-revision, worktree, and combined-TDD approvals for implementation.

<!-- Co-authored by GitHub Copilot. Scope: minimal AI usage accounting MVP Test Plan. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. Energy (kWh) and CO2: unavailable. -->
