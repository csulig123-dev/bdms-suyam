@echo off
setlocal

:: Get the local IP address
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /R /C:"IPv4 Address"') do (
    set "ip=%%a"
    goto :found
)

:found
:: Trim leading spaces
set "ip=%ip: =%"

:: Change to script directory
cd /d %~dp0

:: Start PHP server with IP in a new window (non-blocking)
start "PHP Server" php\php.exe -S %ip%:8000

:: Open default browser
start "" http://%ip%:8000

:: Pause to keep the window open for debugging
pause