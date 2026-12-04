# Getting Started

## First analysis
1. Put a copy of your dataset in `input/`.
2. Keep the original source elsewhere as backup.
3. Run `python -m adis profile input/your_file.csv`.
4. Review data types, nulls, duplicates, and ranges.
5. Define the intended metric and filters.
6. Run `python -m adis analyze input/your_file.csv --out output`.
7. Inspect JSON and CSV outputs. Validate totals against the source system.
8. Ask Gemini to explain the outputs using the ADIS reporting contract.

## Supported starter schema
The sample transaction analyzer expects:
- transaction_id
- date
- type (income or expense)
- category
- amount
- description (optional)

The analyzer does not assume that every dataset has this schema. Adapt the schema mapping before using it on other data.

## Gemini Web
Paste the system prompt from `prompts/GEMINI_WEB_SYSTEM_PROMPT.md`. Upload a minimized, non-sensitive dataset. Ask it to propose a data contract and analysis plan before calculating.

## AI Studio
Use the build prompt from `prompts/AI_STUDIO_BUILD_PROMPT.md`. For an application, use structured output schemas and server-side tools for database access and deterministic calculations.
