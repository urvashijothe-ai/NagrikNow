@echo off
title NagrikNow Launcher
echo ====================================================================
echo   NagrikNow - Smart Public Infrastructure ^& Climate Resilience
echo   Indore ^& Ujjain Demo Edition (Local JSON Storage, Zero DB Setup)
echo ====================================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js LTS from https://nodejs.org/ and run START.bat again.
    pause
    exit /b 1
)

if not exist "backend\node_modules" (
    echo [1/4] Installing backend dependencies...
    call npm --prefix backend install
    if %errorlevel% neq 0 (
        echo [ERROR] Backend dependency installation failed.
        pause
        exit /b 1
    )
) else (
    echo [1/4] Backend dependencies already installed.
)

if not exist "frontend\node_modules" (
    echo [2/4] Installing frontend dependencies...
    call npm --prefix frontend install
    if %errorlevel% neq 0 (
        echo [ERROR] Frontend dependency installation failed.
        pause
        exit /b 1
    )
) else (
    echo [2/4] Frontend dependencies already installed.
)

echo [3/4] Starting NagrikNow Backend API on http://localhost:5000 ...
start "NagrikNow Backend API" cmd /k "npm --prefix backend start"

timeout /t 3 /nobreak >nul

echo [4/4] Starting NagrikNow Frontend on http://localhost:5173 ...
start "NagrikNow Frontend" cmd /k "npm --prefix frontend run dev"

timeout /t 4 /nobreak >nul
start http://localhost:5173

echo.
echo NagrikNow is starting!
echo   Frontend : http://localhost:5173
echo   Backend  : http://localhost:5000/api/health
echo.
echo Close the two server windows whenever you want to stop the app.
pause
