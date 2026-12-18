@echo off
setlocal
cd /d "%~dp0"
title Voxel School Escape

echo ==========================================
echo   Voxel School Escape - Launcher
echo ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found on this computer.
  echo.
  echo Please install Node.js LTS from https://nodejs.org
  echo Then double-click this file again.
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo First-time setup: installing game dependencies...
  echo This only happens once and needs an internet connection.
  echo.
  call npm install
  if errorlevel 1 (
    echo.
    echo Setup failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
  echo.
)

echo Starting the game server and opening your browser...
echo.
echo KEEP THIS WINDOW OPEN while you play.
echo To stop the game, close this window or press Ctrl+C.
echo.

call npm run start
pause
