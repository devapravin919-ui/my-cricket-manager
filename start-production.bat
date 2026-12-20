@echo off
title Cricket Management System - Production Server
echo Starting MongoDB on D:\cricket\mongodb-data ...
start "MongoDB" cmd /c "D:\mongodb\bin\mongod.exe --dbpath D:\cricket\mongodb-data --port 27017 --bind_ip 127.0.0.1 --wiredTigerCacheSizeGB 0.5"
timeout /t 2 /nobreak >nul

echo Starting Production Server (API + Installable PWA on port 5000) ...
start "Cricket Production Server" cmd /c "cd /d D:\cricket\my-cricket-manager\backend && set NODE_ENV=production&& npm start"

timeout /t 2 /nobreak >nul
echo.
echo Open on PC (Installable PWA): http://localhost:5000
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /R /C:"IPv4 Address"') do (
  echo Open on LAN Wi-Fi:           http://%%a:5000
)
echo For mobile data / HTTPS install, run start-public-tunnel.bat (or: D:\cloudflared\cloudflared.exe tunnel --url http://127.0.0.1:5000 --protocol http2 --no-autoupdate)
echo.
start http://localhost:5000
pause
