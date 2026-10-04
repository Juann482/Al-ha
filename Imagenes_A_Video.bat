@echo off
setlocal
title Aleha - Convertidor de Imagenes a Video
cd /d "%~dp0"

:: Detectar entorno virtual o Python global
if exist ".venv\Scripts\python.exe" (
    set "PY_EXE=.venv\Scripts\python.exe"
) else (
    set "PY_EXE=python"
)

"%PY_EXE%" imagenes_a_video.py %*

echo.
pause
