@echo off
chcp 65001 >nul
cd /d "%~dp0"
title QCM SAA - version TEST (port 8081)
echo Version de test des nouvelles lecons.
echo Sur ce PC : http://localhost:8081
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do echo Sur la tablette : http://%%a:8081
echo Ferme cette fenetre pour arreter.
python tools\serveur.py 8081
if errorlevel 1 pause
