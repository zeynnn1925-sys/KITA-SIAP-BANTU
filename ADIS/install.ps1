$ErrorActionPreference = "Stop"
Write-Host "ADIS setup starting..."
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
  throw "Python 3.11+ was not found. Install Python and reopen PowerShell."
}
python --version
python -m venv .venv
& .\.venv\Scripts\python.exe -m pip install --upgrade pip
& .\.venv\Scripts\python.exe -m pip install -e ".[excel,analytics,dev]"
Write-Host "Checking ADIS tests..."
& .\.venv\Scripts\python.exe -m unittest discover -s tests -v
Write-Host "Setup complete. Activate with: .\.venv\Scripts\Activate.ps1"
if (Get-Command gemini -ErrorAction SilentlyContinue) {
  Write-Host "Gemini CLI detected. Registering the ADIS skill library..."
  gemini skills link (Join-Path $PWD "skills")
  Write-Host "Start Gemini CLI from this directory using: gemini"
} else {
  Write-Host "Gemini CLI not detected. Install with: npm install -g @google/gemini-cli"
}
