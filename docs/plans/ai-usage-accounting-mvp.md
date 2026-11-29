# Plan: Minimal AI Usage Accounting MVP

Status: Proposed; Research complete and accepted by QA; Planning artifact pending independent Plan QA and human approval.
Date: 2026-11-28
Task: `AI-ACC-MVP-2026-11-28`
Branch: `wasm`
Base revision: `2229ed5bf8122eeb304ae55fcd4062050524c416`
Research: [Minimal AI Usage Accounting MVP research](../research/ai-usage-accounting-mvp-2026-11-28.md)
Research artifact SHA-256: `b57379fd0aa8a20bf82c19580408e3334b0496a49b542f744db513da00ea46ea`
Implementation: Not started; Test Plan exists at `docs/plans/ai-usage-accounting-mvp-test-plan.md`; no test or application implementation is authorized until the Test Plan and implementation gates pass.

## Objective

Add the smallest practical repository-local accounting tool that lets the user look back at rough work costs.

The MVP shall track only:

1. Dollar cost in integer cents.
2. Credit cost in whole integer credits.
3. CO₂ in kg derived as `credits_used * 0.2`; it shall not be stored as a separate ledger field.

The implementation shall be a dependency-free Node.js CLI backed by private JSON Lines data. Agents shall manipulate data only through the CLI rather than manually formatting JSON structures.

This is a clean-room design. It shall not use or migrate existing accounting conventions, commit-native metadata, historical ledgers, provider APIs, or provider billing data.

## Research Approval

The [Research report](../research/ai-usage-accounting-mvp-2026-11-28.md) passed independent Research-stage QA with no implementation claim. It established:

- JSON Lines is simpler for append-oriented private data than a JSON array or database.
- Repository Node conventions support CommonJS scripts, `node:test`, `spawnSync`, strict assertions, and temporary directories.
- The authoritative repository flow is Research, Plan, Test Plan, Implement Tests, Implement Changes, and Code Review.
- Valid test-first red evidence must fail because behavior is absent, not because setup, syntax, infrastructure, or stale artifacts failed.
- A task-scoped combined-TDD deviation can combine tests and implementation inside Implement Changes only after separate human approval and an approved Test Plan.

## Scope

Included:

- One private repository-local ledger file.
- One JSON Lines record format.
- Strict create/read/update/delete/validate logic.
- Filtering and summary operations.
- Human-readable and JSON output.
- Temporary-ledger tests and repository package commands.
- One short README command example, if review determines it is useful.

Excluded:

- Automatic provider or invoice ingestion.
- Token, prompt, model, provider, commit, or project metadata.
- Git hooks or commit-message data.
- Database, migration framework, encryption, remote backup, UI, or dashboard.
- Cross-process locking or concurrent-writer merging.
- Historical ledger migration or rewriting repository history.
- Broader Web Edition, native, or build-system changes.

## Requested TDD Mode

The user requested the repository's new combined-TDD flow for this task.

This Plan records that request as a proposed task-scoped combined-TDD deviation. It does not waive the remaining workflow gates. Implementation shall not begin until:

1. This Plan receives independent Plan QA and explicit human approval.
2. A separate Test Plan receives QA and explicit human approval.
3. The exact base revision, private worktree(s), allowed files, and combined-TDD scope are identified.
4. The implementation worker receives explicit test-first approval for named packets.

At implementation time, a combined-TDD worker shall:

- Use red, green, and behavior-preserving refactor in a bounded private worktree.
- Add the smallest test that demonstrates missing behavior.
- Preserve evidence that the red failure is caused by absent behavior, not setup or syntax.
- Make the smallest implementation change and rerun focused tests immediately.
- Refactor only while checks remain green.
- Stop after three unsuccessful fix-and-check attempts on the same issue and raise Andon.
- Run independent reviewer checks at substeps and aggregate QA at stage completion.
- Never claim that Implement Tests ran or passed; for any approved deviation it shall remain `not run under approved deviation`.

Normal separate Implement Tests is the fallback if the combined-TDD deviation is not separately approved.

## Storage Format

The ledger shall be `.ai-usage.jsonl` at the repository root.

The exact Git ignore rule shall be:

```text
/.ai-usage.jsonl
```

No runtime ledger, fixture ledger, or test ledger shall be committed.

Each record shall be one UTF-8 JSON object on exactly one line. A final newline is recommended; blank lines and embedded NUL characters shall be invalid.

```json
{"schema":"ai-usage-ledger-v1","id":"550e8400-e29b-41d4-a716-446655440000","timestamp":"2026-11-28T18:26:23.123Z","usd_cents":125,"credits_used":10,"label":"MVP planning"}
```

Required fields:

- `schema`: exact string `ai-usage-ledger-v1`.
- `id`: canonical lowercase UUID generated with `crypto.randomUUID()`.
- `timestamp`: canonical UTC ISO-8601 millisecond string ending in `Z`.
- `usd_cents`: non-negative JavaScript safe integer representing cents.
- `credits_used`: non-negative JavaScript safe integer.

Optional field:

- `label`: non-empty string containing at least one non-whitespace character.

Derived field:

- `co2_kg` shall be calculated as `credits_used * 0.2`; it shall never be written to the ledger.

Strict validation shall reject unknown fields, duplicate IDs, malformed JSON, arrays and scalars, blank lines, invalid UTF-8, negative quantities, unsafe integers, noncanonical timestamps, and noncanonical UUIDs.

## CLI Surface

The implementation shall use one dependency-free CommonJS script, `scripts/ai-usage-accounting.js`, with testable exported functions and a direct-execution guard.

```text
node scripts/ai-usage-accounting.js add --usd-cents <integer> --credits-used <integer> [--timestamp <UTC-ISO>] [--label <text>] [--json]
node scripts/ai-usage-accounting.js list [--label <text>] [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--json]
node scripts/ai-usage-accounting.js show <id> [--json]
node scripts/ai-usage-accounting.js update <id> [--usd-cents <integer>] [--credits-used <integer>] [--label <text> | --clear-label] [--timestamp <UTC-ISO>] [--json]
node scripts/ai-usage-accounting.js delete <id> [--json]
node scripts/ai-usage-accounting.js summary [--label <text>] [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--json]
node scripts/ai-usage-accounting.js validate [--json]
node scripts/ai-usage-accounting.js --help
```

Resolved CLI semantics:

- `add` generates a UUID and current UTC timestamp unless `--timestamp` is supplied.
- The ledger shall be resolved relative to the repository root containing `scripts/ai-usage-accounting.js`, not the caller's current working directory. Tests shall pass an isolated `--file <path>` override or test helper even though the CLI surface otherwise remains fixed for normal use.
- `update` patch semantics preserve omitted fields and the original timestamp unless `--timestamp` is supplied.
- A no-op update is success; if the supplied values resolve to the existing record, the update shall still rewrite the ledger atomically.
- `--label` sets or replaces the label.
- `--clear-label` removes the optional label field and is mutually exclusive with `--label`.
- `--since YYYY-MM-DD` includes timestamps from `00:00:00.000Z` on that UTC date.
- `--until YYYY-MM-DD` includes timestamps through `23:59:59.999Z` on that UTC date.
- `--since` and `--until` are valid only when `since <= until`.
- `--label` performs exact case-sensitive label matching.
- `list` output shall be newest-first; `summary` totals matching records.
- Missing ledger shall be valid and represent zero records for `list`, `summary`, and `validate`; `show` shall report not found.
- Mutations shall create the ledger only for `add`. `update` and `delete` against a missing ledger or unknown UUID shall report not found and shall never create or recreate the ledger.

Machine-readable JSON output shall contain integer cents and credits and shall add derived `co2_kg` to individual records and summaries. Example summary:

```json
{"record_count":3,"usd_cents":1250,"credits_used":30,"co2_kg":6}
```

CO₂ JSON values may be decimal numbers because 0.2 is exact enough for this private MVP; ordinary JavaScript arithmetic is the accepted simplification.

Human output shall use `$12.50`, whole credits, and one-decimal kg such as `6.0 kg`.

Exit semantics:

- `0`: success.
- `1`: state or ledger failure, including a missing ID or invalid ledger.
- `2`: usage or caller-supplied validation failure.
- `3`: file-system or atomic-write failure.
- `4`: unexpected internal error.

Diagnostics shall go to stderr. Successful `--json` operations shall emit only JSON on stdout.

## Storage Integrity

- `add` shall append one UTF-8 line and terminate it with newline.
- `update` and `delete` shall read and validate every record, rewrite the complete ledger through a sibling temporary file, flush/close it, and rename it over the ledger.
- The temporary file shall remain inside the ledger directory and shall be removed on failure.
- The rewrite shall verify the written bytes and validate the rewritten ledger before returning success.
- The MVP shall not support concurrent writers, locking, merge behavior, or historical migration.
- Missing ledgers may be created only by `add`; an update/delete attempt against a missing ledger shall report not found.
- Deleting the final record shall leave a valid empty file rather than delete the private ledger path.
- File permission reduction to private mode shall be tested where the platform supports it.

## Test-First Acceptance

The future Test Plan shall make these acceptance requirements concrete:

- `add`, `list`, `show`, `update`, `delete`, `summary`, and `validate` cover success and negative paths.
- Add creates a canonical record and appends without modifying other records.
- Update patch semantics preserve omitted fields and remove labels only with `--clear-label`.
- Delete removes exactly one UUID and leaves the remaining ledger valid.
- Summary totals integer cents and credits and derives `co2_kg` as `credits_used * 0.2`.
- A 10-credit entry derives `2.0 kg` in human output and `2` or `2.0` as a JSON number according to the agreed JSON serializer.
- UTC date filters apply inclusive UTC-day boundaries.
- Malformed JSON Lines, unknown fields, duplicate IDs, blank lines, negative quantities, unsafe integers, invalid timestamps, and invalid UUIDs fail line/field specifically.
- Missing ledgers behave as empty read states for list, summary, and validate.
- `--json` emits parseable JSON only; human output emits deterministic text.
- Exit codes distinguish usage, ledger/state, file-system, and internal failures.
- Tests use temporary ledgers and never create or mutate `.ai-usage.jsonl`.
- Atomic update/delete rewrites preserve remaining records and remove temporary files after success and failure.

The future test suite shall use `scripts/ai-usage-accounting.test.js`, Node's built-in test runner, strict assertions, temporary directories, and spawned CLI processes.

No browser, Wasm, wx, native, or application build check is required for this CLI-only MVP.

## Proposed Files

| File | Future responsibility | MVP ownership | Worktree rule |
| --- | --- | --- | --- |
| `.gitignore` | Ignore exact repository-local runtime ledger path. | Package/storage packet | Single writer |
| `scripts/ai-usage-accounting.js` | Validation, storage, atomic writes, CLI parsing, and output. | Combined storage/CLI worker, then integration review | One active writer; CLI follows storage on same file |
| `scripts/ai-usage-accounting.test.js` | Temporary-ledger unit/subprocess tests and intended-red evidence. | Combined test/implementation packet | Same as implementation packet or isolated patch integration |
| `package.json` | Focused `ai-usage` and `test:ai-usage` scripts. | Independent package worker | Separate from script/test ownership |
| `README.md` | Optional short command examples; no design expansion. | Independent docs packet | Optional and nonblocking |
| `.ai-usage.jsonl` | Runtime private ledger only. | User runtime state | Never test/edit/commit as repository source |
| `docs/plans/ai-usage-accounting-mvp.md` | This implementation-ready Plan. | Plan-stage artifact | Commit only after Plan QA per non-code cadence |
| `docs/research/ai-usage-accounting-mvp-2026-11-28.md` | Research evidence. | Research artifact | Already QA-passed; commit as separate semantic block |

Package script targets are recommended as:

```json
"ai-usage": "node scripts/ai-usage-accounting.js",
"test:ai-usage": "node --test scripts/ai-usage-accounting.test.js"
```

The exact script names shall remain subject to Test Plan and independent implementation review.

## Parallel Implementation Map

### Graph

```text
Research PASS
  -> P0-PLAN (this file)
  -> P1-PLAN-QA / human approval
  -> TP-1 Test Plan + QA / human approval
  -> CT-CORE (combined test/storage TDD)
  -> CT-CLI (combined test/CLI TDD, after CT-CORE storage contract)
  -> CT-PKG-DOC (independent package/docs packet)
  -> INT-1 integration/reduce
  -> REV-1 independent reviewer
  -> QA-1 aggregate QA
  -> human Implement Changes approval
  -> Code Review
  -> final QA / sign-off
```

`CT-PKG-DOC` may run parallel with `CT-CORE` after Test Plan approval because it owns separate files. `CT-CLI` is serial after `CT-CORE` because both modify `scripts/ai-usage-accounting.js` and share test-file ownership. Integration and aggregate QA are serial-only.

### Worker-ready packets

| ID | Exact ownership | Isolated write/build state | Inputs/dependencies | Readiness/wave | Focused check | Output contract | Integration/review/commit owner |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P0-PLAN | `docs/plans/ai-usage-accounting-mvp.md`: Research decisions, scope, schema, CLI, integrity, map, acceptance. | Shared `wasm` worktree; only this Plan file. No build or runtime ledger. | Approved Research SHA and base revision. | Ready now; serial-only Plan deliverable. | `node scripts/format-whitespace.js --check docs/plans/ai-usage-accounting-mvp.md`; links; diff check. | Exact Plan SHA-256 and approval-ready diff. | Orchestrator/integration owner; Development QA; commit owner only after QA-cleared substep. |
| TP-1 | A separate future Test Plan only. | Dedicated Plan/Test Plan worktree; no test or source edit. | P0-PLAN PASS and human approval. | Blocked until Plan approval. | Case coverage, fixture isolation, command contracts, setup/teardown, red baseline. | Approved Test Plan revision. | Test Plan owner; Development QA; commit owner only after QA. |
| CT-CORE | Combined storage/test TDD for `scripts/ai-usage-accounting.js` storage/export seam, `scripts/ai-usage-accounting.test.js` storage partitions, and `.gitignore`. | Private task worktree and temporary ledger directory. No real ledger, build, browser, or server. | TP-1 approved; combined-TDD approval; exact base and private worktree. | Wave 1 after Test Plan. | Storage subset, strict validation, atomic rewrite, private ignore check. | Intended-red evidence; passing storage tests; reviewed diff; exact final worktree revision. | Integration owner; Development Reviewer; commit owner. |
| CT-CLI | Combined CLI/test TDD for CLI portions of `scripts/ai-usage-accounting.js` and CLI partitions in `scripts/ai-usage-accounting.test.js`. | Private worktree serial after CT-CORE integration or patch handoff; no real ledger. | CT-CORE green and reviewed patch. | Wave 2, serial with CT-CORE on shared script/test files. | CLI subprocess subset, JSON/human output, exit codes, filters, label semantics. | Intended-red evidence; passing CLI tests; reviewed diff. | Integration owner; Development Reviewer; commit owner. |
| CT-PKG-DOC | `package.json` package scripts and optional `README.md` command example. | Independent private worktree; no runtime state or shared script writes. | TP-1 approved and exact package conventions. | Wave 1; may run parallel with CT-CORE. | Focused test script and package JSON parsing. | Package scripts work from the repository root; README examples match actual CLI. | Integration owner; Development Reviewer; commit owner. |
| INT-1 | Integrate accepted storage, CLI, test, package, and ignore diffs. | One integration worktree at the exact approved base plus accepted worker outputs. | CT-CORE, CT-CLI, and CT-PKG-DOC complete with substep reviews. | Serial-only reduce task after worker packets. | Complete focused suite; package script; JSON parse; whitespace/diff checks. | Conflict-free integrated revision and exact commit range. | Orchestrator integration owner; Development Reviewer; commit owner. |
| REV-1 | Independent final diff and security/format review. | Read-only review of exact integrated revision. | INT-1 exact revision and validation evidence. | Serial-only final review. | Severity-ordered correctness, privacy, atomic-write, and scope review. | Findings resolved or accepted residual risks; fresh re-review evidence. | Development Reviewer, independent of authors; no commit authority. |
| QA-1 | Aggregate stage QA and exact revision binding. | Read-only QA of final diff, tests, reviews, and commit range. | REV-1 complete. | Serial-only stage gate. | Stage acceptance, real-ledger isolation, exact revision, and regression scope. | PASS, FAIL, or BLOCKED package for human approval. | Development QA; human stage approval. |

Shared mutable state is the test/script files and private ledger directory. Only one packet may write each script/test file at a time. CT-PKG-DOC is independently writable. Browser, build, server, and real-ledger state are not shared with implementation packets.

The critical path is:

```text
P0-PLAN -> TP-1 -> CT-CORE -> CT-CLI -> INT-1 -> REV-1 -> QA-1 -> human approval -> Code Review -> final QA
```

CT-PKG-DOC exposes a bounded parallel opportunity after Test Plan approval but should not be allowed to change CLI semantics or script names without integration review.

## Verification Plan

No build or runtime test is authorized in this planning stage.

When later approved, verification shall proceed in this order:

1. Static package/JSON and whitespace checks.
2. Focused storage tests and CLI subprocess tests.
3. Intended-red evidence during combined-TDD packets.
4. The complete `node --test scripts/ai-usage-accounting.test.js` suite.
5. `npm run test:ai-usage` if the package script is approved.
6. `git diff --check` over task-owned files.
7. Manual temporary-ledger CLI smoke test; it shall use `--file` or an isolated environment rather than `.ai-usage.jsonl` unless the user deliberately invokes the real private ledger.
8. Repository source tests only if the implementation stage expands scope or package scripts alter shared `test:source` wiring.

A process exit of zero is not success evidence; tests shall inspect record bytes, output, summaries, exit codes, cleanup, and ledger isolation.

## Rollback

If implementation proves unsuitable:

- Remove only task-owned implementation files and package/documentation edits.
- Restore `.gitignore` only to remove the exact ledger rule.
- Do not delete a runtime `.ai-usage.jsonl` containing user data unless the user separately authorizes it.
- Do not rewrite Git history or remove already-created implementation commits without separate approval.

## Open Questions

No open question currently blocks the Plan artifact, but implementation must not proceed until these remaining details are covered by the approved Test Plan:

- Exact JSON field names for summary output, if a future review changes `record_count` or human output.
- Windows temporary-file rename and private-file mode behavior.
- Node engine support, if repository tooling or CI has a declared minimum.

## Completion Criteria

The MVP is complete only after future approved implementation stages prove:

- A private ledger exists outside source control and ignores its exact path.
- All CRUD and summary operations work against temporary ledgers.
- The only stored cost fields are cents and whole credits.
- CO₂ is derived from credits without ever becoming an input or stored field.
- Strict validation blocks malformed agent data.
- Test-first red evidence and green/refactor evidence exist for combined-TDD packets.
- Independent review and aggregate QA pass the exact integrated revision.
- No commit, push, browser build, or historical migration occurred outside approval.

<!-- Co-authored by GitHub Copilot. Scope: minimal AI usage accounting MVP planning. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. Elapsed wall-clock: partial interval starting 2026-11-28T18:06:22Z. Subagent usage: 2 Research Agent assignments, 1 Research QA, 2 Planning agents, and 1 Planning QA if completed. Energy (kWh) and CO2: unavailable. -->
