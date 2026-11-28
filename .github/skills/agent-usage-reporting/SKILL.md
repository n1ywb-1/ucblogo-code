---
name: agent-usage-reporting
description: "Use for GitHub Copilot usage reporting, historical commit accounting blocks, and PR/issue summaries."
argument-hint: "Usage range, commit range, PR, issue, or billing snapshot"
---

# Agent Usage Reporting

Use `scripts/report-agent-usage-v2.js` or the read-only reporting compatibility wrapper for commit-range and historical accounting analysis.

## Scope

- Future commit messages must not include machine-readable Copilot accounting JSON.
- Historical commits may contain `COPILOT-ACCOUNTING-BEGIN v1`/`COPILOT-ACCOUNTING-END` blocks. Preserve that history; do not rewrite old commits or infer that a historical format is still required.
- Reporting may retain read-only support for historical JSON blocks, but missing, malformed, or unavailable accounting data remains unavailable rather than zero.
- Use authoritative user-supplied billing UI snapshots and read-only usage APIs only when available.
- Never infer machine-readable values from prose, elapsed wall-clock time, or an unfinished temporary candidate.
- Keep prompts, responses, tokens, credentials, payment details, and unnecessary personal data out of reports.

## Workflow

1. Run the reporter from the repository root:
   - Default range: `node scripts/report-agent-usage-v2.js --repo .`
   - Exact PR range: `node scripts/report-agent-usage-v2.js --repo . --range BASE..HEAD`
   - Explicit UTC range: `node scripts/report-agent-usage-v2.js --repo . --since '2026-11-20T00:00:00Z' --until '2026-11-22T00:00:00Z'`
   - Concise issue summary: add `--issue`.
2. Report commit count, gross, discount, net, product/SKU/model rollups, and unavailable caveats when the accounting source is present.
3. Distinguish measured API values, authoritative user-supplied values, and unavailable measurements.
4. Label account-level totals as temporal attribution, not causal proof that a commit caused usage.
5. Apply the approved CO2e rule only to available net monetary usage: `dollars * 0.20`, and label it estimated/not measured.

## Commit Format Deviation

Future commits are not required or permitted to append machine-readable accounting JSON. Historical JSON blocks remain read-only compatibility evidence. If the active hooks still mutate commit messages, mark that defect and remove the mutation without rewriting repository history.

<!-- Co-authored by GitHub Copilot. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. -->
