# Upstream Integration Roadmap

The integration target is **`jrincayc/ucblogo-code`, base branch `master`**. The frozen `wasm` snapshot is source inventory for incremental backports; it is not a continuing development branch.

## Priority sequence

1. **Dispose of ASAN integration separately.** PR #283 is historical, pre-plan upstream ASAN work and is not a template for future PR shape.
2. **Phase 1: backport test and CI/CD insurance.** Add Logo unit coverage, memory/GC/ASAN cases where approved, PTY and wx smoke infrastructure, deterministic baselines, minimum build/toolchain plumbing, and individual-result grading.
3. **Later: backport shared C and build compatibility.** Land platform guards, GC/lifetime, evaluator, parser/I/O, printing/terminal, graphics, and minimum Emscripten foundation changes in small master-based PRs.
4. **Later: backport the Web runtime and UI.** Add browser/Node skeleton, lifecycle, bridge, graphics, persistence, terminal/editor/help/settings, accessibility, demos, and primitives.
5. **Later: package, deploy, document, and organize.** Separate tooling, CI/CD, PWA, service worker, staging/deployment, release verification, docs, and cleanup as practical.

## Phase 0 and frozen snapshot rules

- Phase 0 is audit-only: no branch, PR, commit, rebase, merge, push, or implementation.
- Master is the healthy integration baseline.
- The snapshot SHA is immutable. Do not invent ongoing `wasm` commits or reconciliation intervals.
- Account for every snapshot capability in a static convergence ledger: already on master, Phase 1 test/infra, later C/shared backport, later Web backport, deferred, or excluded.

## Phase 1 rules

- Include tests and the minimum build/toolchain/CI/CD support needed to compile, execute, and grade them.
- Exclude C behavior fixes, runtime/UI/PWA/deployment implementation, and optional modernization.
- If a test reveals a defect, create a separate later implementation PR.
- Reuse existing suites/jobs where possible and show individual, missing, skipped, timed-out, and failed results explicitly.
- Obtain approval for exact PTY and wx smoke paths and CI-owned baselines.

## Review and quality policy

- A PR should represent one review question and an understandable reason to merge.
- Semantic sets are subjective. Required test/build/CI support may be coupled to the primary test objective; unrelated implementation work remains later scope.
- Explain every meaningful hunk: problem, necessity, Web/general UCBLogo category, affected invariant, and validation evidence.
- C diffs are surgical and preserve existing line endings/whitespace. JavaScript remains clear, tested, and free of avoidable churn.
- Every PR supplies exact base SHA, source snapshot, targets, commands, individual results, gaps, and upstream-baseline exceptions.
- Final scope QA compares the stated PR scope and semantic ledger with the complete raw diff and commit history.

## Maintainer handoff

Ask for staged agreement:

1. disposition of PR #283;
2. acceptance of a Phase 1 test/toolchain/CI/CD package;
3. evaluation of later implementation backport slices; and
4. explicit approval for build modernization, PWA/deployment, or release work.

This roadmap authorizes no branch, PR, push, release, or implementation. Follow `docs/plans/wasm-upstream-integration.md` as the source of truth.

<!-- Co-authored by GitHub Copilot. Scope: frozen-WASM upstream backport skill roadmap. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. -->
