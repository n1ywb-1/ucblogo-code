# Plan: Human-Readable Git Usage Accounting

## Authority and deviation

This plan supersedes machine-readable JSON in Git commit messages for future work. Historical JSON blocks remain compatibility evidence only. Do not rewrite existing commit history or append JSON blocks to future commits.

## Scope

- Preserve existing historical `COPILOT-ACCOUNTING-BEGIN v1` / `COPILOT-ACCOUNTING-END` blocks unchanged.
- Remove active pre-commit/commit-msg mutation that creates or validates accounting JSON.
- Do not create a replacement accounting ledger file.
- Preserve measured, user-supplied, partial, and unavailable provenance separately.
- Never infer unavailable values as zero or from elapsed time.
- Keep prompts, responses, tokens, credentials, payment details, and unnecessary personal data out of accounting records.

## Human-readable format

Future commit messages do not require a machine-readable accounting suffix:

- `Copilot usage: gross UNAVAILABLE; discount UNAVAILABLE; net UNAVAILABLE.`
- `Estimated CO2e: UNAVAILABLE (method unavailable; not measured).`
- `Additional budget: $0.70 remaining.`

Durable task/QA records should hold the exact staged paths or revision and resulting commit hash instead.

## Steps

1. Retain read-only parsing of existing historical JSON blocks only for compatibility reporting.
2. Mark malformed or missing historical blocks unavailable.
3. Replace the pre-commit hook with private temporary-state cleanup only.
4. Replace the commit-msg hook with a no-op that leaves commit messages unchanged.
5. Remove candidate JSON generation and commit-message mutation from future workflows.
6. Preserve normal amend, merge, cherry-pick, rebase, and commit behavior.
7. Report account-level totals as temporal attribution, not causal proof.
8. Support PR ranges and issue subsets from commit ranges and available billing snapshots.
9. Apply `0.20 kg/USD` CO2e estimation only to available net monetary usage.
10. Update the accounting skill, test plan, QA checks, and active hook tests.

## Verification

- Future normal/amend/merge commits contain no `COPILOT-ACCOUNTING-*` markers.
- Stale private `.git/copilot-accounting/candidate.json` and `snapshot.json` state is removed without blocking commits.
- Existing committed JSON remains byte-preserved in Git history.
- Reporting does not invent unavailable values or fail on malformed historical metadata.
- `git diff --check` and focused hook/reporting tests pass for the exact revision.

## Decisions

- No machine-readable accounting JSON in future commit messages.
- Existing committed JSON is read-only compatibility evidence.
- No replacement accounting ledger file.
- No ledger append, lock, rewrite, rebase, force-push, or historical commit rewrite.
- Human-readable summaries and task/QA evidence remain the durable accounting surface.

<!-- Co-authored by GitHub Copilot. Scope: human-readable accounting format deviation. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. -->
