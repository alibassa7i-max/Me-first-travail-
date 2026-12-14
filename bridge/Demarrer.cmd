@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -Command "Get-Content -Raw -LiteralPath '.\Nexus.ps1' | Out-Null; & '.\Nexus.ps1'"
pause
