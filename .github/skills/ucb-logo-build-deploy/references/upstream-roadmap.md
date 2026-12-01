# Upstream Integration Roadmap

The integration target is **`jrincayc/ucblogo-code`, base branch `master`**. The frozen `wasm` snapshot is source inventory for incremental backports; it is not a continuing development branch.

## Priority sequence

1. **Dispose of ASAN integration separately.** PR #283 is historical, pre-plan upstream ASAN work and is not a template for future PR shape.
2. **Phase 1: backport test and CI/CD insurance.** Add Logo unit coverage, memory/GC/ASAN cases where approved, PTY and wx smoke infrastructure, deterministic baselines, minimum build/toolchain plumbing, and individual-result grading.
3. **Phase 2: backport legacy bug fixes.** Add only demonstrated wrong legacy behavior with red/green evidence and native regression validation.
4. **Phase 3: backport general legacy improvements.** Add backward-compatible native/C improvements that are not bug fixes, kept separate from defect repair and optional modernization.
5. **Phase 4: backport shared C and build compatibility.** Land platform guards, GC/lifetime, evaluator, parser/I/O, printing/terminal, graphics, and minimum Emscripten foundation changes.
6. **Phase 5: backport the Web runtime.** Add the browser/Node skeleton, lifecycle, bridge, graphics, persistence, and runtime paths.
7. **Phase 6: backport the browser experience.** Add terminal/editor/help/settings, mobile input, accessibility, demos, controls, and Web primitives.
8. **Phase 7: package, deploy, and operate.** Separate tooling, CI/CD, PWA, service worker, staging/deployment, release verification, and packaging.
9. **Phase 8: document, organize, and clean up.** Update docs/examples/platform support, move-only paths, obsolete plans, and cleanup separately from behavior.

## Phase 0 and frozen snapshot rules

- Phase 0 is audit-only: no branch, PR, commit, rebase, merge, push, or implementation.
- Master is the healthy integration baseline.
- The snapshot SHA is immutable. Do not invent ongoing `wasm` commits or reconciliation intervals.
- Account for every snapshot capability in a static convergence ledger: already on master, Phase 1 test/infra, Phase 2 legacy bug fix, Phase 3 general legacy improvement, later shared/Web/packaging/deployment work, deferred, or excluded.

## Phase 1 rules

- Include tests and the minimum build/toolchain/CI/CD support needed to compile, execute, and grade them.
- Exclude C behavior fixes and general legacy improvements.
- If a test reveals a defect, create a separate Phase 2 implementation PR.
- Reuse existing suites/jobs where possible and show individual, missing, skipped, timed-out, and failed results explicitly.
- Obtain approval for exact PTY and wx smoke paths and CI-owned baselines.

## Phase 2 and 3 rules

- Phase 2 bug fixes require setup-valid red evidence and green native evidence, plus the smallest regression test.
- Phase 3 improvements must be backward-compatible and explicitly distinguish general improvement from defect repair.
- Do not combine a bug fix with unrelated general cleanup or modernization.
- Rerun relevant wx, Unix terminal, objects/no-objects, and ASAN/memory gates for C changes.

## Review and quality policy

- A PR should represent one review question and an understandable reason to merge.
- Semantic sets are subjective. Required test/build/CI support may be coupled to the primary test objective; unrelated implementation work remains later scope.
- Explain every meaningful hunk: problem, necessity, bug-fix versus general-improvement category, affected invariant, and validation evidence.
- C diffs are surgical and preserve existing line endings/whitespace. JavaScript remains clear, tested, and free of avoidable churn.
- Every PR supplies exact base SHA, source snapshot, targets, commands, individual results, gaps, and upstream-baseline exceptions.
- Final scope QA compares the stated PR scope and semantic ledger with the complete raw diff and commit history.

## Maintainer handoff

Ask for staged agreement:

1. disposition of PR #283;
2. acceptance of a Phase 1 test/toolchain/CI/CD package;
3. review of Phase 2 legacy bug fixes and Phase 3 general legacy improvements; and
4. explicit approval for later shared, Web, PWA/deployment, release, or cleanup work.

This roadmap authorizes no branch, PR, push, release, or implementation. Follow `docs/plans/wasm-upstream-integration.md` as the source of truth.

<!-- Co-authored by GitHub Copilot. Scope: frozen-WASM upstream backport skill roadmap. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. -->
