@echo off
title OCTO-SYNTH MK.IX Launcher
cd /d "%~dp0"

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\serve.ps1"
if errorlevel 1 (
  echo.
  echo PowerShell launcher exited with an error. Trying Python fallback...
  where python >nul 2>&1
  if not errorlevel 1 (
    start "" "http://127.0.0.1:8000/"
    python -m http.server 8000 --bind 127.0.0.1
    goto :eof
  )
  echo.
  echo Could not start the local server automatically.
  pause
)
