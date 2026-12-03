@echo off
chcp 65001 >nul
cd /d "%~dp0"
title QCM SAA-C03 - serveur local

echo.
echo  ==============================================
echo    QCM AWS SAA-C03 - serveur sur le reseau local
echo  ==============================================
echo.
echo  Adresse(s) IPv4 de ce PC :
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
  for /f "tokens=* delims= " %%b in ("%%a") do (
    echo     Sur ton téléphone ^(même Wi-Fi^), ouvre : http://%%b:8080
  )
)
echo.
echo  Sur ce PC : http://localhost:8080
echo  Si plusieurs adresses s'affichent, prends celle du Wi-Fi (souvent 192.168.x.x).
echo  Pour arrêter le serveur : ferme cette fenêtre ou appuie sur Ctrl+C.
echo.

python -m http.server 8080 --bind 0.0.0.0 --directory app
if errorlevel 1 (
  echo.
  echo  Le serveur n'a pas pu démarrer : Python est-il installé, ou le port 8080 est-il déjà utilisé ?
  pause
)
