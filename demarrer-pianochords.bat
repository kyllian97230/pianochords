@echo off
rem Lance PianoChords sur cet ordinateur ET sur le reseau local (Wi-Fi).
rem Laisser cette fenetre ouverte pendant l'utilisation ; Ctrl+C pour arreter.
cd /d "%~dp0"
set IP=
for /f "tokens=*" %%i in ('powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -in @('Wi-Fi','Ethernet') -and $_.IPAddress -notlike '169.*' } | Select-Object -First 1).IPAddress"') do set IP=%%i
echo.
echo   PianoChords - serveur local
echo   ---------------------------
echo   Sur ce PC              : http://localhost:8126
if defined IP echo   Depuis un autre appareil : http://%IP%:8126
echo.
npx --yes http-server -p 8126 -c-1
