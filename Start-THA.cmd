@echo off
setlocal
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)"
if errorlevel 1 (
 echo Install Node.js 24 LTS with npm and reopen this file.
 pause
 exit /b 1
)
if exist .env.local goto configured
node setup.mjs
if errorlevel 1 goto failed
pause
cls
:configured
set NEXT_TELEMETRY_DISABLED=1
if exist node_modules\next\dist\bin\next goto installed
call npm install
if errorlevel 1 goto failed
:installed
if exist .next-release\BUILD_ID goto ready
call npm run build
if errorlevel 1 goto failed
:ready
echo Local consultation app. Keep this window open. Press Ctrl+C to stop.
echo Open http://127.0.0.1:3000/#admin in your browser after Ready appears.
call npm start
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. Check the messages above.
pause
exit /b 1
