# Plan: Minimal Native ASAN Merge for Upstream Integration

> **Status:** Planning artifact. It does not authorize branch creation, edits,
> commits, merges, pushes, pull requests, builds, or releases. Implementation
> begins only after the maintainer approves the selected scope.
>
> **Roadmap relationship:** This is a historical ASAN-specific reduction plan for upstream work. The source of truth now defines the frozen `wasm` snapshot, audit-only Phase 0, test/CI/CD-only Phase 1, and later implementation backports. It does not replace or imply a continuing `wasm` branch.

## Objective

Create the smallest upstream changeset that contains only the intentional ASAN
work now present on the local `wasm` branch. The merged result may include
native ASAN implementation, native ASAN build plumbing, ASAN-only documentation
or debugging support, and directly related native regressions.

It must not include Web Edition, PWA, Node, browser, service-worker, deployment,
graphics, UI, JavaScript, package, or unrelated native-maintenance changes.

**JavaScript Logo Inspector exclusion:** The JavaScript Logo Inspector is still
quite rough and is specifically excluded from this ASAN integration. Do not
add or restore `logo-inspect.js`, its build/link wiring, compatibility aliases,
acceptance or source tests, or plans for the inspector. This exclusion also
covers every related C-side inspector surface wherever it appears, including
`mem.c` static assertions/layout assertions and symbol exports, `eval.c` or
other evaluator hooks, `Makefile.am` pre-JS/link wiring, `pre.js` or runtime
hooks, generated-code dependencies, and any other C/JS export or ABI surface
created for the inspector. Inspector-related code must remain out of the new
ASAN branch even if a native or Web build bubble-up failure suggests that one
of these files might be useful.

## Source of truth and conflict policy

- The local `wasm` branch is the source of truth for ASAN behavior and
  implementation when ASAN content conflicts with `asan`.
- This precedence applies only to directly ASAN-related semantics and build
  support: poisoning and unpoisoning, fake-stack GC handling, stack-bottom setup,
  evaluator/allocator diagnostics, and native sanitizer flags.
- Local `wasm` is not the source of truth for unrelated native behavior or
  Web-only functionality.
- Every merge conflict or ambiguous ASAN hunk is an Andon. Work stops immediately
  for manual review; no conflict may be guessed through or silently resolved.
- Before selecting a side or editing a conflict, present the exact file, both
  branch versions, surrounding source, ASAN-only recommendation, and why the
  conflict may affect native behavior.
- Resume only after conflict-specific approval. A blanket approval to continue
  does not authorize resolution of later conflicts; each newly encountered
  conflict requires separate review.

## Preconditions and immutable anchors

- Current checkout: `wasm`.
- Local `asan` tip: `5cea2af1fc4c2560e395a0622c537584e3ce35bf`.
- Local `wasm` tip: `a814dc072e21c7ad8c1c81bcf4a22d1c4b2d39ec`.
- `origin/asan` matches the recorded local ASAN tip.
- `origin/wasm` is at `9fd9f6f6d5fdc5cde2d4522b8488063644011ec1`, older
  than the live local `wasm` tip.
- Merge base: `31709330f75206b09a4acc7f0b0326e27cacc550`.
- Live divergence: 16 commits left (`asan` only) and 498 commits right (`wasm`
  only).
- Do not fetch or use remote `wasm` without a separate ref-refresh approval.
- Do not use the older recorded `c035fa0d64046bba63b92e545c3653cf33abb99b`
  remote-wasm anchor or the stale local `46ea39f23ca083f9506fe6cb3bb513c948353d3a`
  anchor for implementation; they are superseded by the live values above.
- Confirm all live refs and the merge base again immediately before T0 editing.
- Preserve both original branch tips and the merge base as immutable audit
  anchors for this task.
- “New file” means a tracked path present on the tip of `wasm` and absent on
  the tip of `asan`, not an ignored or untracked build artifact.
- “ASAN-related” means directly implementing or supporting memory-safety
  detection on native targets, not merely coexisting in a file touched for ASAN.

## Preflight gates

1. Verify worktree cleanliness, current branch, exact refs, existing local
   changes, and temporary branch/worktree collisions. Do not continue if branch
   state could be confused with uncommitted user work.
2. Record the merge base, branch ancestry, left/right divergence counts, exact
   local SHAs, and toolchain prerequisites. The live evidence required for T0
   is the 31709330 merge base and the 16/498 divergence counts above.
3. Stop if any tip differs from the recorded SHA, the merge base is ambiguous,
   an existing temporary branch name collides, a conflict/GC invariant is
   uncertain, or a required native toolchain is unavailable.
4. Create task-owned worktrees and native build directories under
   `/tmp/copilot/minimal-native-asan/` rather than changing the active `wasm`
   worktree.
5. Do not reuse the active `wasm` configured Makefile, object files, executable,
   browser cache, or generated Web artifacts.

## Serial implementation map

This task is intentionally serial. There is one active implementation owner,
one active writer, and one commit owner in each worktree. Independent targets
must be isolated and run in sequence because Autotools/Make and native object
outputs share mutable build state. Serial-only work is justified by one shared
source snapshot, exact conflict resolution, and staged-diff/commit ownership;
it is not speculative parallelism. The PIM follows the repository's
Plan-stage requirements and the stage order
Research -> Plan -> Test Plan -> Implement Tests -> Implement Changes -> Code
Review.

### Task ledger and dependency waves

| ID | Task / exact ownership | Isolated state and inputs | Dependencies and readiness | Focused check and acceptance | Output contract | Integration / review / commit owner |
|---|---|---|---|---|---|---|
| T0 | **Preflight and immutable snapshot.** Recheck active branch, dirty state, exact refs, merge base, divergence, compiler/wx/Xvfb/ASAN availability, and branch/worktree collisions. Read only; no source writes. | `/tmp/copilot/minimal-native-asan/T0/`. No mutations in the active `wasm` worktree. Inputs: the live local and remote refs in this Plan. | **Ready now** after human Plan approval. Critical shared prerequisite for every implementation task. | Timestamped `git` status/ref/merge-base/divergence output; compiler/toolchain inventory; no ambiguous state. | Ledger entry containing exact SHAs, merge base, divergence, collision list, toolchain availability, and preserved dirty-state inventory. | Integration owner: serial lead. Independent reviewer: none before commit. QA: validates exact evidence. Commit: none. |
| T1 | **Native baseline and red-gate evidence.** In a clean original-`asan` worktree, build supported native targets and run `tests/UnitTests.lg`, `tests/UnitTests-MemMgr.lg`, existing wx smoke/PTy harnesses, and allocation/repeated-GC probes. Candidate source: `logo.h`, `globals.h`, `mem.c`, `main.c`, `eval.c`, `configure.ac`, `Makefile.am`, `address-sanitizer.txt`, and `gdb.rc`. | Separate worktrees/build directories under `/tmp/copilot/minimal-native-asan/T1/`. No active-workspace build or shared objects. Serial target execution. | Blocked by T0 PASS. One critical-path task. | Fresh builds, effective target macros and flags, individual Logo results, no stale executable, and ASAN runtime result where supported. A genuine native defect or ASAN buildability failure may proceed to T2; a known green baseline may proceed to T3. | Timestamped baseline matrix; toolchain/build identity; individual test results; a discriminating red reproducer or an explicitly reasoned “no valid red defect” disposition. | Integration owner: serial lead. Independent reviewer: native/GC reviewer for findings. QA: verifies artifact identity and result grading. Commit: none in T1. |
| T2 | **Test Plan.** Define the smallest native red/green case, expected result, setup/teardown, exact command, environment, fixture needs, timeout, individual grading, and red-vs-green criterion. No test implementation. | `/tmp/copilot/minimal-native-asan/T2/` ledger only. No tracked source writes. | Blocked by T1. **Ready now** only if T1 found a genuine defect and scope remains approved; otherwise skip test implementation and record N/A. | Test Plan exit criteria: concrete input/expected output, original-`asan` target, setup/teardown, narrow command, regression scope, and no Web/Node/browser fixture. | Approved Test Plan or a T1-derived N/A entry explaining why existing coverage/no demonstrated defect is sufficient. | Integration owner: serial lead. Independent QA: Test Plan review. Commit: none. |
| T3 | **Implement Tests.** Add or modify the smallest native test only for the T2 defect. Prefer `tests/UnitTests-MemMgr.lg` or the existing native UnitTests suite. A new native test file is allowed only for a defect not covered by existing tests. | One isolated original-`asan` worktree under `/tmp/copilot/minimal-native-asan/T3/`; test files must be native-only. | Blocked by T2 approval. Serial-only after T1 red evidence. | Run before source implementation. Accept only a genuine intended-behavior failure. Reject setup, syntax, harness, timeout, and stale-build failures as invalid red evidence. | Red test diff, exact command/output, and commit checkpoint labeled as deliberately red. | Independent Development Reviewer: reviews exact test diff. QA: confirms intended red vs setup failure. Commit: test-only red commit, if permanent. |
| T4 | **Deletion-only pruning.** Create `asan-wasm-prune` from the live local `wasm` tip if absent and unused. Generate exact wasm-only, asan-only, and shared tracked inventories. Delete only exact wasm-only tracked paths. | `/tmp/copilot/minimal-native-asan/T4/asan-wasm-prune/`. Inputs: live `asan` and `wasm` tracked trees. | Blocked by T0 PASS. Serial prerequisite for T5-T8. **Critical path.** | Staged name/status diff is deletion-only, exact deleted count is recorded, and no ignored/untracked/build/user file is changed. | Deletion-only commit and exact inventory/top-level classification. | Integration owner: serial lead. Independent reviewer: staged deletion diff. Commit owner: serial commit owner. |
| T5 | **Macro and NODE-poison cleanup.** Restore shared files to original `asan` behavior and reapply only ASAN feature detection and direct POISON/UNPOISON hunk(s). Candidate files: `logo.h`, `globals.h`, `mem.c`, plus directly necessary diagnostics in `eval.c`. | Reuse T4 prune worktree only after T4 commit; one active writer. No concurrent edits. | Blocked by T4. Serial-only because the macro/poison hunks touch shared GC declarations and same worktree state. | Source and native build probe verify non-ASAN no-op behavior and free/reuse poison/unpoison invariants. | Small staged diff assigned to ASAN feature detection or NODE poison/unpoison, focused evidence, and one semantic commit. | Independent GC reviewer; independent QA for scope before/after commit. Commit: serial commit owner. |
| T6 | **GC/fake-stack and stack cleanup.** Retain only fake-stack-aware stack scanning, bounded fake-stack conversion, native stack-bottom/range setup, and directly necessary ASAN root diagnostics. Candidate files: `mem.c`, `main.c`, `eval.c`. | Reuse T4 prune worktree, one active writer, after T5 commit. | Blocked by T5. Serial-only; tightly coupled GC root and stack invariants. **Critical path.** | GC source audit plus repeated-GC, allocation-heavy, MemMgr, and ASAN native checks. Any unbounded conversion or uncertain live NODE root stops as an Andon. | GC/stack-only staged diff, native evidence or conflict/Andon handoff, and one semantic commit. | Independent GC reviewer and independent QA. Commit: serial commit owner. |
| T7 | **Native build-plumbing cleanup.** Retain only native ASAN detection, flags, target guards, and direct source-selection/build plumbing. Candidate files: `configure.ac`, `Makefile.am`, and direct native source dependencies. Remove Web/inspector/PWA/package/generated wiring. | Reuse T4 prune worktree, one active writer. | Blocked by T6. Serial-only because configure/Makefile state changes generated build files. | Fresh native configure/build for terminal and wx; effective compiler, CFLAGS, CXXFLAGS, LDFLAGS, macros, ASAN runtime, and target binary. | Build-plumbing-only staged diff, exact configuration log, and one semantic commit. | Independent build reviewer and independent QA. Commit: serial commit owner. |
| T8 | **ASAN-only documentation/debug cleanup.** Retain only text/breakpoints matching final native implementation. Candidate files: `address-sanitizer.txt`, `gdb.rc`. | Reuse T4 prune worktree, one active writer. | Blocked by T7. Serial-only to keep docs synchronized with final source. | Every retained instruction matches the final implementation; repository Markdown whitespace check passes. | Documentation/debug-only staged diff and semantic commit. | Independent reviewer inspects staged text and final source correspondence. Commit: serial commit owner. |
| T9 | **Integrate cleaned result.** Prefer a reviewed squash merge of the cleaned prune tip into a clean isolated original-`asan` worktree. Use exact-hunk application only if it proves the same final ASAN-only tree and cannot import unrelated hunks. | `/tmp/copilot/minimal-native-asan/T9/asan-integrate/` and isolated build directories. | Blocked by T4-T8 PASS. Serial-only integration. **Critical path.** | Exact final name/status set and full hunk diff; no conflict left unstaged; no Web/inspector/generated/package/PWA hunk. | Integrated ASAN commit/range and staged cumulative diff. | Integration owner: serial lead. Independent reviewer: cumulative scope and conflict check. Commit: serial commit owner, only after conflict-specific approvals. |
| T10 | **Native matrix and bubble-up handling.** Run wx objects, terminal objects, terminal no-objects, and supported native ASAN profiles in separate serial build directories. Any pruned-file failure is baseline-compared and restored only with ASAN/native-build evidence. | `/tmp/copilot/minimal-native-asan/T10/<target-profile>/`. Never reuse objects/configurations. | Blocked by T9. Critical final implementation validation. | Individual UnitTests, allocation/repeated-GC, MemMgr/root-lifetime cases, PTY/wx smoke where supported, effective macros/toolchain, individual Logo grading. | Timestamped matrix report with SHA, commands, flags, toolchain, exit status, individual results, unavailable coverage, and baseline differences. | Integration owner: serial lead. Independent reviewer: evidence review. Aggregate QA: exact final revision. Commit: none unless a scoped repair opens T5-T7 and then re-enters T10. |
| T11 | **Post-merge final audit.** Diff original `asan` against final `asan`; classify every retained hunk; remove every unrelated hunk; rescan positive Emscripten guards and `emscripten.h`, and verify no inspector/generated/PWA/package/browser/deployment path remains. | T9 integration worktree read-only after final cleanup. | Blocked by T10 PASS. **Integration/reduce task.** | Exact original-to-final diff and hunk audit; native matrix rerun if cleanup changed source/build recipes. | Final ASAN-only commit range, verification checklist, residual risks, and task-owned process cleanup. | Independent reviewer; aggregate QA; maintainer stage approval. Commit: any cleanup semantic commit only after review and revalidation. |

### Execution waves

- **T0 / ready now:** preflight.
- **Wave 1 / blocked by T0:** T1 baseline/red-gate evidence.
- **Wave 2 / blocked by T1:** T2 Test Plan, or T2 N/A plus advance to T4.
- **Wave 3 / blocked by T2:** T3 red test if applicable, otherwise skip T3 and
  proceed through the T4 pruning prerequisite.
- **Wave 4 / serial critical path:** T4 -> T5 -> T6 -> T7 -> T8 -> T9.
- **Wave 5 / blocked by T9:** T10 native matrix.
- **Wave 6 / blocked by T10:** T11 final audit and aggregate QA.

The critical serial path is
`T0 -> T1 -> T2/T2-N/A -> T3-if-needed -> T4 -> T5 -> T6 -> T7 -> T8 -> T9 -> T10 -> T11`.
T1 establishes a baseline; T2/T3 establish genuine TDD where a defect exists;
T4-T9 produce the reviewed ASAN-only tree; T10 is native validation; T11 is the
integration reduce/audit. T2/T3 are skipped only after T1 records a valid
N/A: no genuine native defect and no missing native-ASAN test coverage.

### TDD and stage gates

1. T1 may identify a red case but may not implement a test or source repair.
2. T2 produces the approved test specification; T3 implements the test only
   when T1 demonstrated a real native defect absent from existing coverage.
3. T3 must run the test on untouched original `asan` before any implementation
   source edit. Setup/syntax/harness/stale-build failures are not red evidence.
4. T5-T7 implementation substeps use a focused repair, immediate source/build
   review, and the narrowest relevant green test before broadening scope.
5. A behavior-preserving hunk with no demonstrated defect may use existing green
   baseline coverage plus patch-equivalence/source review; it must not invent a
   synthetic test merely to satisfy TDD.
6. Commit T3 red tests separately. Commit implementation only after narrow green
   evidence and independent staged-diff review.
7. Material scope, acceptance, ownership, or dependency-topology changes reopen
   Plan; Test Plan content changes reopen Test Plan. All stage advances require
   explicit human approval after independent QA.

## 1. Create the temporary pruning branch

1. Create `asan-wasm-prune` from the confirmed local `wasm` tip in an isolated
   worktree.
2. Stop rather than overwriting or deleting the branch if `asan-wasm-prune`
   already exists or is checked out elsewhere.
3. Generate three exact tracked-path sets:
   - paths present only on `wasm`;
   - paths present only on `asan`;
   - paths present on both branches.
4. Save the exact `wasm`-only inventory and group it by top-level path.
   Classification may include Web-only, build, test, documentation, generated,
   binary, native ASAN support, or unknown.
5. Delete only the tracked paths present on `wasm` and absent on `asan`.
   Do not delete shared paths, ASAN-only paths, ignored output, or untracked user
   files.
6. Commit the pruning as deletion-only. It must not include source edits,
   formatting, build output, or feature work.
7. Review the staged name/status diff and exact deleted count before committing.

## 2. Reconcile and reduce existing shared files

Deleting `wasm`-only files is not enough; every shared file must be reviewed
hunk by hunk.

### ASAN-only allowlist

A hunk may remain only if it directly implements or supports:

- ASAN feature detection for GCC or Clang;
- native `-fsanitize=address` compile and link configuration;
- poison or unpoison of free or reused NODE storage;
- fake-stack-aware GC stack scanning;
- native stack-bottom setup or stack-range correction;
- ASAN-sensitive evaluator or allocator diagnostics needed to investigate memory
  safety;
- ASAN-only documentation or debugging controls; or
- a direct native regression for a demonstrated ASAN defect.

`configure.ac` and `Makefile.am` may retain only the native ASAN option, source,
flag, target guard, and direct build plumbing needed for this changeset.

### Explicit exclusions

Revert or remove every hunk that supplies:

- Web-only C, JavaScript, HTML, CSS, SVG, UI, graphics, font, or demo behavior;
- Web Edition C blocks selected by `__EMSCRIPTEN__` guards. Remove the complete
  Web branch, including the guard lines themselves, and remove the matching
  `#endif` (and, for an `#if`/`#else` block, the `#else`). Recognize positive
  guard forms such as `#ifdef __EMSCRIPTEN__` and
  `#if defined(__EMSCRIPTEN__)`. Do not retain a Web block merely because it is
  adjacent to ASAN or JavaScript-inspector code. If a conditional has a native
  fallback branch, remove the Web branch and directives and retain only the
  native fallback body, otherwise the native build will carry stale guard syntax;
- every `emscripten.h` include, whether written with angle brackets or quotes,
  for example `#include <emscripten.h>` or `#include "emscripten.h"`. Remove
  the include line and remove any positive `__EMSCRIPTEN__` guarded code that
  becomes invalid or Web-only as a result. Do not import an emscripten include
  merely to support ASAN tooling or inspector debugging;
- Emscripten runtime, Asyncify, JSPI, runjs, Node, browser lifecycle,
  filesystem, or persistence behavior;
- PWA, Workbox, service-worker, manifest, browser acceptance, Lighthouse, or
  deployment behavior;
- package scripts or dependencies without direct native ASAN build necessity;
- CI, release, or upstream-integration infrastructure unrelated to ASAN;
- performance tuning, warning cleanup, formatting, refactors, feature additions,
  or defensive fixes unrelated to ASAN; or
- generated HTML, JavaScript, Wasm, PWA, Workbox, or sanitizer artifacts.

These Web-C cleanup rules apply to shared C files, not only to files dedicated
to the Web target. Review every source and header for positive
`__EMSCRIPTEN__` conditional branches and every `emscripten.h` include before
post-merge auditing is considered complete.

### Coupled ASAN and GC files

Review these files with their source context rather than isolated text:

- `logo.h`: retain ASAN compiler-feature detection only;
- `globals.h`: retain direct poison and unpoison macros only;
- `mem.c`: retain poisoning, node reuse, stack scanning, fake-stack handling,
  and stack-bottom handling only after GC-root review;
- `main.c`: retain native stack setup needed by ASAN and discard Web/main UI
  additions;
- `eval.c`: retain only a directly necessary poisoned-node or ASAN root
  diagnostic;
- `configure.ac` and `Makefile.am`: retain native ASAN detection, flags, target
  guards, and required source selection only;
- `address-sanitizer.txt` and `gdb.rc`: retain only material that matches the
  final native implementation.

Do not import an entire modern file merely because it contains an ASAN hunk.
Restore the file to its `asan` content and reapply only demonstrated ASAN hunks.

### GC and allocator invariants

For every retained ASAN or GC hunk, audit whether:

- every live NODE remains rooted across allocation, GC, errors, suspension,
  callbacks, and evaluator saves;
- allocation and free-node reuse do not expose poisoned or stale unions;
- mutation/write-barrier behavior remains correct;
- fake-stack conversion is bounded and cannot invent false roots;
- native stack bounds and evaluator/register roots do not regress.

If these invariants cannot be established from source and native evidence, stop
and raise an Andon rather than guessing.

### Patch-equivalence and cleanup commits

- Use patch equivalence, not commit subject, to determine whether an ASAN patch
  is already present on `asan`.
- Do not reapply a patch-equivalent hunk unless the source or behavior differs
  materially.
- Keep cleanup semantic blocks separate:
  1. deletion-only pruning;
  2. ASAN macro and NODE-poison cleanup;
  3. GC and fake-stack cleanup;
  4. native ASAN build-plumbing cleanup;
  5. ASAN-only documentation or direct native regression cleanup.
- Do not mix an unrelated revert, refactor, feature, or Web change into an ASAN
  cleanup commit.

## 3. Integrate the cleaned result

1. Work in a clean isolated `asan` worktree.
2. Prefer a squash merge of the cleaned temporary tip. This avoids importing
   unrelated `wasm` ancestry and commit history.
3. Use a normal merge or exact hunk application only if it produces the same
   final ASAN-only tree and cannot import unrelated hunks or generated files.
4. Resolve conflicts narrowly. Preserve the original `asan` implementation for
   unrelated native behavior. Leave Web-only conflict resolutions out of scope.
5. Every conflict or ambiguous ASAN hunk is an Andon:
   - stop all affected work;
   - show the exact file, both branch sides, surrounding source, and ASAN-only
     recommendation;
   - prefer local `wasm` for directly ASAN-related implementation;
   - do not stage or commit the resolution before manual approval;
   - resume only after conflict-specific approval.
6. Commit only after inspecting the staged path set and full staged hunk diff.

## 4. Native validation matrix

Use separate worktrees/build directories for each target and profile. Do not
reuse generated Makefiles or objects across native and Emscripten configurations
or across ASAN/non-ASAN profiles.

### wx native

- Clean-build the existing wx configuration with objects enabled.
- Assert effective target macros and compiler selection.
- Run the existing wx UnitTests suite.
- Run the existing wx smoke harness when available.
- Grade individual Logo results, rejecting missing, empty, timed-out, failed,
  or non-`Ok` reports.

### Unix terminal with objects

- Generate Autotools files in an isolated tree.
- Configure with no wasm, no wx, and objects enabled.
- Clean-build and verify native-terminal source selection.
- Run and grade the existing object-enabled UnitTests suite.
- Run existing PTY/terminal checks if already present and supported.

### Unix terminal without objects

- Configure native terminal mode with objects disabled.
- Clean-build and verify object-free source selection.
- Run and grade the existing object-free UnitTests suite.
- Record baseline differences from the object-enabled configuration.

### Native ASAN variants

- Enable ASAN only for wx and Unix-terminal configurations supported by the
  local compiler/toolchain.
- Use the repository native ASAN configure option if retained; otherwise use
  explicit sanitizer compile and link flags only if they match the native recipe
  and produce effective instrumentation.
- Record compiler, `CFLAGS`, `CXXFLAGS`, `LDFLAGS`, effective macros, ASAN runtime,
  target binary, and toolchain versions.
- Run existing allocation-heavy and repeated-GC regressions.
- Run existing memory-manager and root-lifetime cases.
- Add a native test only for a demonstrated ASAN defect that existing tests do
  not cover.

### Result reporting

- Record target, SHA, worktree/build directory, exact command/configuration,
  toolchain, timestamps, duration, exit status, and individual test results.
- Compare failures with the untouched/native baseline.
- Report unavailable wx/Xvfb, compiler, display, PTY, or ASAN runtime coverage;
  do not infer coverage from a successful aggregate command.
- Do not run Web, Node, TestCafe, Lighthouse, PWA, service-worker, or browser
  tests. They are outside this acceptance gate.

## 5. Bubble-up handling for pruned files

A native build failure does not automatically justify restoring pruned content.

1. Stop and report the exact native target, file or hunk, failure log, and whether
   the defect reproduces on the pre-change `asan` baseline.
2. Determine whether the exact dependency is necessary for native ASAN or native
   ASAN buildability. Web-only behavior is insufficient justification.
3. Restore only the exact file or ASAN-dependent hunk when evidence is sufficient.
   Do not restore neighboring files or the broader pruned set.
4. Rebuild and rerun the narrow failing native case before broadening scope.
5. Stop and seek approval if proposed restoration would expand scope beyond ASAN
   or native ASAN build support.

## 6. Post-merge and final audit

Before finalizing `asan`:

1. Diff the original `asan` tip against the final `asan` tip.
2. Verify the path name/status list contains no Web-only or unrelated file.
3. Inspect every retained hunk and assign it to one category:
   - ASAN feature detection;
   - NODE poison/unpoison;
   - GC fake-stack or stack root;
   - native ASAN build plumbing;
   - ASAN-only documentation or debugging; or
   - directly tied native regression.
4. Revert every hunk outside these categories.
5. Verify no generated Web artifact, package metadata, browser test, PWA asset,
   service worker, or deployment file is staged or committed.
6. Verify ASAN and GC source symbols match the intended native target macros.
7. Re-run the native matrix after final cleanup if cleanup can affect source or
   build recipes.

## Commit and branch policy

- Commit pruning, ASAN cleanup, and integration as separate semantic checkpoints.
- Stage only the files touched by the block and inspect the staged diff first.
- Commit locally after a successful semantic block, even if later validation is
  pending.
- Do not push, open a PR, force-push, rebase, or rewrite already-pushed history
  without exact remote/branch/commit approval.
- Retire `asan-wasm-prune` only after native validation or a documented Andon
  handoff.
- Keep no remote temporary branch.
- Use repository commit/accounting hooks rather than recreating retired ledger
  mechanisms.

## Verification checklist

1. Exact original `asan` and `wasm` tips, merge base, ancestry, and divergence
   counts are recorded.
2. The complete `wasm - asan` tracked-path inventory is reviewed and only that
   set is deleted on the temporary branch.
3. The temporary pruning commit is deletion-only.
4. Every shared-file hunk is assigned to ASAN scope or explicit exclusion.
5. The final `asan` diff contains no unrelated path or hunk.
6. wx build/unit/smoke evidence includes effective target selection and individual
   results.
7. Unix-terminal object-enabled and object-disabled evidence is recorded where
   supported.
8. Native ASAN flags and ASAN/GC behavior are verified in relevant native targets.
9. Allocation, repeated-GC, memory-manager, and relevant native regressions pass
   or have documented baseline failures.
10. No Web, Node, browser, PWA, service-worker, deployment, package, or generated
    artifact remains.

## Scope decisions

- **Changeset boundary:** ASAN implementation, native ASAN build support,
  ASAN-only documentation/debugging, and directly tied native regressions.
- **Test boundary:** wx and Unix terminal only.
- **Pruning boundary:** delete tracked paths present on `wasm` and absent on
  `asan`; defer restoration until native evidence.
- **Cleanup boundary:** hunk-level, source-aware cleanup is required because
  deleting `wasm`-only files alone does not remove unrelated shared-file changes.
- **Integration boundary:** prefer a squash merge of the cleaned temporary tip
  to preserve the smallest final changeset and avoid unrelated `wasm` history.
- **Conflict boundary:** local `wasm` is authoritative for directly ASAN-related
  conflicts. Every merge conflict or ambiguous hunk is an Andon requiring
  manual, conflict-specific approval.
- **Failure policy:** restore only a proven native-ASAN dependency.
- **History policy:** no push or PR until exact remote/branch/commit approval.

<!-- Co-authored by GitHub Copilot. Scope: minimal native ASAN merge plan. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. Energy (kWh) and CO2: unavailable; no measured data or defensible estimation inputs available. -->
