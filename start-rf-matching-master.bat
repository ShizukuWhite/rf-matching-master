@echo off
setlocal EnableExtensions
title RF Matching Master - Local Launcher

cd /d "%~dp0"

echo.
echo ============================================================
echo   RF Matching Master - 50 Ohm RF Matching Workbench
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 goto :missing_node

for /f "delims=" %%V in ('node -v') do set "RF_NODE_VERSION=%%V"
echo [OK] Node.js %RF_NODE_VERSION%

set "RF_USE_COREPACK=0"
where pnpm >nul 2>nul
if errorlevel 1 (
  where corepack >nul 2>nul
  if errorlevel 1 goto :missing_pnpm
  set "RF_USE_COREPACK=1"
  call corepack pnpm --version >nul 2>nul
  if errorlevel 1 goto :missing_pnpm
)

if not exist "node_modules\.modules.yaml" (
  echo [SETUP] Installing project dependencies for the first run...
  if "%RF_USE_COREPACK%"=="1" (
    call corepack pnpm install
  ) else (
    call pnpm install
  )
  if errorlevel 1 goto :install_failed
) else (
  echo [OK] Project dependencies are ready.
)

if /i "%~1"=="--check" (
  node ".\node_modules\vinext\dist\cli.js" --help >nul
  if errorlevel 1 goto :run_failed
  echo [OK] Launcher validation passed.
  goto :end
)

echo [START] Starting the local workbench...
echo [INFO] Your browser will open at http://localhost:3000/
echo [INFO] Keep this window open. Press Ctrl+C to stop the server.
echo.

if not defined RF_NO_BROWSER start "" /b powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0scripts\wait-and-open.ps1"

node ".\node_modules\vinext\dist\cli.js" dev

if errorlevel 1 goto :run_failed
goto :end

:missing_node
echo [ERROR] Node.js was not found.
echo Install Node.js 22 or later, then double-click this file again.
echo Download: https://nodejs.org/
goto :failed

:missing_pnpm
echo [ERROR] pnpm and Corepack were not found.
echo Open Command Prompt and run: npm install -g pnpm
echo Then double-click this file again.
goto :failed

:install_failed
echo [ERROR] Dependency installation failed. Check your network and retry.
goto :failed

:run_failed
echo [ERROR] The local server stopped with an error. See the output above.
goto :failed

:failed
echo.
pause
exit /b 1

:end
endlocal
