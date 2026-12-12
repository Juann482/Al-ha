"""
Generador y caché en disco de miniaturas WebP ligeras para videos.
Evita que el navegador tenga que abrir decenas de decodificadores de video
simultáneos en la galería y modales, reduciendo drásticamente CPU, GPU y RAM.
"""
import os
import subprocess
import threading
import urllib.parse
from pathlib import Path
from typing import Optional

BASE_DIR = Path(__file__).resolve().parent.parent.parent
DESTACADOS_DIR = BASE_DIR / "imagenes" / "destacados"
THUMBS_DIR = BASE_DIR / "imagenes" / "thumbs"
THUMBS_DIR.mkdir(parents=True, exist_ok=True)

VIDEO_EXTENSIONS = {
    ".webm", ".mp4", ".mov", ".mkv", ".ogv", ".ogg", ".avi", ".flv", ".wmv"
}

# Limitar a 1 proceso ffmpeg de 1 hilo a la vez para nunca disparar la CPU
_FFMPEG_SEMAPHORE = threading.Semaphore(1)
_LOCK_GUARD = threading.Lock()
_FILE_LOCKS: dict[str, threading.Lock] = {}
_FFMPEG_EXE_CACHE: Optional[str] = None


def es_archivo_video(nombre_archivo: Optional[str], tipo: Optional[str] = None) -> bool:
    if tipo and str(tipo).strip().lower() == "video":
        return True
    if not nombre_archivo:
        return False
    return Path(str(nombre_archivo).strip()).suffix.lower() in VIDEO_EXTENSIONS


def _get_ffmpeg_exe() -> Optional[str]:
    global _FFMPEG_EXE_CACHE
    if _FFMPEG_EXE_CACHE:
        return _FFMPEG_EXE_CACHE
    try:
        import imageio_ffmpeg
        _FFMPEG_EXE_CACHE = imageio_ffmpeg.get_ffmpeg_exe()
        return _FFMPEG_EXE_CACHE
    except Exception:
        return None


def _get_file_lock(key: str) -> threading.Lock:
    with _LOCK_GUARD:
        lock = _FILE_LOCKS.get(key)
        if lock is None:
            lock = threading.Lock()
            _FILE_LOCKS[key] = lock
        return lock


def ruta_miniatura_video(nombre_archivo: str) -> Path:
    nombre_seguro = os.path.basename(nombre_archivo.strip())
    return THUMBS_DIR / f"{nombre_seguro}.webp"


def url_miniatura_video(nombre_archivo: Optional[str]) -> Optional[str]:
    """
    Retorna la URL estática directa si la miniatura WebP ya existe en caché,
    o el endpoint generador bajo demanda /api/thumb/video/<nombre> si falta.
    """
    if not nombre_archivo:
        return None
    nombre_seguro = os.path.basename(nombre_archivo.strip())
    if not nombre_seguro:
        return None
    quoted = urllib.parse.quote(nombre_seguro)
    thumb_path = THUMBS_DIR / f"{nombre_seguro}.webp"
    if thumb_path.exists() and thumb_path.stat().st_size > 0:
        return f"/imagenes/thumbs/{quoted}.webp"
    return f"/api/thumb/video/{quoted}"


def obtener_o_generar_miniatura_video(
    nombre_archivo: str,
    max_width: int = 440,
    quality: int = 75,
) -> Optional[Path]:
    """
    Obtiene la miniatura WebP en caché para un video en 'imagenes/destacados/'.
    Si no existe, extrae un solo fotograma con ffmpeg usando 1 hilo y concurrencia limitada.
    """
    nombre_seguro = os.path.basename((nombre_archivo or "").strip())
    if not nombre_seguro:
        return None

    video_path = DESTACADOS_DIR / nombre_seguro
    if not video_path.exists() or not video_path.is_file():
        return None

    thumb_path = THUMBS_DIR / f"{nombre_seguro}.webp"
    if thumb_path.exists() and thumb_path.stat().st_size > 0:
        return thumb_path

    exe = _get_ffmpeg_exe()
    if not exe:
        return None

    file_lock = _get_file_lock(nombre_seguro)
    with file_lock:
        if thumb_path.exists() and thumb_path.stat().st_size > 0:
            return thumb_path

        THUMBS_DIR.mkdir(parents=True, exist_ok=True)
        tmp_path = THUMBS_DIR / f".tmp_{nombre_seguro}.webp"

        with _FFMPEG_SEMAPHORE:
            for seek_pos in ("00:00:00.250", "00:00:00"):
                cmd = [
                    exe,
                    "-hide_banner",
                    "-loglevel", "error",
                    "-threads", "1",
                    "-ss", seek_pos,
                    "-i", str(video_path),
                    "-frames:v", "1",
                    "-vf", f"scale='min({max_width},iw)':-2:flags=fast_bilinear",
                    "-c:v", "libwebp",
                    "-quality", str(quality),
                    "-compression_level", "3",
                    "-y",
                    str(tmp_path),
                ]
                try:
                    creationflags = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
                    res = subprocess.run(
                        cmd,
                        capture_output=True,
                        timeout=12,
                        creationflags=creationflags,
                    )
                    if res.returncode == 0 and tmp_path.exists() and tmp_path.stat().st_size > 0:
                        os.replace(tmp_path, thumb_path)
                        return thumb_path
                except Exception:
                    pass
                finally:
                    if tmp_path.exists():
                        try:
                            tmp_path.unlink(missing_ok=True)
                        except Exception:
                            pass

    return None


def eliminar_miniatura_video(nombre_archivo: Optional[str]) -> bool:
    if not nombre_archivo:
        return False
    thumb_path = ruta_miniatura_video(nombre_archivo)
    if thumb_path.exists() and thumb_path.is_file():
        try:
            thumb_path.unlink(missing_ok=True)
            return True
        except Exception:
            return False
    return False
