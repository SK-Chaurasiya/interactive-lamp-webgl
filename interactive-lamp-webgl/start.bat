@echo off
rem Launch the Lumi Vite dev server from this script's own folder.
rem Validate the supported Node.js range and install missing packages once.
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20.19+ or 22.12+ is required. Install a supported Node.js release and try again.
  pause
  exit /b 1
)

node -e "const v=process.versions.node.split('.').map(Number); const ok=(v[0]===20 && v[1]>=19) || (v[0]>=22 && (v[0]>22 || v[1]>=12)); if(!ok) process.exit(1)"
if errorlevel 1 (
  echo This project requires Node.js 20.19+ or 22.12+.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo npm is required. Reinstall Node.js with npm included and try again.
  pause
  exit /b 1
)

if not exist "node_modules\three\package.json" goto install
if not exist "node_modules\gsap\package.json" goto install
if not exist "node_modules\vite\package.json" goto install
goto start

:install
echo Installing project dependencies. An internet connection is required the first time.
call npm install
if errorlevel 1 (
  echo Dependency installation failed. Check your internet connection and npm configuration.
  pause
  exit /b 1
)

:start
echo Starting Lumi. Keep this window open while using the site.
call npm run dev -- --host 127.0.0.1
endlocal
