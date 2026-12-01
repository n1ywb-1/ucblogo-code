# Plan: Backport the Frozen WASM Web Edition into Upstream `master`

> **Status:** Approved planning source of truth. The `wasm` branch is frozen at an immutable snapshot. This document does not authorize implementation, branch operations, pull requests, rebases, pushes, or releases. Implementation remains deferred pending upstream maintainer approval.
>
> **Priority revision:** 2026-12-01. PR #283 ASAN work is separate upstream work. After it is disposed, Phase 1 backports tests and necessary toolchain/CI/CD infrastructure only. C, runtime, UI, and deployment backports follow in later phases. Master is the healthy integration baseline.

## Backport priority and quality rationale

The frozen snapshot is the source inventory for incremental upstream backports. The sequence is:

1. **Dispose of ASAN integration separately.** PR #283 is already under upstream review and predates this plan. It supplies ASAN/fake-stack GC work and a focused memory-manager regression, but it is a historical exception, not a template for future PR shape.
2. **Backport test and CI/CD insurance in Phase 1.** Add useful Logo unit coverage, memory/GC/ASAN coverage where appropriate, approved PTY and wx smoke checks, deterministic baselines, minimum test/toolchain plumbing, and individual result grading.
3. **Backport implementation capabilities later.** Land shared C/build compatibility, the WASM skeleton, runtime, UI, persistence, PWA, deployment, documentation, and remaining features in later master-based phases.
4. **Complete a convergence ledger.** Account for every frozen-snapshot capability as landed, deferred, or intentionally excluded. The frozen snapshot receives no ongoing commits or reconciliation interval.

For C work, maintain the highest quality bar:

- Design for legacy ABI, platform, stack, GC lifetime, object/no-object, and native build compatibility as primary requirements.
- Explain every meaningful block: problem, necessity, Web Edition versus general UCBLogo purpose, affected invariant, and validation evidence.
- Add focused red/green or native regression tests when a C change alters runtime behavior.
- Preserve existing line endings, indentation, whitespace, and surrounding style.
- Exclude incidental cleanup, renames, warning fixes, formatting, and unrelated bug repairs from behavioral C PRs.
- Perform scope-integrity QA against the complete raw diff and commit history; a multiple-semantic-set result is a warning, not a fixed line-count rule.

## Objective

Integrate the intentional functionality of the frozen `wasm` snapshot into `jrincayc/ucblogo-code:master` through small, independently reviewable backport PRs. Master remains the integration baseline; the frozen snapshot is the source inventory and does not receive further development.

Splitting is a means to reduce upstream review risk. Completion requires upstream master to contain the intentional Web Edition capabilities and infrastructure, with tests proving native and Web behavior.

Success requires:

- PR #283 ASAN work merged or explicitly superseded through upstream review;
- a Phase 1 test/CI/CD insurance package merged or explicitly agreed as deferred;
- incremental C, runtime, UI, filesystem, documentation, toolchain, packaging, PWA, and deployment backports landed without unexplained capability gaps;
- known-good master native and Web targets;
- final retirement or supersession of PR #268 only as upstream behavior is completed;
- master as the canonical integrated source.

## Constraints

- Target `jrincayc/ucblogo-code:master`; verify remotes and SHAs before major checkpoints.
- Treat `wasm` as frozen. Do not create ongoing commits, rebase it, rewrite it, or maintain a live development delta.
- Use master-based branches for all implementation work. Do not develop backports directly on `wasm`.
- Phase 0 creates no PR and performs no implementation.
- Phase 1 contains tests and necessary toolchain/CI/CD infrastructure only.
- C implementation, runtime, UI, PWA, deployment, and remaining Web capabilities belong in later phases.
- Treat each PR as one review question. Semantic cohesion takes precedence over fixed line counts.
- Each PR must build and test from its declared base plus explicitly named predecessor PRs.
- A PR must never depend on unpublished work left only in a private integration branch.
- Fix source recipes and source files, not generated Web artifacts, unless repository policy requires an artifact update.
- Native validation remains wx and Unix terminal plus the relevant test coverage.
- C PRs receive a stricter surgicality bar than JavaScript PRs, but neither language accepts avoidable slop or unrelated churn.

## Phase 0 — Audit the frozen snapshot

Phase 0 is audit-only. It creates no PR and performs no backport implementation.

1. **Lock immutable anchors.** Record the current upstream `master` SHA and the frozen `wasm` snapshot SHA. Confirm PR #283 and PR #268 head/base/state.
2. **Inventory the complete delta.** Classify each meaningful hunk as shared C/build work, Web runtime, browser UI, bridge/primitives, graphics, persistence, tests, CI/CD, packaging/deployment, documentation/help/examples, generated output, deletion, obsolete/accidental work, or unrelated general UCBLogo improvement.
3. **Build the dependency graph.** Record compile/link prerequisites, ABI contracts, test targets, CI paths, packaging references, and documentation dependencies.
4. **Capture fresh baseline evidence.** Build and test master and the frozen snapshot in separate trees. Record toolchain/browser versions and known failures reproducible on master.
5. **Create the convergence ledger.** Map every snapshot capability to one disposition: already on master, Phase 1 test/infra, later C/shared backport, later Web backport, deferred, or intentionally excluded. No ongoing `wasm` commit interval is created.
6. **Publish the maintainer tracker.** List candidate PR purpose, dependency, validation, approval gate, and excluded neighboring work. It proposes review boundaries but creates no branch or PR.

## Phase 1 — Test, toolchain, CI/CD, and smoke coverage only

Phase 1 begins after upstream disposition of PR #283 and before implementation backports.

### Phase 1 includes

- Expanded Logo unit coverage for wx and Unix console.
- Memory/GC/ASAN and allocation-heavy regressions where valid and approved.
- Approved Unix PTY coverage.
- Approved wx smoke coverage and deterministic CI-owned baselines.
- Minimum build/toolchain plumbing required to compile and run test targets.
- CI/CD result grading, individual `Ok`/`Failed`/`Error` handling, missing/empty/timed-out report rejection, artifact retention, and visible skipped coverage.
- Test comments and directly necessary documentation needed to explain and rerun coverage.

### Phase 1 excludes

- C behavior fixes or feature backports.
- Shared interpreter, evaluator, GC, parser, I/O, terminal, or graphics implementation changes.
- Browser UI or WebAssembly runtime backports.
- PWA, deployment, generated Web artifacts, or package/release work.
- Optional build modernization not required to run or grade tests.

### Phase 1 execution

1. Create master-based test/CI PRs with only the minimum toolchain/build support needed for the tests.
2. Prefer existing test suites and CI jobs before adding infrastructure.
3. Obtain explicit approval for exact PTY, wx smoke, README, and baseline paths.
4. Keep test PRs independently mergeable on master or a clearly documented predecessor.
5. Grade individual test reports and reject coarse success, missing reports, or unexplained skips.
6. Do not include implementation behavior merely because an added test exposes a defect. Create a separate later implementation PR with its own rationale and scope.

A build-system change belongs in Phase 1 only when required to compile, execute, or report the test package. Optional modernization is deferred or presented separately for maintainer approval.

## Later implementation phases

### Phase 2 — Shared C, build, and native compatibility backports

Backport implementation capabilities from the frozen snapshot in small master-based PRs:

1. Platform boundaries and target guards.
2. GC and lifetime behavior.
3. Evaluator/control flow and platform-neutral fixes.
4. Parser and I/O semantics.
5. Printing and terminal contracts.
6. Graphics and turtle-state compatibility.
7. Minimum build foundation needed for later Web targets.

### Phase 3 — Minimal WebAssembly skeleton

Create independently buildable browser and Node targets, then extend startup, terminal I/O, lifecycle, bridge, graphics, and filesystem behavior vertically.

### Phase 4 — Browser experience

Backport terminal layout/input, mobile input, editor, autocomplete/help, themes/BEL/settings, accessibility, graphics controls, demos, and Web primitives in feature-sized PRs.

### Phase 5 — Tooling, CI/CD, packaging, and deployment

Backport npm/toolchain work, browser/Node CI gates, PWA assets, service-worker/Workbox generation, staging, deploy workflow, release tags, and verification as separate pieces.

### Phase 6 — Documentation, organization, and cleanup

Update manuals, examples, demos, platform support, build instructions, and repository organization. Move Web-only paths only in move-only or tightly controlled follow-up PRs. Separate cleanup from behavioral changes.

## Verification per PR

1. Use a fresh master-based worktree/check out and never alter the frozen snapshot.
2. Run clean builds for the PR's declared targets and verify selected macros/sources.
3. Grade every relevant Logo and infrastructure result individually.
4. Run wx and Unix terminal checks for C/shared backports and browser/Node checks for Web backports.
5. Inspect raw C diffs for line-ending, whitespace, formatting, and unrelated-change churn.
6. State exact base SHA, source snapshot, commands, targets, individual results, gaps, and upstream-baseline exceptions.
7. Run final scope-integrity QA against the actual diff and commit history.

<!-- Co-authored by GitHub Copilot. Scope: frozen-WASM upstream backport roadmap. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. Elapsed wall-clock time: unavailable; a task start timestamp was not recorded. Energy (kWh) and CO2: unavailable; no measured data or defensible estimation inputs available. -->
