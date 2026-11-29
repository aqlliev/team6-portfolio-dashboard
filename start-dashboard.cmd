@echo off
REM Starts the Portfolio Dashboard: double-click this file.
REM It opens two windows (the Python API and the Next.js website), then opens the browser.
REM Close both windows to stop the dashboard.

cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"

if not exist ".venv\Scripts\python.exe" (
  echo Python environment not found. See README: python -m venv .venv  then  pip install -r requirements.txt
  pause
  exit /b 1
)
if not exist "web\node_modules" (
  echo Installing website packages, first time only...
  pushd web
  call npm.cmd install
  popd
)

start "Portfolio API (port 8000)" cmd /k ".venv\Scripts\python.exe -m uvicorn api.main:app --reload --port 8000"
start "Portfolio website (port 3000)" cmd /k "cd web && npm.cmd run dev"

echo Starting... the browser opens in about 15 seconds.
timeout /t 15 /nobreak >nul
start "" http://localhost:3000
