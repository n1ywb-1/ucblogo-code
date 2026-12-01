# Executive Summary: Backporting the Frozen Web Edition into `master`

> **Status:** Revised 2026-12-01. This is the maintainer-facing summary of `wasm-upstream-integration.md`, the frozen-snapshot backport source of truth.

## Goal

Incrementally backport the intentional functionality of the frozen `wasm` snapshot into `jrincayc/ucblogo-code:master` through small, independently reviewable PRs. Master is the healthy integration target; `wasm` is not an ongoing development branch.

The integration credibility comes from disciplined scope, fresh evidence, commented tests, surgical C diffs, and PRs that answer one clear review question.

## Backport priority

1. **Dispose of ASAN integration separately.** PR #283 predates this plan and is currently upstream work. It is a historical ASAN exception, not a template for future PR history.
2. **Phase 1: backport test and CI/CD insurance.** Add Logo unit coverage, memory/GC/ASAN coverage where approved, PTY and wx smoke coverage, deterministic baselines, minimum build/toolchain plumbing, and individual result grading.
3. **Later phases: backport implementation.** Land shared C/build compatibility, the WASM skeleton, runtime, UI, persistence, PWA, deployment, documentation, and remaining capabilities in small master-based PRs.

## Approach

### 1. Phase 0 audits the frozen snapshot

Record master and snapshot SHAs, PR states, and the complete hunk/dependency inventory. Capture fresh baseline evidence and build a static convergence ledger. Phase 0 creates no PR and tracks no ongoing `wasm` commits.

### 2. Phase 1 adds test/CI/CD insurance

After PR #283 disposition, the next PRs should maximize useful regression coverage with the minimum maintainable infrastructure:

- expanded Logo unit cases for wx and Unix console;
- memory/GC/ASAN and allocation-heavy cases where approved;
- PTY and wx smoke infrastructure;
- CI-owned baselines;
- individual result grading and visible failure reporting;
- only the build/toolchain plumbing required to run tests.

Phase 1 contains no C behavior, runtime, UI, PWA, deployment, or generated-artifact implementation. A test that reveals a defect opens a separate later implementation PR.

### 3. Later phases backport implementation

C/shared compatibility, the WASM walking skeleton, runtime lifecycle, bridge, graphics, persistence, UI, tooling, PWA, deployment, and docs move to later capability-sized phases.

### 4. Preserve scope and rationale

Every PR explains the overall purpose and each meaningful semantic block:

- problem and necessity;
- Web Edition versus general UCBLogo purpose;
- affected legacy invariant;
- fresh evidence; and
- excluded neighboring work.

General UCBLogo improvements are not hidden inside ASAN or test PRs. An unrelated fix is separate unless explicitly accepted.

### 5. Keep C surgical and scope QA strict

C backports preserve line endings and whitespace and exclude unrelated cleanup or formatting. More than one substantive semantic set is a warning; mandatory test/build/CI support may remain coupled, but unrelated implementation behavior must move to a later PR.

Before submission, compare the stated scope against the complete raw diff and commit history.

## Maintainer value

The sequence establishes upstream confidence before implementation backports: observable regression coverage, small review units, documented test intent, and a static convergence ledger for the frozen snapshot.

## Completion criteria

The effort is complete when:

- ASAN integration is merged or superseded;
- Phase 1 test/CI/CD insurance is merged or explicitly deferred;
- master contains incremental C, runtime, UI, persistence, tooling, PWA, deployment, and documentation backports;
- native and Web targets are green;
- no frozen-snapshot capability remains unexplained;
- PR #268 is superseded or explicitly retired when upstream scope warrants it;
- master is the canonical integrated source.

<!-- Co-authored by GitHub Copilot. Scope: frozen-WASM upstream backport executive summary. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. -->
