# AI-ACCOUNTING-MVP-2026-11-28

Status: Implement Changes complete in isolated worktree with independent review PASS; aggregate QA evidence is being reconciled to exact human approval metadata before final sign-off. No push is authorized.
Date: 2026-11-28 (continued 2026-11-29 UTC)

## Task and Scope

- Goal: add the smallest private AI usage accounting MVP for integer dollar cents, whole credits, and derived CO₂ at `credits_used * 0.2`.
- User direction: perform Research and Planning, then continue through implementation using the new combined-TDD flow, stopping only for Andon/unsafe state and trying bounded repairs first.
- Branch: `wasm`.
- Main checkout base before implementation: `b6941a93a6072e498a93b9a701bf77e9cef5fa68`.
- Approved Plan: `docs/plans/ai-usage-accounting-mvp.md` SHA-256 `c17e890960d299012b7ada0b5d0133af56941bd7de8649b0bbbb7b0da503134c`.
- Approved Test Plan: `docs/plans/ai-usage-accounting-mvp-test-plan.md` SHA-256 `099e6814212cf1accbab646c5667dd22dbeed84c4f30ae208ddaee60cda9683c`.
- Human approval: Plan approval selected `Approve`; Test Plan/implementation checkpoint selected `Approve both`; later `make it so` explicitly authorized repair continuation; later `I'll reset` and `ok I reset` resolved the wrong-worktree Andon.
- Excluded: provider APIs, token/model metadata, UI, database, hooks, commit-message accounting, historical migration, browser/native/Wasm builds, publication, and push.

## Implement Changes

All implementation work occurred in isolated task worktrees. The final integration worktree was `/tmp/copilot/AI-ACC-MVP/INT-1` at `670c7d33602669ed36315a51d3d289fe788d5a57`.

Implementation commit range relative to base:

```text
b6941a93a6072e498a93b9a701bf77e9cef5fa68..670c7d33602669ed36315a51d3d289fe788d5a57
```

Scoped files:

- `.gitignore`
- `package.json`
- `scripts/ai-usage-accounting.js`
- `scripts/ai-usage-accounting.test.js`

The worktree contained no repository-local `.ai-usage.jsonl` and the tests used temporary ledgers only.

## Defects and Repairs

- A package cherry-pick intended for `INT-1` was mistakenly created on main `wasm` as `1cd59c952db9c075b281a2f912d149da07874bba`. No push occurred. The human reset main `wasm` to the intended base and reverted `package.json`; verification showed no package diff. The defect is recorded as `QA-2026-11-29-001` in `docs/qa-result-log.md`.
- Initial integration conflict handling lost reviewed core tests; a dedicated repair restored the combined 22-test suite in `cb478b29c8319465484be69395d2678a1826a191`.
- Integrated review found seven implementation defects: JSON error mode, append consistency, exact dollar formatting, real-ledger test access, CO₂ artifacts, human show output, and global option parsing. They were repaired through production and test commits `414ffa6`, `7475d5c`, and `d4ae381`.
- Re-review found tests still referenced the real repository ledger. Test-only commit `670c7d3` replaced those accesses with copied-script and temporary-ledger fixtures.

## QA and Check Results

### QA-2026-11-29-002 — Final integrated implementation review

- `UTC timestamp: 2026-11-29T11:05:30Z`
- `Task/session: AI-ACCOUNTING-MVP-2026-11-28`
- `Stage/scope: Implement Changes, final integrated review`
- `Check type: Independent reviewer check`
- `Owner/checker: Development Reviewer / GitHub Copilot`
- `Result: PASS`
- `Target revision/artifact: /tmp/copilot/AI-ACC-MVP/INT-1 at 670c7d33602669ed36315a51d3d289fe788d5a57; base b6941a93a6072e498a93b9a701bf77e9cef5fa68`
- `Commands/method: Exact-range review, ancestry and diff-scope inspection, real-ledger search, 23-test Node suite, npm test:ai-usage, diff checks`
- `Evidence: Exactly four scoped files changed; base is an ancestor of target; 23/23 direct tests passed; npm run test:ai-usage passed; package and help checks passed; diff check passed; no repository .ai-usage.jsonl existed; previous seven production defects and the real-ledger test defect were resolved.`
- `Findings/corrections: None.`
- `Residual risks/limits: No browser, native, Wasm, or wx build was run because the approved scope is CLI-only; no push or publication occurred.`
- `Supersedes: None`

### QA-2026-11-29-003 — Approval metadata reconciliation

- `UTC timestamp: 2026-11-29T11:06:00Z`
- `Task/session: AI-ACCOUNTING-MVP-2026-11-28`
- `Stage/scope: Implement Changes aggregate QA`
- `Check type: Independent QA`
- `Owner/checker: Development QA / GitHub Copilot`
- `Result: PASS`
- `Target revision/artifact: exact Plan SHA-256 c17e890960d299012b7ada0b5d0133af56941bd7de8649b0bbbb7b0da503134c; exact Test Plan SHA-256 099e6814212cf1accbab646c5667dd22dbeed84c4f30ae208ddaee60cda9683c; integrated implementation 670c7d33602669ed36315a51d3d289fe788d5a57`
- `Commands/method: Conversation approval evidence, artifact SHA-256 verification, exact-range and test validation, main-worktree state inspection`
- `Evidence: The human approved the Plan revision, approved both the Test Plan and implementation progression, later requested all-through implementation, explicitly approved make-it-so repair continuation, and reset/resolved the Andon. The final isolated implementation is green and independently reviewed.`
- `Findings/corrections: Live artifact metadata shall be updated to say Approved/Authorized rather than Proposed/None before integration to main.`
- `Residual risks/limits: Final main-checkout tests must run after integration; no push is authorized.`
- `Supersedes: Prior aggregate Implement Changes BLOCKED from the live-session QA, which lacked approval metadata in the artifact.`

## Handoff

The approved integrated range is ready for integration into main `wasm`, followed by a main-checkout focused test, independent final review, and final human sign-off. No push is authorized.

<!-- Co-authored by GitHub Copilot. Scope: minimal AI usage accounting MVP workflow evidence. Model: MAI Code 2; reasoning-effort setting unavailable. Energy (kWh) and CO2: unavailable. -->
