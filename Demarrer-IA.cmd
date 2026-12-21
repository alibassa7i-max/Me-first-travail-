@echo off
setlocal
title Sora FR - IA locale
set "PATH=%LOCALAPPDATA%\Programs\Ollama;%PATH%"
where ollama.exe >nul 2>nul
if errorlevel 1 (
 echo Installe Ollama pour Windows puis relance ce fichier.
 start "" "https://ollama.com/download/windows"
 pause
 exit /b 1
)
set "OLLAMA_HOST=127.0.0.1:11439"
set "OLLAMA_ORIGINS=chrome-extension://pcfpkpjgdhdillkjfgioodafcbifacmn"
set "OLLAMA_NO_CLOUD=1"
echo Laisse la fenetre Moteur Sora ouverte pendant l'utilisation.
start "Moteur Sora" ollama.exe serve
for /L %%n in (1,1,30) do (
 ollama.exe list >nul 2>nul && goto ready
 timeout /t 1 /nobreak >nul
)
echo Impossible de joindre Ollama sur le port local 11439.
pause
exit /b 1
:ready
ollama.exe show qwen2.5:1.5b >nul 2>nul && goto success
echo Premier lancement - telechargement de Qwen 2.5 1.5B
ollama.exe pull qwen2.5:1.5b
if errorlevel 1 (
 echo Echec du telechargement. Verifie Internet puis relance ce fichier.
 pause
 exit /b 1
)
:success
echo IA prete. Ouvre Sora dans Chrome puis clique sur Verifier.
pause
