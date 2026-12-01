# Plan: Viable Automatic AI Usage Accounting MVP

**Status:** Planning-stage handoff; implementation not authorized.
**Date:** 2026-12-01
**Task:** `AI-ACC-VIABLE-2026-12-01`
**Target branch:** `wasm`
**Base revision:** `bfcbb463f1197d91007ffda8453f0aa45a1c724c`
**Supersedes scope:** The completion scope of `docs/plans/ai-usage-accounting-mvp.md`; historical artifacts remain unchanged.
**Evidence:** This plan incorporates the original GitHub usage discovery, the append-only ledger, the later SAP-style commit implementation, and the review findings that rejected the CRUD-only MVP.

## Objective

Add a usable accounting MVP that automatically records GitHub Copilot usage and can answer actual recent-cost questions after normal work.

The minimum user loop is:

1. The system refreshes usage data or accepts an explicit user-provided snapshot.
2. The snapshot is validated and appended to a private locked ledger.
3. The model and credit usage are available for reporting.
4. The Ask agent calculates current actual dollars from model credit usage and plan pricing rules.
5. The answer distinguishes actual measured usage, explicit user-provided usage, stale data, and unavailable data.

This is intentionally smaller than the SAP-style implementation, but larger than the CRUD-only MVP:

- No commit-message JSON.
- No provider-wide or historical migration scope.
- No UI or dashboard.
- No database or concurrent-writer merge service.
- No inference of missing prices, credits, budgets, or billing results.
- One active GitHub usage source plus a narrow manual snapshot fallback.

## Why the Previous Scope Was Not Viable

The implementation at `scripts/ai-usage-accounting.js` was internally complete but not an accounting product:

- Its ledger began empty unless a user manually ran `add`.
- It did not capture GitHub usage or Copilot model credit usage.
- It did not have a live recent-cost loop.
- Its test plan treated temporary ledgers as the completion surface and forbade real-ledger reads or mutations.
- Its storage path had no cross-process ledger lock.

A passing CRUD suite therefore did not prove that the system could answer "how much did this cost?".

## Historical Evidence

- `44dfbd2ae40ccc1ade604259c5c9d82f0b98f648` introduced append-only usage snapshots at session start/end, pre-commit, Andon, and significant-event checkpoints.
- The original ledger recorded a personal GitHub usage source shape:
  `GET /users/n1ywb-1/settings/billing/usage?year=YYYY&month=MM`.
- `7210665c5751c674647da4cc41f36f5fc9e4cdf7` added read-only usage reporting and snapshot progression, but reporting depended on snapshots rather than live collection.
- `b789a2fa09010376c992b58c33a511bb600720d0` added a collector, temporary candidate state, `flock`-style ledger protection, strict normalization, and reporting components.
- The commit-native SAP format in `b789a2f` was rejected because machine-readable accounting JSON in commit messages was intrusive and unacceptable.
- `6611107` and `15fc46f` retired machine-readable commit accounting and removed v1 accounting infrastructure.

The middle-sized MVP preserves useful parts of this history: snapshot collection, strict validation, locked appends, and reporting. It excludes commit metadata, SAP-style commit blobs, migration, and broad provider ingestion.

## Confirmed Pricing Rules

Full retail is Pay-as-you-go at **$0.01 per credit**, billed monthly in arrears with no upfront commitment.

The included monthly allowance is **20,000 credits on the first of each month**.

Effective through the confirmed sale period:

| Usage state | Model category | Effective dollar value per credit |
|---|---|---:|
| Included pool | Standard/other model | $0.005 |
| Included pool | MAI Code 2 / MAI Code 2 Flash | $0.0025 |
| After included pool | Standard/other model | $0.010 |
| After included pool | MAI Code 2 / MAI Code 2 Flash | $0.005 |

The MAI sale is confirmed as effective through **May 2027**. That sale date must be recorded as a pricing-rule effective interval, not an inferred permanent discount.

Cost is a reporting calculation. The ledger shall store model, credit count, usage timestamp/window, billing/source provenance, included-pool balance or equivalent, and pricing-rule effective interval. It shall not store a calculated dollar value as the sole accounting fact.

For exact reporting, use integer credits and exact decimal arithmetic, or an equivalent decimal implementation. Do not calculate cost with binary floating-point arithmetic or round partial credit costs early.

The pool boundary is monthly and chronological. A snapshot source shall provide ordered model usage or a sufficiently granular cumulative model breakdown with timestamps. Mixed model usage is not acceptable if the source cannot establish which credits occurred before the 20,000-credit boundary.

## Source Contract

### Live source

Research shall prove one live source before implementation proceeds. Candidate evidence is limited to:

- A personal or organization billing usage endpoint with read-only authentication.
- A browser-authenticated usage page that exports usable model/credit totals.
- An already approved GitHub/Copilot usage API or export.

The historical route `GET /users/n1ywb-1/settings/billing/usage?year=YYYY&month=MM` is historical evidence, not a live contract. Current CLI and browser probes have returned 404 or route-not-found states.

An implementation shall not attempt to broaden OAuth permissions automatically. It shall report the missing scope or route explicitly.

A live source record must include:

- source identifier and URL/API name;
- account identifier;
- UTC `as_of` time;
- reporting month/time window;
- model;
- credit count;
- gross or net usage if the source provides it;
- availability status;
- source-specific unavailable reasons.

### Manual fallback

The user may paste an explicit usage/budget snapshot from the billing page.

A manual snapshot shall contain only:

- UTC capture time;
- reporting month/window;
- model and credit totals;
- included-credits used and remaining when available;
- additional-budget spent/limit/remaining when available;
- gross/net dollars when available;
- source label `manual-user-supplied`.

The importer shall reject missing or ambiguous values, duplicate snapshot identities, malformed numbers, unknown models, negative quantities, and mixed currency representations. It shall never infer a budget, remaining balance, or cost as zero.

### Unavailable state

Unavailable is distinct from zero. A missing source or stale data shall produce one of:

- `source unavailable`;
- `source stale`;
- `authentication scope missing`;
- `route changed`;
- `data incomplete`.

The Ask answer shall say that the amount is unavailable rather than inventing $0.00.

## Ledger Contract

Reuse the existing strict JSON-Lines ledger and package scripts unless a reviewed plan shows that replacement is necessary.

Ledger records shall distinguish:

- usage snapshots;
- manual budget snapshots;
- checkpoint or sync metadata;
- optional correction or deletion records.

Every record shall include:

- schema version;
- stable ID;
- UTC timestamp;
- checkpoint type;
- source type and provenance;
- account/login where appropriate;
- reporting window;
- model and credit usage;
- included-pool state;
- additional-budget state;
- availability/stale status;
- exact source snapshot time.

Calculated dollars and CO₂ are derived reporting values unless a later explicit audit-cache packet authorizes storing them.

All snapshot appends and rewrites shall use:

- cross-process locking;
- atomic sibling temporary-file replacement;
- strict read-before-write validation;
- duplicate snapshot/deduplication keys;
- byte verification after write;
- private file permissions where supported;
- stale-lock cleanup;
- no interleaved writers;
- no sibling temporary files after success or failure.

No commit message, Git note, or Git history record shall contain accounting JSON.

## User-Facing Reporting

The Ask agent shall remain read-only.

The reporting commands shall answer:

- all recorded usage;
- an explicit recent UTC range;
- the latest snapshot;
- actual net dollars when source and model credit data are sufficient;
- included-credit usage and remaining credits;
- additional budget usage and remaining balance;
- source time and stale/unavailable status.

The default is an explicit rolling UTC range, preferably 30 days. The answer shall expose the exact `since`/`until` values.

Attribution shall remain temporal account-level attribution. A cost increase between snapshots shall not be attributed to a commit, branch, task, or agent unless the source itself proves that relationship.

## Automatic Collection and Budget Updates

Add a `sync` or `refresh` command that:

1. obtains or imports usage;
2. validates the source snapshot;
3. deduplicates an unchanged snapshot;
4. acquires the ledger lock;
5. verifies existing ledger state;
6. appends or updates the snapshot atomically;
7. reports source, stale status, and exact window.

Collection checkpoints shall cover:

- task/session start;
- task/session end;
- significant work or large-agent event;
- Andon;
- local commit, only if a narrow pre-commit checkpoint is reviewed and approved.

A checkpoint shall never rewrite commit messages or block unrelated work solely because accounting is unavailable.

Included-credit renewal and additional-overage updates may come only from an authoritative live snapshot or an explicit user-provided value. They shall be timestamped and effective-date scoped.

## Serial TDD Packets

The implementation owner shall run serial, explicitly approved packets.

### Packet A — Source adapter

Ownership:

- one source collector/normalizer;
- live-source probe;
- manual snapshot parser;
- source fixture set.

Red/green checks:

- measured and manual snapshots normalize identically;
- stale/404/authentication failures remain unavailable;
- malformed or ambiguous snapshots fail safely;
- no payment or credential field is accepted or stored.

### Packet B — Ledger and locking

Ownership:

- strict ledger model;
- OS lock;
- atomic append/rewrite;
- stale lock cleanup;
- deduplication.

Red/green checks:

- two concurrent workers cannot interleave records;
- equivalent snapshots produce one ledger entry;
- failures leave no temp siblings and preserve valid ledger bytes;
- missing ledger behavior remains explicit.

### Packet C — Budget and cost reporting

Ownership:

- 20,000-credit monthly pool;
- model discount selection;
- exact decimal cost calculation;
- source stale/unavailable handling;
- UTC period/delta reporting.

Red/green checks:

- standard usage under pool uses $0.005/credit;
- MAI usage under pool uses $0.0025/credit;
- overage standard usage uses $0.01/credit;
- overage MAI usage uses $0.005/credit;
- mixed-model monthly boundaries produce the exact pool allocation or an explicit unavailable result;
- May 2027 MAI sale expiry is handled correctly.

### Packet D — Refresh and checkpoint integration

Ownership:

- `sync` command;
- checkpoint trigger hooks or instructions;
- no-commit-message mutation;
- stale and unavailable behavior.

Red/green checks:

- normal work creates snapshots or explicit unavailable checkpoints;
- duplicate refreshes do not duplicate usage;
- commit checkpoints never alter commit text;
- unavailable source does not block unrelated work.

### Packet E — Ask reporting and live acceptance

Ownership:

- read-only Ask skill behavior;
- human/JSON summaries;
- real-work acceptance harness;
- source provenance and stale status.

Red/green checks:

- Ask reports nonzero actual dollars or a specific unavailable diagnostic;
- recent and exact UTC ranges agree;
- real normal work is followed by an answer about that work period;
- no real/private ledger is mutated outside explicitly authorized acceptance work.

## Acceptance Criteria

The MVP is complete only if:

1. A live or authenticated usage source is proven, or the approved manual snapshot fallback is implemented and demonstrated.
2. Normal work over at least one real day produces actual usage snapshots or explicit unavailable evidence.
3. The Ask agent can answer a recent-cost question with actual dollars, exact range, source time, model usage, and pool status.
4. The 20,000-credit pool and model discount rules calculate exact dollars.
5. The MAI discount rules expire or roll forward only by a versioned effective-date rule.
6. Missing or stale source data is reported as unavailable, never as $0.00.
7. Concurrent refresh and commit-checkpoint writes produce no interleaved, duplicate, or corrupted ledger data.
8. Existing accounting CLI tests remain green where behavior is preserved.
9. New source, lock, budget, cost, and reporting tests pass.
10. No commit message, Git note, SAP-style JSON, or historical ledger migration is introduced.
11. The user can resume normal work for a day or two and ask for recent spending without repeating setup or data-entry work beyond an explicit source/fallback limitation.

## Scope Exclusions

- Full historical migration from the old append-only ledger or commit-native accounting system.
- Commit-message accounting JSON or Git trailers.
- Broad provider/product/billing ingestion outside the approved Copilot usage source.
- Inferred model credit rates, discounts, or missing billing totals.
- UI dashboard or browser application.
- Database or networked storage.
- Concurrent-writer merge UI.
- Causal attribution of usage to commits, branches, or agents.
- Push or publication.

## Open Questions Before Implementation

1. Is the historical GitHub usage route still available through browser authentication or a separate API route?
2. Which live source provides model plus credit granularity with enough timestamp detail to cross the 20,000-credit boundary exactly?
3. Does GitHub expose the exact current plan state, or must the included-pool state be initialized and maintained from explicit values?
4. How are credits reset, prorated, or counted during a billing-month transition?
5. Is MAI Code 2 Flash governed by the same sale rate and effective date as MAI Code 2?
6. Should the 48-hour acceptance use a live private ledger snapshot or a separate isolated harness with a recorded source fixture?

Implementation shall not invent answers to these questions. A proven source or an explicitly labeled manual fallback must resolve the data-model questions before cost reporting can claim actual dollars.

## Rollback and Residual Risks

- Do not delete runtime usage ledgers or historical accounting evidence without explicit authorization.
- Restore only task-owned implementation files and package/documentation edits if a packet proves unsuitable.
- Preserve commit history and do not rewrite the SAP-era implementation.
- Real billing APIs and browser pages can change; source stale/authentication diagnostics are acceptable MVP outcomes, but silent estimates are not.
- The 48-hour real-work acceptance cannot prove future route stability; it only proves the current user loop and source contract.

## Planning and Approval Gates

This Plan must be reviewed and approved before Test Planning.

It requires:

- independent Plan QA;
- resolution or explicit pause of live-source open questions;
- exact revised artifact SHA-256;
- explicit human approval;
- then a separate Test Plan and Test Plan QA;
- then serial TDD implementation approval.

<!-- Co-authored by GitHub Copilot. Scope: viable automatic AI usage accounting MVP planning. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. Energy (kWh) and CO2: unavailable. -->
