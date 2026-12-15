@echo off
call "%~dp0build.cmd" -speech
exit /b %errorlevel%
