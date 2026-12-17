@echo off
cd /d "%~dp0"
where npm.cmd >nul 2>nul
if errorlevel 1 (
    echo Node.js and npm are required only for editing the React code.
    echo Install Node.js 20.19+ or use start_frontend.bat to run the prebuilt app with Python.
    pause
    exit /b 1
)
call npm.cmd ci
if errorlevel 1 (
    echo Installation failed. Check the internet connection and Node.js version.
    pause
    exit /b 1
)
echo React development dependencies installed.
pause
