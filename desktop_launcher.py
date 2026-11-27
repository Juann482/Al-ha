"""
Lanzador de Escritorio Nativo para Aléha / Nimbus
Inicia el servidor local FastAPI en segundo plano y abre la aplicación en una ventana nativa independiente de Windows (sin barra de navegador).
Al cerrar la ventana de la aplicación, el proceso finaliza limpiamente.
"""
import os
import sys
import time
import socket
import subprocess
import threading
from pathlib import Path
import urllib.request

# 1. Configurar directorio base según si corre como script o como ejecutable congelado
if getattr(sys, "frozen", False):
    _exe_dir = Path(sys.executable).resolve().parent
    if (_exe_dir / "templates").exists():
        BASE_DIR = _exe_dir
    elif (_exe_dir.parent.parent / "templates").exists():
        BASE_DIR = _exe_dir.parent.parent
    elif (Path.cwd() / "templates").exists():
        BASE_DIR = Path.cwd()
    else:
        BASE_DIR = _exe_dir
else:
    BASE_DIR = Path(__file__).resolve().parent

os.chdir(BASE_DIR)
sys.path.insert(0, str(BASE_DIR))

HOST = "127.0.0.1"
PORT = 8000
APP_URL = f"http://{HOST}:{PORT}/galeria"
ICON_PATH = BASE_DIR / "static" / "img" / "favicon.ico"


def port_is_open(host: str, port: int) -> bool:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(0.4)
            return s.connect_ex((host, port)) == 0
    except Exception:
        return False


def run_server():
    import uvicorn
    from main import app
    config = uvicorn.Config(
        app=app,
        host=HOST,
        port=PORT,
        log_level="warning",
        access_log=False,
    )
    server = uvicorn.Server(config)
    server.run()


def find_browser_executable() -> str:
    candidates = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe"),
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
    ]
    for p in candidates:
        if os.path.isfile(p):
            return p
    return ""


def main():
    # 1. Iniciar servidor FastAPI en hilo secundario si no está corriendo
    if not port_is_open(HOST, PORT):
        server_thread = threading.Thread(target=run_server, daemon=True)
        server_thread.start()

    # 2. Esperar a que el servidor esté listo para atender peticiones
    max_wait = 25
    start_time = time.time()
    while time.time() - start_time < max_wait:
        try:
            req = urllib.request.Request(APP_URL, headers={"User-Agent": "AlehaDesktop/1.0"})
            with urllib.request.urlopen(req, timeout=0.8) as resp:
                if resp.status == 200:
                    break
        except Exception:
            pass
        time.sleep(0.3)

    # 3. Lanzar la ventana nativa de escritorio
    browser_exe = find_browser_executable()
    profile_dir = Path(os.path.expandvars(r"%LOCALAPPDATA%\AlehaDesktopApp"))
    profile_dir.mkdir(parents=True, exist_ok=True)

    if browser_exe:
        cmd = [
            browser_exe,
            f"--app={APP_URL}",
            f"--user-data-dir={str(profile_dir)}",
            "--window-size=1400,860",
            "--window-position=80,40",
            "--disable-features=Translate",
            "--disable-pinch",
            "--enable-features=OverlayScrollbar",
        ]
        proc = subprocess.Popen(cmd)
        proc.wait()  # Pausa hasta que el usuario cierre la ventana de la app
    else:
        import webbrowser
        webbrowser.open(APP_URL)
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()

