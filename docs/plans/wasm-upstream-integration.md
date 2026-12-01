# Plan: Backport the Frozen WASM Web Edition into Upstream `master`

> **Status:** Approved planning source of truth. The `wasm` branch is frozen at an immutable snapshot. This document does not authorize implementation, branch operations, pull requests, rebases, pushes, or releases. Implementation remains deferred pending upstream maintainer approval.
>
> **Priority revision:** 2026-12-01. PR #283 ASAN work is separate upstream work. After it is disposed, Phase 1 backports tests and necessary toolchain/CI/CD infrastructure only. Phase 2 backports fixes for demonstrably broken legacy behavior. Phase 3 backports general improvements to legacy C and native behavior. Shared, Web, packaging/deployment, and cleanup work follows in later phases. Master is the healthy integration baseline.

## Backport priority and quality rationale

The frozen snapshot is the source inventory for incremental upstream backports. The sequence is:

1. **Dispose of ASAN integration separately.** PR #283 is already under upstream review and predates this plan. It supplies ASAN/fake-stack GC work and a focused memory-manager regression, but it is a historical exception, not a template for future PR shape.
2. **Backport test and CI/CD insurance in Phase 1.** Add useful Logo unit coverage, memory/GC/ASAN coverage where appropriate, approved PTY and wx smoke checks, deterministic baselines, minimum test/toolchain plumbing, and individual result grading.
3. **Backport legacy bug fixes in Phase 2.** Only changes that repair demonstrated regressions or incorrect legacy behavior enter this phase; they must include a red/green or equivalent regression and a legacy-proof validation matrix.
4. **Backport general legacy improvements in Phase 3.** Add useful, backward-compatible C/native improvements that are not bug fixes, such as cleaner platform boundaries or non-breaking interface, parser, I/O, printing, GC/lifetime, graphics, or build improvements.
5. **Backport shared and Web implementation in later phases.** Land shared C/build compatibility, the WASM skeleton, runtime, UI, persistence, PWA, deployment, documentation, and remaining features in later master-based phases.
6. **Complete a convergence ledger.** Account for every frozen-snapshot capability as landed, deferred, or intentionally excluded. The frozen snapshot receives no ongoing commits or reconciliation interval.

For C work, maintain the highest quality bar:

- Design for legacy ABI, platform, stack, GC lifetime, object/no-object, and native build compatibility as primary requirements.
- Explain every meaningful block: problem, necessity, bug fix versus general improvement, affected invariant, and validation evidence.
- Add focused red/green or native regression tests for bug fixes and appropriate coverage for general improvements.
- Preserve existing line endings, indentation, whitespace, and surrounding style.
- Exclude incidental cleanup, renames, warning fixes, formatting, and unrelated bug repairs from behavioral C PRs.
- Perform scope-integrity QA against the complete raw diff and commit history; a multiple-semantic-set result is a warning, not a fixed line-count rule.

## Objective

Integrate the intentional functionality of the frozen `wasm` snapshot into `jrincayc/ucblogo-code:master` through small, independently reviewable backport PRs. Master remains the healthy integration baseline; the frozen snapshot is the source inventory and does not receive further development.

Completion requires master to contain the intentional Web Edition capabilities and infrastructure, with tests proving native and Web behavior and preserving legacy compatibility.

## Phase 0 — Audit the frozen snapshot

Phase 0 is audit-only. It creates no PR and performs no backport implementation.

1. Lock immutable master and snapshot anchors.
2. Inventory every hunk and classify bug fix, general legacy improvement, shared C/build work, tests/CI/CD, Web runtime/UI, persistence, packaging/deployment, docs, generated output, or excluded work.
3. Build dependency and test graphs.
4. Capture fresh master/snapshot baseline evidence.
5. Create a static convergence ledger for every capability.
6. Publish the maintainer tracker and approval gates. It proposes review boundaries but creates no branch or PR.

## Phase 1 — Test, toolchain, CI/CD, and smoke coverage only

### Includes

- Expanded Logo unit coverage for wx and Unix console.
- Memory/GC/ASAN and allocation-heavy regressions where valid and approved.
- Approved PTY and wx smoke coverage.
- Minimum build/toolchain plumbing needed to compile and run tests.
- CI/CD individual-result grading, missing/empty/timed-out rejection, artifact retention, and visible skipped coverage.
- Test comments and directly necessary test documentation.

### Excludes

- C bug fixes or general legacy improvements.
- Shared interpreter, evaluator, GC, parser, I/O, terminal, or graphics implementation changes.
- Web runtime/UI/PWA/deployment/generated-artifact changes.
- Optional build modernization not required to run or grade tests.

A test that reveals a defect does not become an implementation PR here. The defect moves to Phase 2 with its own red/green evidence and scope.

## Phase 2 — Legacy bug fixes

Backport only demonstrable bug fixes in legacy C or native behavior.

- Start from a setup-valid failing case or reproducible legacy defect.
- Keep one bug invariant and one review question per PR where practical.
- Add or update the narrow regression test.
- Preserve current correct behavior and explicitly document the legacy invariant protected.
- Rerun wx, Unix terminal, objects/no-objects, and relevant ASAN/memory cases before and after.
- Do not combine an unrelated general improvement or cleanup with the bug fix.
- If the defect fix depends on a general improvement or shared interface, keep or split the work only when both PRs remain independently buildable and testable.

## Phase 3 — General improvements to legacy code

Backport backward-compatible improvements that do not claim to repair an existing wrong behavior.

- Platform and build-boundary cleanup needed to improve maintainability or native/Web compatibility.
- Safe parser, I/O, printing, GC/lifetime, graphics, terminal, and warning/overflow improvements that remain behavior-preserving or have explicit compatibility evidence.
- API, structure, documentation, and testability improvements.
- Separate general improvements from bug fixes even when their source regions overlap.
- Use a legacy regression suite plus focused tests for new capability or invariant.
- Do not bundle modernization with a bug fix; present it as a separate PR or a clearly disclosed technical dependency.

## Phase 4 — Shared C, build, and native/Web compatibility backports

Backport implementation capabilities that are shared or technically necessary for later Web support:

1. Platform boundaries and target guards.
2. GC/lifetime and NODE layout compatibility.
3. Evaluator/control flow and platform-neutral fixes.
4. Parser/I/O/printing contracts.
5. Graphics and terminal-neutral operations.
6. Minimum build foundation needed for the WASM skeleton.

## Phase 5 — Minimal WebAssembly skeleton

Create independently buildable browser and Node targets, then extend startup, terminal I/O, lifecycle, bridge, graphics, and filesystem behavior vertically.

## Phase 6 — Browser experience

Backport terminal layout/input, mobile input, editor, autocomplete/help, themes/BEL/settings, accessibility, graphics controls, demos, and Web primitives in feature-sized PRs.

## Phase 7 — Tooling, CI/CD, packaging, and deployment

Backport npm/toolchain work, browser/Node CI gates, PWA assets, service-worker/Workbox generation, staging, deploy workflow, release tags, and verification as separate pieces.

## Phase 8 — Documentation, organization, and cleanup

Update manuals, examples, demos, platform support, build instructions, repository organization, move-only path changes, obsolete plans, and cleanup separately from behavioral changes.

## Verification per PR

1. Use a fresh master-based worktree/check out and never alter the frozen snapshot.
2. Run clean builds for the PR's declared targets and verify selected macros/sources.
3. Grade every relevant Logo and infrastructure result individually.
4. For legacy bug fixes, demonstrate red then green evidence and rerun the legacy native matrix.
5. For general legacy improvements, verify no unintended compatibility regression and run focused plus native gates.
6. Run wx/Unix terminal checks for C/shared backports and browser/Node checks for Web backports.
7. Inspect raw C diffs for line-ending, whitespace, formatting, and unrelated-change churn.
8. State exact base SHA, source snapshot, commands, targets, individual results, gaps, and upstream-baseline exceptions.
9. Run final scope-integrity QA against the actual diff and commit history.

<!-- Co-authored by GitHub Copilot. Scope: frozen-WASM upstream backport roadmap. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. -->
