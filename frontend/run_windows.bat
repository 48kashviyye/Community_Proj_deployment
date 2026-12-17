@echo off
cd /d "%~dp0"
if not exist node_modules (
    echo Run setup_windows.bat first, or use start_frontend.bat with prebuilt files.
    pause
    exit /b 1
)
call npm.cmd run dev -- --open
pause
