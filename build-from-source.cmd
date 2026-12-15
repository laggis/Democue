@echo off
call "%~dp0build.cmd" -source
exit /b %errorlevel%
