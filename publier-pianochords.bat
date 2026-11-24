@echo off
rem Publie PianoChords : envoie la branche master sur GitHub (le site se met a jour tout seul).
rem A lancer sur thor, par double-clic, depuis le partage \\workerserv\projets\autres\pianochords.
rem Avant de publier : nouveau numero de cache dans sw.js, puis node tools/build-presentation.js.
pushd "%~dp0"
echo.
echo  Publication de PianoChords sur GitHub
echo  -------------------------------------
echo  Ce qui part en ligne :
git -c safe.directory=* log --oneline origin/master..master
echo.
git -c safe.directory=* push origin master
if errorlevel 1 goto echec
echo.
echo  OK : publie. Le site se met a jour dans une a deux minutes.
goto fin
:echec
echo.
echo  ECHEC : rien n a ete publie. Montre ce message a l agent.
:fin
popd
echo.
pause
