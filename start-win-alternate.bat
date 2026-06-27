@echo off
cd /d %~dp0

echo Checking if something is already running on localhost:8000...

:: Use PowerShell to test if the server is running
powershell -Command ^
try { ^
    $res = Invoke-WebRequest -Uri http://localhost:8000 -UseBasicParsing -TimeoutSec 2; ^
    if ($res.StatusCode -eq 200) { ^
        Write-Host 'Server is running. Killing process...'; ^
        for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8000 ^| findstr LISTENING') do ( ^
            taskkill /f /pid %%a >nul 2>&1 ^
        ) ^
    } ^
} catch { ^
    Write-Host 'Port 8000 is free.' ^
}

echo Starting PHP server...
start "PHP Server" "%~dp0php\php.exe" -S localhost:8000 -t "%~dp0"

:: Wait for 2 seconds to let the server start
timeout /t 2 >nul

:: Open browser to localhost
start http://localhost:8000

pause