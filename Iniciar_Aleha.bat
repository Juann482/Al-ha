@echo off
setlocal
title Aleha Studio - Servidor Local
cd /d "%~dp0"

:menu_inicio
cls
echo ======================================================================
echo                     ALEHA STUDIO - SERVIDOR LOCAL
echo ======================================================================
echo.

:: 1. Detectar entorno virtual de Python (.venv) o Python global
if exist ".venv\Scripts\python.exe" (
    set "PY_EXE=.venv\Scripts\python.exe"
    echo  [OK] Entorno virtual detectado: .venv
) else (
    set "PY_EXE=python"
    echo  [AVISO] Usando ejecutable de Python global
)

:: 2. Comprobar si el puerto 8003 ya esta activo
netstat -ano | findstr :8003 | findstr LISTENING >nul
if %errorlevel% equ 0 (
    echo.
    echo  [INFO] El servidor ya se encuentra en ejecucion en http://127.0.0.1:8003/login
    echo  [INFO] Abriendo Aleha en tu navegador predeterminado...
    start "" "http://127.0.0.1:8003/login"
    goto menu_opciones
)

:: 3. Programar apertura automatica del navegador tras inicializar Uvicorn
echo  [1/2] Programando apertura automatica del navegador...
start "" /b "%PY_EXE%" -c "import time, webbrowser; time.sleep(1.8); webbrowser.open('http://127.0.0.1:8003/login')"

:: 4. Iniciar el servidor FastAPI / Uvicorn
echo  [2/2] Levantando servidor en  http://127.0.0.1:8003 ...
echo.
echo  ----------------------------------------------------------------------
echo   Para detener el servidor en cualquier momento, presiona: Ctrl + C
echo  ----------------------------------------------------------------------
echo.

set "RELOAD=False"
set "ACCESS_LOG=False"
"%PY_EXE%" main.py

:menu_opciones
echo.
echo ======================================================================
echo  Que deseas hacer a continuacion?
echo    [1] Volver a iniciar el servidor y abrir el navegador
echo    [2] Abrir Aleha en el navegador
echo    [3] Salir
echo ======================================================================
set /p opt="Selecciona una opcion [1-3] o presiona Enter para Salir: "

if "%opt%"=="1" goto menu_inicio
if "%opt%"=="2" (
    start "" "http://127.0.0.1:8003/login"
    goto menu_opciones
)

echo.
echo Cerrando ventana...
ping 127.0.0.1 -n 2 >nul
exit /b 0
