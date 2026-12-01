---
name: ai-usage-accounting
description: "Read repository-local AI usage and cost accounting. Use when the user asks how much money or credits they spent, asks for recent costs or usage, or wants to list, show, validate, or summarize accounting records."
argument-hint: "Optional date range, label, or record ID"
---

# AI Usage Accounting (Read-Only)

Use the repository accounting CLI for AI usage questions. The ledger is private repository-local state and is resolved by the script relative to `scripts/ai-usage-accounting.js`; do not read or edit `.ai-usage.jsonl` directly.

## Allowed Operations

Use only these commands:

- Total or all-time cost:

```sh
node scripts/ai-usage-accounting.js summary --json
```

- Cost for an inclusive UTC date range:

```sh
node scripts/ai-usage-accounting.js summary --since YYYY-MM-DD --until YYYY-MM-DD --json
```

- Newest-first records:

```sh
node scripts/ai-usage-accounting.js list --json
```

- Exact-label records or date-filtered records:

```sh
node scripts/ai-usage-accounting.js list --label Planning --since YYYY-MM-DD --until YYYY-MM-DD --json
```

- One record:

```sh
node scripts/ai-usage-accounting.js show <canonical-uuid> --json
```

- Ledger health:

```sh
node scripts/ai-usage-accounting.js validate --json
```

Never run `add`, `update`, or `delete`. Never pass `--file`, because this skill is for the repository's normal private ledger only. Never manually format JSON Lines or edit the ledger.

## Interpretation

- `usd_cents` is integer cents; divide by 100 to obtain dollars.
- `credits_used` is whole credits.
- `co2_kg` is derived and never stored in the ledger.
- Date filters are inclusive UTC calendar days.
- Labels match exactly and case-sensitively.
- A missing ledger is a valid zero-record state for `summary`, `list`, and `validate`; a `show` missing record is not found.
- Report command failures as their diagnostic and exit code; do not invent missing usage data.

For “recent costs,” use an explicit UTC date range appropriate to the request. If no range is specified, report all-time totals. Keep the answer concise and distinguish ledger totals from provider-billed totals: this ledger contains only data that the user recorded.

<!-- Co-authored by GitHub Copilot. Scope: read-only AI usage accounting skill. Model: MAI Code 2 Flash; reasoning-effort setting unavailable. Energy (kWh) and CO2: unavailable; no measured data or defensible estimation inputs available. -->
