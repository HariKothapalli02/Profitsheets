@echo off
setlocal enabledelayedexpansion
TITLE ProfitSheets - Master Full-Stack Launcher
COLOR 0A

:: Ensure script root is working directory
cd /d "%~dp0"

:: Resolve Admin Portal path (reads VITE_ADMIN_PATH from frontend\.env if set)
set "ADMIN_PATH=/ps-x9k4m2v8q7n3r5w1"
if exist "frontend\.env" (
    for /f "usebackq tokens=1,* delims==" %%A in ("frontend\.env") do (
        if /i "%%A"=="VITE_ADMIN_PATH" (
            if not "%%B"=="" set "ADMIN_PATH=%%B"
        )
    )
)

echo =====================================================================
echo                  PROFITSHEETS - ALL SYSTEMS LAUNCHER
echo =====================================================================
echo.

:: 1. Validate Node.js Installation
where node >nul 2>&1
if %ERRORLEVEL% neq 0 (
    COLOR 0C
    echo [ERROR] Node.js is not installed or not in your system PATH!
    echo Please download and install Node.js v18 or higher from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

:: 2. Check backend/.env
if not exist "backend\.env" (
    echo [WARNING] backend\.env not found! Ensure MongoDB/JWT/API env vars are configured.
    echo.
)

:: 3. Check for missing dependencies (supports hoisted root node_modules)
if not exist "node_modules" (
    if not exist "backend\node_modules" (
        echo [INFO] Dependencies missing. Installing workspace dependencies...
        where npm >nul 2>&1
        if !ERRORLEVEL! equ 0 (
            call npm install
        ) else (
            echo [WARNING] npm command not found in PATH. Ensure dependencies are installed.
        )
    )
)

:: Resolve Vite CLI binary (local or workspace-hoisted)
set "VITE_BIN=..\node_modules\vite\bin\vite.js"
if exist "frontend\node_modules\vite\bin\vite.js" set "VITE_BIN=node_modules\vite\bin\vite.js"

:: Check CLI flags
if /i "%~1"=="prod" goto launch_prod
if /i "%~1"=="--prod" goto launch_prod
if /i "%~1"=="production" goto launch_prod
if /i "%~1"=="build" goto run_build
if /i "%~1"=="clean" goto free_ports_standalone
if /i "%~1"=="kill" goto free_ports_standalone

:launch_dev
echo [1/4] Checking and clearing port conflicts (5000 / 3000)...
call :kill_ports

echo [2/4] Starting ProfitSheets Backend API Engine on port 5000...
start "ProfitSheets Backend [Port 5000]" /D "%~dp0backend" cmd /k "title ProfitSheets Backend [Port 5000] && color 0B && node index.js"

echo [3/4] Starting ProfitSheets Frontend (Vite) on port 3000...
if exist "frontend\%VITE_BIN%" (
    start "ProfitSheets Frontend [Port 3000]" /D "%~dp0frontend" cmd /k "title ProfitSheets Frontend [Port 3000] && color 0E && node %VITE_BIN% --port 3000"
) else (
    start "ProfitSheets Frontend [Port 3000]" /D "%~dp0frontend" cmd /k "title ProfitSheets Frontend [Port 3000] && color 0E && npm run dev -- --port 3000"
)

echo [4/4] Waiting for Backend & Frontend to become ready...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$deadline = (Get-Date).AddSeconds(15); while ((Get-Date) -lt $deadline) { $b = Get-NetTCPConnection -LocalPort 5000 -State Listen -ErrorAction SilentlyContinue; $f = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue; if ($b -and $f) { break }; Start-Sleep -Milliseconds 400 }" >nul 2>&1
start "" http://localhost:3000

:controller_loop
cls
echo =====================================================================
echo                  PROFITSHEETS - ALL SYSTEMS ONLINE
echo =====================================================================
echo.
echo   * Web App (Vite + React):   http://localhost:3000
echo   * Admin Portal (Encrypted): http://localhost:3000%ADMIN_PATH%
echo   * Backend API Engine:       http://localhost:5000
echo   * System Health Status:     http://localhost:5000/api/health
echo.
echo   * Live Feeds:       Yahoo Finance Quotes + Technical Indicators
echo   * Corporate News:   Official BSE India Announcements + Concall PDFs
echo   * Broker Gateway:   Zerodha Kite + Angel One SmartAPI
echo   * Paper Trading:    Rs 5,00,000 Live Virtual Demat Portfolio
echo.
echo =====================================================================
echo   CONTROL COMMANDS:
echo     [O] Open App in Default Browser
echo     [A] Open Admin Portal in Default Browser
echo     [S] Check Live Server & Health Status
echo     [R] Clean Restart Both Servers (Frees Ports and Relaunches)
echo     [B] Compile Production Frontend Assets (Vite Build)
echo     [P] Switch to Production Mode (Port 5000 Single Server)
echo     [K] Kill / Free Ports 5000 and 3000
echo     [Q] Stop All Servers and Exit
echo =====================================================================
echo.
set "CMD="
set /p CMD="Enter command [O/A/S/R/B/P/K/Q]: "

if /i "%CMD%"=="O" (
    start "" http://localhost:3000
    goto controller_loop
)
if /i "%CMD%"=="A" (
    start "" "http://localhost:3000%ADMIN_PATH%"
    goto controller_loop
)
if /i "%CMD%"=="S" (
    echo.
    powershell -NoProfile -ExecutionPolicy Bypass -Command "foreach ($p in 5000,3000) { $c = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if ($c) { Write-Host ('[UP]   Port ' + $p + ' (PID ' + $c.OwningProcess + ')') -ForegroundColor Green } else { Write-Host ('[DOWN] Port ' + $p) -ForegroundColor Red } }; try { $h = Invoke-RestMethod -Uri 'http://localhost:5000/api/health' -TimeoutSec 3; Write-Host ('[API]  Health OK: ' + ($h | ConvertTo-Json -Compress)) -ForegroundColor Cyan } catch { Write-Host '[API]  Health check unreachable' -ForegroundColor Yellow }"
    echo.
    pause
    goto controller_loop
)
if /i "%CMD%"=="R" (
    echo [INFO] Restarting servers...
    goto launch_dev
)
if /i "%CMD%"=="B" (
    goto run_build
)
if /i "%CMD%"=="P" (
    goto launch_prod
)
if /i "%CMD%"=="K" (
    goto free_ports_menu
)
if /i "%CMD%"=="Q" (
    echo [INFO] Stopping all ProfitSheets servers...
    call :kill_ports
    echo [INFO] All servers terminated cleanly. Goodbye!
    timeout /t 2 >nul 2>&1
    exit /b 0
)
goto controller_loop

:launch_prod
cls
echo =====================================================================
echo             PROFITSHEETS - PRODUCTION FULL-STACK LAUNCHER
echo =====================================================================
echo.
echo [1/3] Clearing stale processes on port 5000 and 3000...
call :kill_ports

echo [2/3] Compiling latest frontend assets with Vite...
pushd "%~dp0frontend"
if exist "%VITE_BIN%" (
    call node "%VITE_BIN%" build
) else (
    call npm run build
)
set "BUILD_ERR=%ERRORLEVEL%"
popd
if %BUILD_ERR% neq 0 (
    COLOR 0C
    echo.
    echo [ERROR] Frontend build failed with exit code %BUILD_ERR%!
    pause
    COLOR 0A
    goto controller_loop
)

echo [3/3] Starting Unified Server on port 5000...
echo.
echo   * URL:          http://localhost:5000
echo   * Admin Portal: http://localhost:5000%ADMIN_PATH%
echo   * Login Page:   http://localhost:5000/login
echo   * Signup Page:  http://localhost:5000/signup
echo   * Health:       http://localhost:5000/api/health
echo.
timeout /t 2 /nobreak >nul 2>&1
start "" http://localhost:5000

echo =====================================================================
echo  Server is LIVE on port 5000. Press Ctrl+C to terminate.
echo =====================================================================
echo.
pushd "%~dp0backend"
node index.js
popd
pause
exit /b 0

:run_build
cls
echo =====================================================================
echo            PROFITSHEETS - COMPILING FRONTEND ASSETS
echo =====================================================================
echo.
pushd "%~dp0frontend"
if exist "%VITE_BIN%" (
    call node "%VITE_BIN%" build
) else (
    call npm run build
)
set "BUILD_ERR=%ERRORLEVEL%"
popd
echo.
if %BUILD_ERR% neq 0 (
    echo [ERROR] Frontend build failed with exit code %BUILD_ERR%.
) else (
    echo [INFO] Frontend build completed. Output located in frontend\dist\
)
echo.
pause
goto controller_loop

:free_ports_menu
echo.
echo [INFO] Terminating all processes on ports 5000 and 3000...
call :kill_ports
echo [INFO] Ports 5000 and 3000 are now completely free.
echo.
pause
goto controller_loop

:free_ports_standalone
echo [INFO] Terminating all processes on ports 5000 and 3000...
call :kill_ports
echo [INFO] Done. Ports 5000 and 3000 are freed.
exit /b 0

:kill_ports
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-NetTCPConnection -LocalPort 5000, 3000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }" >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr ":5000 " ^| findstr "LISTENING"') do taskkill /f /pid %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr ":3000 " ^| findstr "LISTENING"') do taskkill /f /pid %%a >nul 2>&1
exit /b 0
