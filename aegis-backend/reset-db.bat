@echo off
setlocal
cd /d "%~dp0"
npm.cmd run db:reset
exit /b %errorlevel%
