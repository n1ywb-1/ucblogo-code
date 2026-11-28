# Test Plan: Human-Readable Usage Accounting

## Authority and scope

- Superseding direction: future Git commit messages must not contain machine-readable Copilot accounting JSON.
- Existing historical accounting blocks remain unchanged and are read-only compatibility evidence.
- This plan tests future hook behavior, historical compatibility reporting, privacy, temporary-state cleanup, and formatting.
- It does not authorize rewriting Git history, ledger mutation, pushes, or ledger deletion.

## Acceptance criteria

1. Normal, amend, merge, and cherry-pick-shaped commits leave original messages unchanged.
2. Future commits contain no `COPILOT-ACCOUNTING-BEGIN v1` or `COPILOT-ACCOUNTING-END` markers.
3. Pre-commit removes stale private `candidate.json` and `snapshot.json` files without blocking valid commits.
4. Historical JSON blocks are read-only compatibility evidence; missing or malformed blocks remain unavailable.
5. Reporting labels account-level totals as temporal attribution rather than causal proof.
6. Unavailable values are never converted to zero or inferred from elapsed time.
7. Privacy-negative input never enters commit messages or diagnostics.
8. `git diff --check` and focused tests pass against the exact revision.

## Test cases

| ID | Scenario | Expected result |
|---|---|---|
| C1 | Normal commit | Original subject/body remain unchanged; no accounting markers are added. |
| C2 | Amend commit | Existing subject/body remain unchanged; no duplicate or new marker is added. |
| C3 | Merge commit | Git merge message remains readable and unchanged; no accounting suffix is added. |
| C4 | Stale candidate/snapshot | Pre-commit removes private files and the commit succeeds. |
| C5 | Hostile subject text | Dollar signs, backticks, `$(...)`, Unicode, and marker-like text remain literal. |
| H1 | Valid historical JSON block | Read-only reporting can inspect it without modifying history. |
| H2 | Missing or malformed historical block | Report marks the commit unavailable and does not invent totals. |
| R1 | Measured/user-supplied/unavailable snapshots | Reports preserve provenance and do not combine unavailable values as zero. |
| R2 | CO2e | Estimate uses available net dollars and `0.20 kg/USD`; unavailable remains unavailable. |
| P1 | Privacy-negative payload | Prompt, response, token, credential, and payment fields do not enter output. |

## Required commands

```sh
node --test .github/hooks/copilot-accounting.test.js
node scripts/report-agent-usage-v2.js --repo .
node scripts/format-whitespace.js --check --changed
git diff --check
```

## Evidence and exit rules

- Record the exact worktree revision and staged diff.
- Run hook tests in temporary repositories.
- Do not rewrite or amend historical commits.
- Any future accounting marker or original-message mutation is blocking.

<!-- Co-authored by GitHub Copilot. Scope: human-readable accounting format deviation. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. -->
