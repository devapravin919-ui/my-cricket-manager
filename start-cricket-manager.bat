@echo off
title My Cricket Manager Launcher
echo ====================================================
echo   MY CRICKET MANAGER - Local ^& Anywhere Launcher
echo ====================================================
echo.

echo [1/3] Starting MongoDB on D:\cricket\mongodb-data ...
start "MongoDB" cmd /c "D:\mongodb\bin\mongod.exe --dbpath D:\cricket\mongodb-data --port 27017 --bind_ip 127.0.0.1 --wiredTigerCacheSizeGB 0.5"
timeout /t 2 /nobreak >nul

echo [2/3] Starting Backend + Built PWA App (Port 5000) ...
start "Cricket Manager Server" cmd /c "cd /d D:\cricket\my-cricket-manager\backend && npm start"
timeout /t 3 /nobreak >nul

if exist "D:\cloudflared\cloudflared.exe" (
  echo [3/3] Starting Public HTTPS Tunnel ^(HTTP/2 for Mobile ^& Different Networks^)...
  start "Cricket Public HTTPS Tunnel" cmd /k "D:\cloudflared\cloudflared.exe tunnel --url http://127.0.0.1:5000 --protocol http2 --no-autoupdate"
) else (
  echo [3/3] cloudflared.exe not found at D:\cloudflared\cloudflared.exe ^(skipping public tunnel^).
)

echo.
echo Open on this PC:        http://localhost:5000
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /R /C:"IPv4 Address"') do (
  for /f "tokens=* delims= " %%b in ("%%a") do (
    echo Same-Wi-Fi Mobile URL:  http://%%b:5000
  )
)
echo Different-Network URL:  Check the "Cricket Public HTTPS Tunnel" window for the https://*.trycloudflare.com link
echo.
start http://localhost:5000
pause
