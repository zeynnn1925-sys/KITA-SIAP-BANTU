# AI Studio Integration Pattern

1. Prototype prompts and structured response schemas in Google AI Studio.
2. Define a JSON schema for analysis plans, data contracts, and report narratives.
3. Expose deterministic operations as server-side function calls: profile_dataset, calculate_metric, run_validation, create_report.
4. Validate all model-produced arguments on the server.
5. Never allow model text to become raw SQL. Use allowlisted query templates and parameter binding.
6. Keep Gemini API credentials on the server.
7. Log model version, prompt version, tool arguments, and result IDs without logging sensitive row-level data.
8. Require human approval for external writes and destructive operations.

The model should propose analysis and explain results. The backend should calculate and authorize.
