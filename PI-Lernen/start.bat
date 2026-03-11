@echo off
echo.
echo  ========================================
echo    Pi Trainer ^| Server starten
echo  ========================================
echo.
echo  Der Server wird auf Port 8080 gestartet.
echo  Oeffne im Browser: http://localhost:8080
echo.
echo  Andere Geraete im WLAN koennen auch auf
echo  das Leaderboard zugreifen (IP siehe unten)
echo.
echo  Beenden mit Ctrl+C
echo  ========================================
echo.
node "%~dp0server.js"
pause
