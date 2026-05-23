@echo off
setlocal
cd /d "%~dp0"
npm.cmd run db:seed
exit /b %errorlevel%
exit /b %errorlevel%
