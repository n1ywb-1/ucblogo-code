# Plan: Implement Backport Phase 1 — Tests and CI/CD

> **Status:** Proposed implementation plan. It authorizes no implementation, branch creation, commits, rebases, pushes, pull requests, builds, package installation, or deployment. It begins only after upstream approval.
>
> **Scope revision:** 2026-12-01. Phase 1 contains tests and necessary toolchain/CI/CD infrastructure only. C and Web implementation backports are later phases. The `wasm` branch is frozen.

## Objective

Establish upstream test/CI/CD insurance after PR #283 is disposed, using only test files and the minimum build/toolchain plumbing needed to run and grade them.

Phase 1 is complete when approved test coverage and CI/CD gates pass on master or an explicitly named predecessor and no implementation behavior has been added.

## Phase 1 includes

- Expanded Logo unit coverage for wx and Unix console.
- Memory/GC/ASAN and allocation-heavy regressions where useful and approved.
- Approved Unix PTY coverage.
- Approved wx smoke coverage and deterministic CI-owned baselines.
- Minimum build/toolchain changes required to compile or execute test targets.
- CI/CD individual-result grading, artifact retention, and skipped/missing report handling.
- Test comments and directly necessary test documentation.

## Phase 1 excludes

- C feature fixes or general UCBLogo implementation changes.
- Shared evaluator, GC, parser, I/O, terminal, or graphics backports.
- Web runtime, UI, filesystem, PWA, packaging, deployment, or generated-artifact changes.
- Optional build modernization that is not needed to run or grade tests.
- Branch, rebase, or development work on the frozen `wasm` snapshot.

## Preconditions

1. Phase 0 audit is complete.
2. PR #283 disposition is recorded.
3. Exact test surfaces, new paths, baselines, and CI scope are approved.
4. Current upstream master is verified.
5. Test commands and result formats are reproducible in fresh isolated trees.

## Execution sequence

### 1. Create master-based test PRs

- Start from current master or an explicitly named predecessor PR.
- Prefer existing suite files and CI jobs.
- Add only tests and minimum build/CI plumbing necessary to run them.
- Keep each PR focused on one reviewable test objective.

### 2. Add and document tests

- Explain invariant, setup, controls, expected result, setup failure versus behavioral failure, rerun command, and platform scope.
- Comment C fixtures and Logo test cases so a maintainer can understand them fresh.
- Preserve DOS/Unix line endings and avoid whitespace normalization unless the test file itself requires a format conversion that is explicitly reviewed.

### 3. Add minimum CI/CD support

- Grade individual reports rather than process exit or aggregate completion text alone.
- Reject missing, empty, timed-out, failed, or unexplained report conditions.
- Retain logs and approved baselines on failure.
- Show skipped/unavailable coverage explicitly.
- Keep Web jobs outside this phase unless test coverage or build prerequisites require a separately approved gate.

### 4. Approval gates

#### Gate A — Unix PTY

Approve exact `tests/native/pty_terminal.py` scope and environment assumptions before implementation.

#### Gate B — wx smoke

Approve exact `tests/native/wx_smoke.py`, README, and every PNG baseline. Baselines must come from CI, not workstation captures.

#### Gate C — CI/CD build plumbing

Approve the minimum workflow/build changes needed to compile and execute tests. Separate optional modernization from required support.

## Defect boundary

A test may reveal a defect, but a defect fix is not permitted inside a Phase 1 test PR. Document the defect and open a separate Phase 2 implementation PR with setup-valid red evidence, a focused regression, legacy-native green evidence, and validation scope.

General improvements discovered while tests are added are not defect fixes and belong in Phase 3 unless they are a minimum necessary test prerequisite.

## PR requirements

Every Phase 1 PR must:

- target master or a named predecessor;
- contain test/CI/test-toolchain scope only;
- include exact base SHA and commands;
- run on fresh clean source/build state;
- report individual results and known upstream exceptions;
- include commented fixtures/tests;
- contain no C behavior, runtime, UI, PWA, deployment, or generated-artifact implementation.

## Scope-integrity QA

Before submission:

1. Compare PR text with the complete raw diff.
2. Map every hunk to test coverage or required test plumbing.
3. Warn if the PR appears to contain multiple substantive semantic sets.
4. Remove or explicitly approve unrelated build modernization or general bug fixes.
5. Do not declare the PR ready until setup validity and individual test evidence are verified.

Semantic sets are subjective. Technically necessary test/build plumbing may remain together, but unrelated implementation behavior must move to a later phase.

## Reconciliation and completion

Maintain the immutable Phase 0 ledger, PR #283/PR #268 state, PR-stack tracker, base/predecessor list, and validation evidence.

Before Phase 1 closes:

- refresh upstream refs and PR states;
- confirm test/CI disposition;
- confirm every PR is merged or explicitly deferred;
- verify no implementation behavior or unrelated modernization is hidden in a test PR.

`wasm` is not reconciled as an ongoing branch. It remains a frozen source snapshot and is accounted for by the static convergence ledger.

## Stop conditions

Stop and report an andon for:

- a requirement that changes implementation behavior rather than test infrastructure;
- ambiguous upstream refs/SHA state;
- stale or unverifiable test artifacts;
- an approval-gated new path or baseline without approval;
- a test setup that cannot distinguish setup failure from behavior failure;
- an unexplained unrelated hunk.

## Relevant files

- `docs/plans/wasm-upstream-integration.md` — source of truth;
- `docs/plans/wasm-upstream-phase-0.md` — frozen-snapshot audit procedure;
- `docs/plans/wasm-upstream-integration-summary.md` — maintainer-facing summary;
- `.github/workflows/ci.yaml` — CI/CD result grading;
- `tests/UnitTests.lg`, `tests/UnitTests-*.lg` — Logo test suites;
- `tests/native/pty_terminal.py`, `tests/native/wx_smoke.py`, approved wx baselines — approval-gated smoke coverage;
- `Makefile.am`, `configure.ac` — only minimum test/build plumbing unless separately authorized.

<!-- Co-authored by GitHub Copilot. Scope: WASM upstream backport Phase 1 test/CI/CD plan. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. -->
