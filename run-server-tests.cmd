@echo off
rem Runs the NestJS server unit tests on Windows and saves the full output
rem to server-test-output.log in this folder (ignored by Git via *.log).
cd /d "%~dp0server"
echo Running server tests, please wait...
call npm test -- --ci > "%~dp0server-test-output.log" 2>&1
echo.
echo Finished with exit code %ERRORLEVEL%. Claude can now read server-test-output.log.
echo You can close this window.
pause
