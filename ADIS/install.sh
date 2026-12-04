#!/usr/bin/env bash
set -euo pipefail
python3 -m venv .venv
. .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -e '.[excel,analytics,dev]'
python -m unittest discover -s tests -v
echo "Setup complete. Start Gemini CLI from this folder with: gemini"
