@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Publie le site ET la fonction de synchro sur Netlify (le glisser-déposer ne publie pas les fonctions).
python tools\preparer_pages.py || goto fin
if not exist ".netlify\state.json" (
  echo.
  echo  Première fois : connexion à ton compte Netlify, puis choix de ton site existant.
  call netlify login || goto fin
  call netlify link || goto fin
)
call netlify deploy --prod
:fin
pause
