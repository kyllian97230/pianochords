@echo off
rem Publie PianoChords : envoie la branche master sur GitHub (le site se met a jour tout seul).
rem A lancer sur thor, par double-clic, depuis le partage \\workerserv\projets\autres\pianochords.
rem Avant de publier : nouveau numero de cache dans sw.js, puis node tools/build-presentation.js.
rem Le resultat est ecrit dans publication.log (a cote de ce fichier). Aucune question n est posee :
rem si les acces GitHub de thor manquent, le script echoue au lieu d attendre.
pushd "%~dp0"
set GIT_TERMINAL_PROMPT=0
set GCM_INTERACTIVE=never
set LOG=publication.log
echo Publication lancee le %date% a %time% > "%LOG%"
echo.
echo  Publication de PianoChords sur GitHub...
echo Commits envoyes : >> "%LOG%"
git -c safe.directory=* log --oneline origin/master..master >> "%LOG%" 2>&1
git -c safe.directory=* push origin master >> "%LOG%" 2>&1
if errorlevel 1 goto echec
echo RESULTAT: OK >> "%LOG%"
goto fin
:echec
echo RESULTAT: ECHEC >> "%LOG%"
:fin
echo.
type "%LOG%"
popd
echo.
timeout /t 20
