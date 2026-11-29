# Research Findings: Minimal AI Usage Accounting MVP

**Status:** Complete
**Researched:** 2026-11-28 (UTC)
**Question:** What repository-aligned storage, CLI, and test-first approach is sufficient for a private, dependency-free MVP tracking dollar cost, credit cost, and derived CO₂?
**Scope and assumptions:** Clean-room design only. Repository-local private storage is assumed. Existing commit accounting, usage ledgers, accounting plans, accounting tests, and historical accounting reports were excluded. This is evidence for a later Plan; it does not implement or approve implementation.

## Key Findings

- A dependency-free Node.js CLI fits the repository's existing `scripts/` and `node:test` conventions.
- JSON Lines is the simplest append-oriented private ledger representation. Update and delete are full-record rewrites, but the MVP does not require concurrent writers or merging.
- The ledger must be private and ignored by Git. `.gitignore` has no existing private ledger rule or ledger filename.
- Node built-ins cover UUIDs, UTC timestamps, temporary directories, strict assertions, subprocess execution, and JSON parsing/writing.
- The repository's authoritative workflow is Research, Plan, Test Plan, Implement Tests, Implement Changes, and Code Review. Combined TDD is only a task-scoped deviation; it skips the Implement Tests stage and uses red-green-refactor inside an explicitly approved Implement Changes packet.
- For this CLI, expected-red tests should be isolated in a temporary ledger and must fail because behavior is absent, not because setup, syntax, or infrastructure is broken.
- The repository has no existing JavaScript atomic-write abstraction. A temp sibling file plus atomic rename is a new implementation detail, but there is a repository precedent for temp-plus-replace in Python.

## Evidence Ledger

| ID | Finding | Type | Confidence and basis | Source and date | Planning relevance |
| --- | --- | --- | --- | --- | --- |
| E1 | The package uses dependency-free Node scripts and exposes source tests through npm scripts. | direct observation | High; package manifest is explicit. | [package.json](../../package.json), checked 2026-11-28 | A focused `node --test` command and optional npm convenience script fit existing conventions. |
| E2 | CLI tests use `node:test`, `node:assert/strict`, temporary directories, `t.after`, and `spawnSync(process.execPath, ...)`. | direct observation | High; pattern appears in the source test suite. | [scripts/format-whitespace.test.js](../../scripts/format-whitespace.test.js), checked 2026-11-28 | A temporary-ledger subprocess test harness is directly reusable in style. |
| E3 | The existing CLI exports testable functions and guards direct execution. | direct observation | High; implementation pattern is explicit. | [scripts/format-whitespace.js](../../scripts/format-whitespace.js), checked 2026-11-28 | A pure storage/formatting seam plus direct CLI execution should keep tests small. |
| E4 | Repository ignore policy has no ledger-specific private-data rule. | direct observation | High; exact scoped ignore file reviewed. | [.gitignore](../../.gitignore), checked 2026-11-28 | Planning must add an exact private ledger ignore pattern. |
| E5 | Node built-ins provide UUID generation, UTC ISO timestamps, file operations, temporary directories, and JSON parsing. | documented fact / direct observation | High; repository tests already use `randomUUID` and ISO timestamps. | [turtle-graphics-examples.testcafe.js](../../tests/acceptance/turtle-graphics-examples.testcafe.js), checked 2026-11-28 | No dependency is needed for record IDs or timestamps. |
| E6 | The authoritative workflow is Research -> Plan -> Test Plan -> Implement Tests -> Implement Changes -> Code Review. | direct observation | High; shared workflow contract is explicit. | [.github/workflows/development-orchestration.md](../../.github/workflows/development-orchestration.md), checked 2026-11-28 | Implementation and tests remain blocked until their later gates and approvals. |
| E7 | Combined TDD requires explicit task approval and skip Implement Tests while preserving red-green-refactor, QA, review, and three-strike escalation. | direct observation | High; task-scoped template is explicit. | [.github/prompts/combined-tdd-deviation.prompt.md](../../.github/prompts/combined-tdd-deviation.prompt.md), checked 2026-11-28 | The later implementation Plan must record an exact approved combined-TDD scope or use normal separate stages. |
| E8 | Valid red failures must result from absent behavior, not setup, syntax, stale artifacts, or infrastructure. | direct observation | High; shared workflow and its QA role are explicit. | [.github/workflows/development-orchestration.md](../../.github/workflows/development-orchestration.md), checked 2026-11-28 | Focused tests need deterministic temporary ledgers and subprocess setup. |
| E9 | Atomic sibling temp-file replacement is established in repository Python tooling, although no JavaScript abstraction exists. | direct observation | Medium; pattern is reusable but language-specific. | [scripts/ci-test-stats.py](../../scripts/ci-test-stats.py), checked 2026-11-28 | Update/delete can use write-temp plus rename, requiring post-write verification and temporary cleanup tests. |
| E10 | JSON Lines keeps append simple but makes update/delete full-line rewrites. One JSON array has simpler decoding but requires a full rewrite for every mutation. | inference | High; follows directly from the data models and repository file operations. | [scripts/format-whitespace.js](../../scripts/format-whitespace.js), [scripts/build-help.js](../../scripts/build-help.js), checked 2026-11-28 | JSON Lines is the low-complexity append-oriented recommendation for this private, low-volume ledger. |

## Options and Trade-offs

### Storage format

- **JSON Lines:** One UTF-8 record per line. Append is direct and easy to inspect. Update/delete validate all lines and atomically rewrite the file. This is the recommended MVP format.
- **Single JSON array:** Every operation reads and rewrites one document. It is simpler in isolation but less append-friendly and less tolerant of partial line growth.
- **CSV or TSV:** Human-readable and simple, but quoting, escaping, strict validation, future extensions, and machine-readable optional fields make it less suitable than JSON Lines.
- **SQLite or another database:** Stronger querying and concurrency, but disproportionate dependency and operational complexity for the MVP.

### Record shape

- Suggested required fields: `schema`, `id`, `timestamp`, `usd_cents`, `credits_used`.
- Suggested optional field: `label`.
- Unknown fields should be rejected to catch agent or script formatting mistakes.
- CO₂ should be derived from credits rather than stored, so it cannot drift from the defining formula.
- Integer cents and whole integer credits avoid currency and credit-format ambiguity.

### CLI architecture

- One CommonJS script in `scripts/` can own argument parsing, strict storage validation, CRUD operations, human formatting, JSON output, and direct-execution behavior.
- One focused `node:test` file can test the module and spawn the CLI through `spawnSync` for exit/output/file mutations.
- Temporary ledgers should replace the default private repository file in tests, preserving no task-owned user data.
- `--json` should produce only machine-readable JSON; normal output can be human-readable text.

### Update and delete semantics

- Stable UUID IDs provide unambiguous `show`, `update`, and `delete` targets.
- Patch-style update must define how a label is removed and whether omitted options preserve existing values.
- Date filtering must define whether timestamps or UTC calendar dates are matched and whether end dates are inclusive.
- Missing ledgers should be an empty read state for read-only operations, while mutations should create the file deliberately.

## Conflicts and Counterevidence

- No existing private ledger convention was found. This MVP should add a clean-room location rather than reuse or migrate historical accounting state.
- The repository uses direct JavaScript writes in some tools and temp-plus-replace in Python; JavaScript atomic rewrite behavior is a new small local convention, not an established abstraction.
- The repository package manifest has no `engines` field, so Node 20 is an existing tooling prerequisite but not an independently declared runtime contract.
- The standalone research did not verify external provider billing APIs or real-world credit semantics; this MVP should assume caller-supplied numbers.

## Constraints and Dependencies

- No external network, database, provider API, browser UI, Git hook, or commit-message format is required.
- Ledger location and Git ignore behavior must remain private and repository-local.
- Dollar and credit precision are caller-supplied integer quantities.
- CO₂ kg is computed as `credits_used * 0.2`.
- The implementation must use ordinary Node number arithmetic for this private user-specific MVP; this Research pass does not establish a general-purpose precision requirement.
- Normal workflow gates remain in force unless the human separately approves a task-scoped combined-TDD deviation.

## Unknowns and Unverified Items

- Final exact ledger filename and CLI script name remain Plan decisions.
- Exact update options for removing a label are unresolved; they need an explicit representation.
- Exact date-filter boundaries need an explicit UTC rule.
- Whether JSON output totals use cents and credits plus derived `co2_kg` is the recommended Plan surface, but it has not been implemented or tested.
- Atomic write portability and cleanup behavior on Windows were not runtime-tested in this repository pass.
- No build, browser test, implementation, or TDD red/green execution was performed.

## Search Coverage and Limitations

Reviewed repository package scripts, `.gitignore`, Node CLI/unit-test patterns, a temp-plus-replace Python precedent, workflow TDD gates, and the combined-TDD prompt template. Searched locally for only generic storage and test conventions. Existing accounting, commit-accounting, cost, credit, and CO₂ references were excluded and were not read as evidence.

## Planning Handoff

Planning should define:

1. Exact ledger path and ignore rule.
2. Exact record schema and strict validation rules.
3. Exact `add`, `list`, `show`, `update`, `delete`, `summary`, and `validate` behavior.
4. `--json`, human output, exit codes, label patch/removal behavior, and UTC date boundaries.
5. Atomic append/rewrite behavior and missing-ledger behavior.
6. A test-first implementation packet using temporary ledgers and subprocess assertions.
7. Whether implementation follows the normal separate Implement Tests stage or an exact task-scoped combined-TDD deviation.

The evidence supports JSON Lines plus a dependency-free Node CLI as the least-complex clean-room MVP. Sequencing and the implementation-ready task graph belong in the Plan stage.

## Sources

- [package.json](../../package.json)
- [.gitignore](../../.gitignore)
- [scripts/format-whitespace.js](../../scripts/format-whitespace.js)
- [scripts/format-whitespace.test.js](../../scripts/format-whitespace.test.js)
- [scripts/ci-test-stats.py](../../scripts/ci-test-stats.py)
- [tests/acceptance/turtle-graphics-examples.testcafe.js](../../tests/acceptance/turtle-graphics-examples.testcafe.js)
- [.github/workflows/development-orchestration.md](../../.github/workflows/development-orchestration.md)
- [.github/prompts/combined-tdd-deviation.prompt.md](../../.github/prompts/combined-tdd-deviation.prompt.md)

<!-- Co-authored by GitHub Copilot. Scope: clean-room AI usage accounting MVP research. Model: MAI Code 2 Flash; reasoning effort unavailable. Elapsed wall-clock time: partial task interval, 2026-11-28 UTC. Subagent usage: 2 Research Agent assignments plus 1 QA assignment. Energy (kWh) and CO2: unavailable. -->
