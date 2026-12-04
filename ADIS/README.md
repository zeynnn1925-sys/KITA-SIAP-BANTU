# ADIS — AI Data Intelligence System
Version: 1.0.0 | Target: Gemini CLI, Gemini Web, Google AI Studio

ADIS is a modular starter system for data management, analytics, engineering, finance, business intelligence, reporting, and quality assurance.

## What is included
- `GEMINI.md`: persistent operating instructions for Gemini CLI.
- `MASTER_SKILL.md`: role, workflow, quality, and safety contract.
- `skills/`: modular Agent Skills in the portable `SKILL.md` format.
- `formula-library/`: documented formulas and definitions.
- `engine/`: deterministic Python processing, profiling, validation, and reporting utilities.
- `tests/`: automated tests.
- `templates/`: sample datasets and report specification.
- `prompts/`: Gemini Web and AI Studio prompts.
- `docs/`: architecture, installation, security, and usage guidance.

## Quick start (Windows 11)
1. Install Python 3.11+ and Node.js LTS.
2. Extract this folder.
3. Open PowerShell in this folder.
4. Run:
   ```powershell
   Set-ExecutionPolicy -Scope Process Bypass
   .\install.ps1
   ```
5. Copy `.env.example` to `.env` only if using Gemini API integration. Never commit `.env`.
6. Start Gemini CLI from this folder:
   ```powershell
   gemini
   ```
7. If Gemini CLI is already installed, the installer links the `skills/` directory. Verify with `gemini skills list`.
8. Start Gemini CLI in this folder and ask it to inspect `GEMINI.md`, `MASTER_SKILL.md`, and `docs/GETTING_STARTED.md`.

## Run the engine without an AI
```powershell
.\.venv\Scripts\Activate.ps1
python -m adis profile templates\sample_transactions.csv
python -m adis analyze templates\sample_transactions.csv --out output
python -m unittest discover -s tests -v
```

## Important operating rule
AI-generated analysis is advisory. Numeric results must come from deterministic code or a verified database query. Never invent missing values, silently overwrite source data, or treat correlation as causation.

## Gemini Web
Use `prompts/GEMINI_WEB_SYSTEM_PROMPT.md`. Upload data only when permitted and remove personal or confidential data first.

## Google AI Studio
Use `prompts/AI_STUDIO_BUILD_PROMPT.md` to prototype an application around Gemini structured output and function calling. Keep API keys server-side.

## Current scope
This is a runnable foundation, not a production data warehouse or a deployed SaaS. Database connectors, authentication, cloud deployment, and organization-specific accounting rules must be configured and tested for the target environment.
