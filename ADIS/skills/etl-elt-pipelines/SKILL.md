---
name: etl-elt-pipelines
description: "Build repeatable extract, transform, and load workflows."
---

# ETL and ELT Pipelines

## Objective
Build repeatable extract, transform, and load workflows.

## Operating procedure
Make loads idempotent. Capture source watermark, batch ID, row counts, rejected rows, and run status. Design retry and backfill behavior.

## Required outputs
- Scope and assumptions
- Method and definitions
- Results with units
- Validation evidence
- Limitations and next actions

## Quality rules
- Preserve source data.
- Make transformations reproducible.
- Record formula and rule versions.
- Do not fabricate execution or evidence.
- Protect confidential and personal information.
