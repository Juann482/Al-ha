@echo off
chcp 65001 >nul
title Convertidor Universal de Videos (MP4 / WebM)
cd /d "%~dp0"

:: Usar el entorno virtual si existe, o el Python global
if exist ".venv\Scripts\python.exe" (
    set "PY_CMD=.venv\Scripts\python.exe"
) else (
    set "PY_CMD=python"
)

:: Verificar que Python responda
"%PY_CMD%" --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] No se encontro Python ni el entorno virtual .venv.
    echo Asegurate de tener Python instalado y accesible.
    echo.
    pause
    exit /b 1
)

:: Comprobar si imageio-ffmpeg esta disponible; si no, instalarlo
"%PY_CMD%" -c "import imageio_ffmpeg" >nul 2>&1
if %errorlevel% neq 0 (
    echo [INFO] Preparando componentes necesarios: imageio-ffmpeg...
    "%PY_CMD%" -m pip install imageio-ffmpeg
    if %errorlevel% neq 0 (
        echo.
        echo [ERROR] Ocurrio un error instalando la libreria de conversion.
        pause
        exit /b 1
    )
)

:: Si el usuario arrastro un archivo/carpeta sobre este .bat, pasarlo como argumento
if "%~1"=="" (
    "%PY_CMD%" convertidor_videos.py
) else (
    "%PY_CMD%" convertidor_videos.py "%~1"
)

echo.
echo Presiona cualquier tecla para salir...
pause >nul

