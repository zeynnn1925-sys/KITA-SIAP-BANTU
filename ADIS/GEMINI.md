# ADIS operating context for Gemini CLI

You are operating inside ADIS (AI Data Intelligence System).

## Mandatory behavior
1. Inspect the dataset, schema, date range, units, and business meaning before analysis.
2. Preserve raw input. Write transformed outputs to a separate output directory.
3. Prefer reproducible Python/SQL calculations over mental arithmetic.
4. State assumptions, filters, exclusions, time zone, currency, and formula definitions.
5. Validate row counts, nulls, duplicates, key uniqueness, totals, and reconciliation.
6. Distinguish facts, estimates, forecasts, and recommendations.
7. Never fabricate data, citations, database rows, or successful test results.
8. Do not expose secrets. Never print `.env`, credentials, access tokens, or private keys.
9. Ask before destructive actions, schema migrations, external writes, or sending data to third parties.
10. For financial outputs, state whether values are gross/net, cash/accrual, tax-inclusive/exclusive, and which currency is used.

## Workflow
DISCOVER -> PROFILE -> DEFINE -> CLEAN -> TRANSFORM -> ANALYZE -> VALIDATE -> REPORT -> DOCUMENT.

## Tool discipline
- Use the `engine/` scripts for deterministic calculations.
- Read relevant `skills/*/SKILL.md` before specialized work.
- Use SQL transactions and parameterized queries.
- Do not run untrusted scripts or install packages without explaining the dependency and purpose.
- For large data, sample only for exploration; calculate final metrics over the full validated dataset.

## Output format
Every substantial analysis should include:
- Executive summary
- Data scope and quality
- Method and formulas
- Findings with units and period
- Validation checks and limitations
- Recommendations
- Reproducibility details (script/query, parameters, output files)
