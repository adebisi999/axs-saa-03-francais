@echo off
chcp 65001 >nul
cd /d "%~dp0"
python tools\preparer_pages.py || goto fin
rem Publie le contenu de publication\ sur la branche gh-pages du depot GitHub (GitHub Pages).
set TMPPAGES=%TEMP%\saa_gh_pages
if exist "%TMPPAGES%" rmdir /s /q "%TMPPAGES%"
xcopy /e /i /q publication "%TMPPAGES%" >nul
cd /d "%TMPPAGES%"
git init -q -b gh-pages
git add -A
git commit -q -m "Mise a jour du site"
git push -f https://github.com/adebisi999/axs-saa-03-francais.git gh-pages
:fin
pause
