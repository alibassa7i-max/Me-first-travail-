@echo off
if not exist "%USERPROFILE%\.ssh" mkdir "%USERPROFILE%\.ssh"
set "KEY=%USERPROFILE%\.ssh\nexus_bridge"
if exist "%KEY%" goto show
ssh-keygen.exe -t ed25519 -f "%KEY%" -C nexus-bridge
if errorlevel 1 goto end
:show
echo Cle publique uniquement, a ajouter depuis la console de ton hebergeur si necessaire :
type "%KEY%.pub"
echo Chemin a utiliser dans Demarrer : %KEY%
:end
pause
