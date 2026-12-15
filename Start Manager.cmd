@echo off
title Clean Your TV Manager
set "MANAGER_APP=%~dp0manager\desktop\out\Clean Your TV Manager-win32-x64\CleanYourTVManager.exe"
if not exist "%MANAGER_APP%" (
    echo The desktop app build was not found.
    echo See manager\frontend\README.md for desktop build instructions.
    pause
    exit /b 1
)
start "" "%MANAGER_APP%"
