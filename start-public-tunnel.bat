@echo off
title Cricket Management System - Public HTTPS Tunnel
echo Starting public HTTPS tunnel (HTTP/2) for Production PWA (http://127.0.0.1:5000) ...
echo Make sure start-production.bat or start-cricket-manager.bat is running first!
echo Look for the https://....trycloudflare.com link below to open on Mobile / Different Networks.
echo.
D:\cloudflared\cloudflared.exe tunnel --url http://127.0.0.1:5000 --protocol http2 --no-autoupdate
pause
