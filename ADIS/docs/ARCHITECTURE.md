# ADIS Architecture

```text
Gemini CLI / Gemini Web / AI Studio
                |
        Master Instructions
                |
       Skill Selection Layer
                |
       Workflow Orchestrator
                |
   +------------+-------------+
   |            |             |
Ingestion   Data Modeling  Domain Logic
   |            |             |
   +------ Deterministic Engine ------+
                |
        Validation & Audit
                |
     Reports / Exports / API
```

## Components
- Interaction: Gemini interfaces interpret requests and explain outputs.
- Skills: portable procedural expertise loaded on demand.
- Engine: deterministic Python modules perform profiling and core calculations.
- Storage: user-selected CSV/XLSX/SQL/database systems. This starter does not silently connect to external systems.
- Validation: tests and reconciliation gates prevent unsupported publication.
- Reporting: CSV/JSON outputs in this starter; extend with XLSX/PDF renderers.

## Data layers
1. Raw: immutable original input.
2. Staging: typed and standardized data.
3. Curated: validated business entities and facts.
4. Mart: analytical aggregates and dimensional models.
5. Semantic: KPI definitions and metric contracts.

## Recommended warehouse model
- Dimensions: dim_date, dim_customer, dim_product, dim_channel, dim_account.
- Facts: fact_sales, fact_expenses, fact_inventory_movements, fact_activity_events.
- Define grain before creating each fact table.
