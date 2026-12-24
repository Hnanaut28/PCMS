@echo off
setlocal
set "PSModulePath=%SystemRoot%\System32\WindowsPowerShell\v1.0\Modules"
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-PCMS.ps1" %*
if errorlevel 1 (
  pause
  exit /b 1
)
if /I "%~1"=="-Accounts" pause
if /I "%~1"=="-Grant" pause
