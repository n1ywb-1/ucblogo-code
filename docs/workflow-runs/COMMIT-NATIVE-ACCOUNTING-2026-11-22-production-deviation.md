# Commit-Native Accounting — Production-Review Deviation

- Task: `COMMIT-NATIVE-ACCOUNTING-2026-11-22`
- UTC timestamp: `2026-11-22T03:55:00Z`
- Branch: `wasm`
- Base plan revision: `0b763a9241a0d8a2a48dd8952ca9896df008ca03`
- Deviation: implementation is committed locally before intermediate Code Review and QA completion.
- Rationale: the human explicitly authorized production review and testing and directed a commit at this checkpoint.
- Scope: commit-native accounting implementation, focused tests, formatter protections, reporting migration, plan/test-plan artifacts, and legacy ledger retirement.
- Required next gates: human production review and testing, then independent Code Review and QA before push or production deployment.
- Push: not authorized.
- Ledger accounting: the legacy ledger is deleted and the appender is retired, so no legacy pre-commit ledger snapshot is possible or appropriate.

## 2026-11-28 machine-readable commit-format deviation

- UTC timestamp: `2026-11-28T04:42:07Z`
- Human direction: stop the machine-readable accounting JSON format for Git commit messages.
- Deviation: future managed pre-commit/commit-msg hooks shall not generate, validate, or append accounting JSON. Existing historical accounting blocks remain in Git history unchanged; they are read-only compatibility evidence.
- Scope: revise the accounting plan, test plan, reporting skill, hook tests, managed hooks, QA log, and temporary private accounting candidate state. Preserve current staged and unstaged application/workflow changes outside this scope.
- Rationale: the commit-message JSON format was assessed as overly intrusive and untrusted for the repository's commit workflow.
- Residual work: verify no-op hook behavior, clean task-owned `.git/copilot-accounting` candidate state, run focused accounting-hook/reporting checks, and record the exact result.
- Push, rebase, force-push, and rewriting historical commits: not authorized.

## 2026-11-28 accounting-plan defect, cancellation, and rework

- UTC timestamp: `2026-11-28T11:48:31Z`
- Human direction: cancel the new accounting plan and rework it.
- Observed defect: the accounting plan failed to adequately design and review the machine-readable representation before implementation. The implementation added a large, ugly, unacceptable JSON blob to Git commit messages.
- QA disposition: `FAIL`; see `QA-2026-11-28-009` in `docs/qa-result-log.md`. This supersedes the earlier passing disposition, which incorrectly treated implementation cancellation as resolution of the planning failure.
- Resolution status: pending rework. The former implementation direction is cancelled. No replacement format, storage mechanism, migration, or workflow is approved.
- Scope: accounting plan, test plan, reporting workflow, managed hooks, QA records, and any private accounting candidate state. Preserve unrelated staged and unstaged work.
- Historical evidence: existing accounting blocks remain in Git history unchanged as read-only compatibility evidence. This cancellation does not authorize rewriting, rebasing, or force-pushing historical commits.
- Required next gate: propose a new plan that explicitly protects commit readability, demonstrates the exact representation, covers formatting and retention edge cases, and receives separate human approval, review, and QA before implementation resumes.
- Push, rebase, force-push, replacement implementation, and historical migration: not authorized.

<!-- Co-authored by GitHub Copilot. Scope: commit-native agent usage accounting production-review deviation. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. Energy (kWh) and CO2: unavailable; no measured data or defensible estimation inputs. -->
