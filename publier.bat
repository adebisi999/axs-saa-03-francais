@echo off
chcp 65001 >nul
cd /d "%~dp0"
python tools\preparer_pages.py || goto fin
cd publication
git add -A
git commit -m "Mise a jour du site"
git push
:fin
pause
