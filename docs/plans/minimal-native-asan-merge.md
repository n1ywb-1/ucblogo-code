# Plan: Minimal Native ASAN Merge for Upstream Integration

> **Status:** Planning artifact. It does not authorize branch creation, edits,
> commits, merges, pushes, pull requests, builds, or releases. Implementation
> begins only after the maintainer approves the selected scope.

## Objective

Create the smallest upstream changeset that contains only the intentional ASAN
work now present on the local `wasm` branch. The merged result may include
native ASAN implementation, native ASAN build plumbing, ASAN-only documentation
or debugging support, and directly related native regressions.

It must not include Web Edition, PWA, Node, browser, service-worker, deployment,
graphics, UI, JavaScript, package, or unrelated native-maintenance changes.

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
- Local `wasm` tip: `46ea39f23ca083f9506fe6cb3bb513c948353d3a`.
- `origin/asan` matches the recorded local ASAN tip.
- `origin/wasm` is older at `c035fa0d64046bba63b92e545c3653cf33abb99b`.
- Do not fetch or use remote `wasm` without a separate ref-refresh approval.
- Confirm the merge base and left/right divergence counts before editing.
- Preserve both original branch tips as immutable audit anchors.
- “New file” means a tracked path present on the tip of `wasm` and absent on
  the tip of `asan`, not an ignored or untracked build artifact.
- “ASAN-related” means directly implementing or supporting memory-safety
  detection on native targets, not merely coexisting in a file touched for ASAN.

## Preflight gates

1. Verify worktree cleanliness, current branch, exact refs, and existing local
   changes. Do not continue if branch state could be confused with uncommitted
   user work.
2. Record the merge base, branch ancestry, left/right commit counts, and exact
   local SHAs.
3. Stop if any tip differs from the recorded SHA, the merge base is ambiguous,
   an existing temporary branch name collides, or a conflict/GC invariant is
   uncertain.
4. Create task-owned worktrees and native build directories under
   `/tmp/copilot` rather than changing the active `wasm` worktree.
5. Do not reuse the active `wasm` configured Makefile, object files, executable,
   browser cache, or generated Web artifacts.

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
- Emscripten runtime, Asyncify, JSPI, runjs, Node, browser lifecycle,
  filesystem, or persistence behavior;
- PWA, Workbox, service-worker, manifest, browser acceptance, Lighthouse, or
  deployment behavior;
- package scripts or dependencies without direct native ASAN build necessity;
- CI, release, or upstream-integration infrastructure unrelated to ASAN;
- performance tuning, warning cleanup, formatting, refactors, feature additions,
  or defensive fixes unrelated to ASAN; or
- generated HTML, JavaScript, Wasm, PWA, Workbox, or sanitizer artifacts.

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
