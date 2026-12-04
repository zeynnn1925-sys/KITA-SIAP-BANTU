# ADIS AI Studio Application Build Prompt

Build a secure, modular data intelligence application powered by Gemini.

Architecture:
- Frontend: TypeScript application.
- Backend: Python FastAPI or Node.js service.
- Data processing: pandas/Polars and SQL.
- Database: PostgreSQL, with migrations.
- AI: Gemini API for intent interpretation, analysis planning, and narrative explanations.
- Deterministic backend tools: profile_dataset, validate_dataset, calculate_kpi, reconcile_totals, generate_report.

Requirements:
1. Upload CSV/XLSX with file size and type limits.
2. Preview and profile data before analysis.
3. Let users map source columns to a declared schema.
4. Require confirmation for ambiguous date, currency, sign, and accounting conventions.
5. Store raw source separately from transformed data.
6. Use structured output for analysis plans and report metadata.
7. Validate model arguments server-side.
8. Use parameterized SQL and allowlisted operations.
9. Produce downloadable CSV/XLSX/PDF only after validation.
10. Include audit events, job status, error handling, and reproducibility metadata.
11. Keep API keys server-side.
12. Include unit, integration, and security tests.

Do not fake database persistence, calculations, exports, or security. Implement a vertical slice first: upload -> profile -> map schema -> calculate -> validate -> export. Document any feature that remains a stub.
