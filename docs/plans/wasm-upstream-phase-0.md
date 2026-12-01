# Plan: Audit the Frozen WASM Snapshot for Upstream Backports

> **Status:** Approved audit procedure. It does not authorize branch rewrites, pushes, pull requests, implementation, builds beyond the explicitly authorized baseline campaign, deployment, or Phase 1 work.
>
> **Priority revision:** 2026-12-01. The `wasm` branch is frozen. This plan inventories its immutable snapshot; it does not track or reconcile ongoing commits.

## Objective

Establish a reproducible, maintainer-auditable baseline for incrementally backporting the frozen `wasm` snapshot into `jrincayc/ucblogo-code:master`.

Phase 0 is complete when master and snapshot refs, the complete hunk inventory, dependency graph, baseline evidence, convergence ledger, and approval gates are documented.

## Scope and non-goals

Phase 0 may create planning reports, structured inventories, temporary worktrees, and explicitly authorized baseline evidence.

Phase 0 must not:

- modify master, `wasm`, tests, build recipes, workflows, or Web artifacts;
- create commits, branches, pull requests, pushes, rebases, merges, or cherry-picks;
- start implementation backports;
- repair baseline failures;
- imply coverage outside wx, Unix terminal, and explicitly approved audit targets;
- create or maintain an ongoing `wasm` commit interval.

The integration target is `jrincayc/ucblogo-code:master`. Master is the healthy native baseline, not a branch being restored.

## Deliverables

1. Immutable master and frozen snapshot SHAs.
2. Exact PR #283 and PR #268 state/SHA evidence.
3. Complete path/hunk inventory by capability category.
4. Dependency graph for compile/link, ABI, tests, CI/CD, packaging, and docs.
5. Fresh master/snapshot baseline evidence.
6. Convergence ledger: already on master, Phase 1 test/infra, Phase 2 legacy bug fix, Phase 3 general legacy improvement, later Phase 4–8 shared/Web/tooling/deployment/docs work, deferred, or excluded.
7. Maintainer-readable tracker and approval gates.

## Audit work sequence

### 1. Lock the audit frame

- Verify upstream and local remotes.
- Record master SHA, frozen `wasm` snapshot SHA, merge base, and PR #283/PR #268 state.
- Record toolchain and host information needed to reproduce evidence.
- Preserve immutable snapshot anchors. No later commit refresh creates an ongoing-delta interval.

### 2. Inventory every hunk

Classify each meaningful hunk:

- already present on master;
- shared C/build implementation;
- native general UBCLogo improvement;
- Web runtime;
- browser UI;
- bridge/primitives;
- graphics;
- persistence;
- tests;
- CI/CD/toolchain;
- packaging/deployment;
- documentation/help/examples;
- generated output;
- deletion/move;
- obsolete or accidental work.

For each hunk, record file/range, intent, dependency, target, inseparability, candidate phase/PR, approval need, and confidence.

### 3. Build the dependency graph

Trace compile/link, C/JS/ABI boundaries, target guards, tests, CI/CD, persistence, packaging, docs, and generated artifacts.

Do not label a mechanically small hunk as independently backportable if it is technically inseparable from another change or requires unpublished prerequisites.

### 4. Capture baseline evidence

Build/test master and the frozen snapshot in separate worktrees when authorized:

- wx objects/default as supported;
- Unix terminal objects/default as supported;
- browser/Node frozen snapshot targets;
- exact result reports and toolchain provenance.

A passing aggregate command is insufficient. Missing reports, zero results, unexplained skips, stale executables, and stale browser artifacts block confidence.

### 5. Create the convergence ledger

Account for every frozen-snapshot capability once:

- already on master;
  - Phase 1 test/CI/CD/toolchain;
  - Phase 2 legacy bug fix;
  - Phase 3 general legacy improvement;
  - later Phase 4–8 shared/Web/tooling/deployment/docs work;
  - deferred; or
  - intentionally excluded.

The ledger is static because `wasm` is frozen. Refresh PR/master state explicitly at checkpoints, but do not invent ongoing snapshot commits.

### 6. Publish approval gates

Request separate approval for material new paths or policy decisions, especially PTY, wx smoke baselines, CI matrix expansion, build/toolchain changes, repository moves, and generated-artifact policy.

Phase 0 may propose Phase 1 boundaries but must not create branches or claim they are approved.

## Completion criteria

Phase 0 is complete when master/snapshot refs are reproducible, every hunk and capability is accounted for, dependencies and tests are traced, fresh evidence is valid, PR states are recorded, and approval gaps are visible.

<!-- Co-authored by GitHub Copilot. Scope: frozen-WASM Phase 0 audit plan. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. Elapsed wall-clock time and emissions: unavailable. -->
