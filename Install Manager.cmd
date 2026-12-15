@echo off
title Install Clean Your TV Manager
set "MANAGER_INSTALLER=%~dp0manager\desktop\out\make\squirrel.windows\x64\Clean Your TV Manager Setup.exe"
if not exist "%MANAGER_INSTALLER%" (
    echo The Windows installer was not found.
    echo See manager\frontend\README.md for installer build instructions.
    pause
    exit /b 1
)
start "" "%MANAGER_INSTALLER%"
