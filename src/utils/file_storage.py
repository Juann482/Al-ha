import os
import shutil
from pathlib import Path
from typing import Optional
from fastapi import UploadFile, HTTPException
from src.utils.normalizer import generar_nombre_unico_archivo

# Ruta absoluta a la raíz del proyecto y a las carpetas de imágenes
BASE_DIR = Path(__file__).resolve().parent.parent.parent
DESTACADOS_DIR = BASE_DIR / "imagenes" / "destacados"
RETRATOS_DIR = BASE_DIR / "imagenes" / "retratos"

# Asegurar que las carpetas existan
DESTACADOS_DIR.mkdir(parents=True, exist_ok=True)
RETRATOS_DIR.mkdir(parents=True, exist_ok=True)

EXTENSIONES_PERMITIDAS = {
    ".png", ".jpg", ".jpeg", ".webp", ".gif", 
    ".bmp", ".tiff", ".tif", ".avif", ".heic", ".heif", ".jfif",
    ".mp4", ".mkv", ".avi", ".mov", ".wmv", ".flv", ".webm", ".ogv", ".ogg"
}

FORMATOS_IMAGEN_CONVERTIBLES = {
    ".png", ".jpg", ".jpeg", ".bmp", ".tiff", ".tif", ".avif", ".heic", ".heif", ".jfif"
}


def optimizar_y_convertir_imagen_a_webp(origen_path: Path, calidad: int = 86) -> Path:
    """
    Convierte imágenes pesadas o en formatos no nativos (PNG, JPG, JPEG, BMP, TIFF, AVIF, HEIC, JFIF)
    automáticamente a WebP con compresión de alta calidad visual.
    Preserva transparencia (RGBA) si existe.
    Deja intactos los GIFs animados y los WebP ya optimizados.
    Retorna la nueva ruta del archivo .webp o la original si ocurre algún fallo.
    """
    ext = origen_path.suffix.lower()
    if ext in {".webp", ".gif"}:
        return origen_path

    destino_webp = origen_path.with_suffix(".webp")

    # 1. Intentar con Pillow (rápido, preserva perfiles y modo RGBA)
    try:
        from PIL import Image, ImageOps
        with Image.open(origen_path) as im:
            # Corregir orientación EXIF automática (fotos tomadas con móvil)
            try:
                im = ImageOps.exif_transpose(im)
            except Exception:
                pass

            # Si la imagen es paleta (P) o RGBA, mantener RGBA para preservar transparencia
            if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
                im = im.convert("RGBA")
            elif im.mode != "RGB":
                im = im.convert("RGB")

            im.save(destino_webp, "WEBP", quality=calidad, method=6)

        if destino_webp.exists() and destino_webp.stat().st_size > 0:
            try:
                origen_path.unlink(missing_ok=True)
            except Exception:
                pass
            return destino_webp
    except Exception as e_pil:
        # 2. Respaldo con FFMPEG si Pillow no soporta el formato (p.ej. HEIC/AVIF especial)
        try:
            import subprocess
            import imageio_ffmpeg
            exe = imageio_ffmpeg.get_ffmpeg_exe()
            cmd = [
                exe, "-y", "-i", str(origen_path),
                "-c:v", "libwebp", "-quality", str(calidad),
                str(destino_webp)
            ]
            res = subprocess.run(cmd, capture_output=True)
            if res.returncode == 0 and destino_webp.exists() and destino_webp.stat().st_size > 0:
                try:
                    origen_path.unlink(missing_ok=True)
                except Exception:
                    pass
                return destino_webp
        except Exception as e_ff:
            print(f"[IMAGE CONVERT WARNING] No se pudo convertir {origen_path} a WebP: {e_pil} / {e_ff}")

    return origen_path


def transcodificar_video_a_mp4(origen_path: Path) -> Path:
    """
    Transcodifica videos no nativos de navegadores (como OGV/OGG/AVI/FLV/WMV) a MP4
    con códec H.264 + AAC + faststart para máxima compatibilidad y fluidez instantánea.
    """
    try:
        import subprocess
        import imageio_ffmpeg
        exe = imageio_ffmpeg.get_ffmpeg_exe()
        destino_mp4 = origen_path.with_suffix(".mp4")
        cmd = [
            exe, "-y", "-i", str(origen_path),
            "-c:v", "libx264", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-movflags", "+faststart",
            str(destino_mp4)
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode == 0 and destino_mp4.exists():
            try:
                origen_path.unlink(missing_ok=True)
            except Exception:
                pass
            return destino_mp4
    except Exception as err:
        print(f"[TRANSCODE WARNING] No se pudo transcodificar {origen_path} a MP4: {err}")
    return origen_path


async def guardar_imagen_destacado(archivo: UploadFile) -> str:
    """
    Recibe un UploadFile de FastAPI, genera su nombre único seguro y
    lo guarda físicamente en la carpeta 'imagenes/destacados/'.
    Si el video es un formato como OGV/OGG, lo transcodifica automáticamente
    a MP4 optimizado para reproducción web nativa en todos los navegadores.
    Retorna el nombre final del archivo guardado.
    """
    if not archivo or not archivo.filename:
        raise HTTPException(status_code=400, detail="No se proporcionó ningún archivo.")

    extension = Path(archivo.filename).suffix.lower()
    if extension not in EXTENSIONES_PERMITIDAS:
        raise HTTPException(
            status_code=400,
            detail=f"Formato no permitido. Las extensiones válidas son: {', '.join(EXTENSIONES_PERMITIDAS)}"
        )

    nombre_unico = generar_nombre_unico_archivo(archivo.filename, prefijo="destacado")
    destino = DESTACADOS_DIR / nombre_unico

    try:
        with open(destino, "wb") as buffer:
            shutil.copyfileobj(archivo.file, buffer)
    except Exception as e:
        print(f"❌ Error al guardar imagen en {destino}: {e}")
        raise HTTPException(status_code=500, detail="Error interno al guardar la imagen en el servidor.")
    finally:
        await archivo.close()

    # 1. Si es OGV u otro formato no soportado de fábrica por Chrome/Edge, transcodificar a MP4
    if extension in {".ogv", ".ogg", ".avi", ".flv", ".wmv"}:
        destino = transcodificar_video_a_mp4(destino)
        nombre_unico = destino.name
    # 2. Si es imagen (PNG, JPG, BMP, TIFF, AVIF, HEIC, etc.), optimizar automáticamente a WebP
    elif extension in FORMATOS_IMAGEN_CONVERTIBLES:
        destino = optimizar_y_convertir_imagen_a_webp(destino)
        nombre_unico = destino.name

    return nombre_unico


def eliminar_imagen_destacado(nombre_archivo: Optional[str]) -> bool:
    """
    Elimina físicamente un archivo de la carpeta 'imagenes/destacados/' si existe.
    """
    if not nombre_archivo:
        return False

    nombre_seguro = os.path.basename(nombre_archivo)
    ruta_archivo = DESTACADOS_DIR / nombre_seguro

    if ruta_archivo.exists() and ruta_archivo.is_file():
        try:
            ruta_archivo.unlink()
            from src.utils.video_thumbs import eliminar_miniatura_video
            eliminar_miniatura_video(nombre_seguro)
            return True
        except Exception as e:
            print(f"❌ Error al eliminar archivo {ruta_archivo}: {e}")
            return False
    return False


async def guardar_imagen_personaje(archivo: UploadFile) -> str:
    """
    Recibe un UploadFile de FastAPI, genera su nombre único seguro y
    lo guarda físicamente en la carpeta 'imagenes/retratos/'.
    Convierte automáticamente imágenes a WebP optimizado.
    Retorna el nombre final del archivo guardado.
    """
    if not archivo or not archivo.filename:
        raise HTTPException(status_code=400, detail="No se proporcionó ningún archivo.")

    extension = Path(archivo.filename).suffix.lower()
    if extension not in EXTENSIONES_PERMITIDAS:
        raise HTTPException(
            status_code=400,
            detail=f"Formato no permitido. Las extensiones válidas son: {', '.join(EXTENSIONES_PERMITIDAS)}"
        )

    nombre_unico = generar_nombre_unico_archivo(archivo.filename, prefijo="personaje")
    destino = RETRATOS_DIR / nombre_unico

    try:
        with open(destino, "wb") as buffer:
            shutil.copyfileobj(archivo.file, buffer)
    except Exception as e:
        print(f"❌ Error al guardar imagen de personaje en {destino}: {e}")
        raise HTTPException(status_code=500, detail="Error interno al guardar la imagen en el servidor.")
    finally:
        await archivo.close()

    # Si es imagen convertible, optimizar a WebP
    if extension in FORMATOS_IMAGEN_CONVERTIBLES:
        destino = optimizar_y_convertir_imagen_a_webp(destino)
        nombre_unico = destino.name

    return nombre_unico


def eliminar_imagen_personaje(nombre_archivo: Optional[str]) -> bool:
    """
    Elimina físicamente un archivo de la carpeta 'imagenes/retratos/' si existe.
    Protege 'default.png' para que nunca sea eliminado.
    """
    if not nombre_archivo or nombre_archivo.strip().lower() == "default.png":
        return False

    nombre_seguro = os.path.basename(nombre_archivo)
    if nombre_seguro.lower() == "default.png":
        return False

    ruta_archivo = RETRATOS_DIR / nombre_seguro

    if ruta_archivo.exists() and ruta_archivo.is_file():
        try:
            ruta_archivo.unlink()
            return True
        except Exception as e:
            print(f"❌ Error al eliminar retrato {ruta_archivo}: {e}")
            return False
    return False


async def guardar_imagen_juego(archivo: UploadFile) -> str:
    """
    Recibe un UploadFile de FastAPI, genera su nombre único seguro y
    lo guarda físicamente en la carpeta 'imagenes/retratos/' (misma carpeta que personajes).
    Convierte automáticamente imágenes a WebP optimizado.
    Retorna el nombre final del archivo guardado.
    """
    if not archivo or not archivo.filename:
        raise HTTPException(status_code=400, detail="No se proporcionó ningún archivo de imagen para el juego.")

    extension = Path(archivo.filename).suffix.lower()
    if extension not in EXTENSIONES_PERMITIDAS:
        raise HTTPException(
            status_code=400,
            detail=f"Formato no permitido. Las extensiones válidas son: {', '.join(EXTENSIONES_PERMITIDAS)}"
        )

    nombre_unico = generar_nombre_unico_archivo(archivo.filename, prefijo="juego")
    destino = RETRATOS_DIR / nombre_unico

    try:
        with open(destino, "wb") as buffer:
            shutil.copyfileobj(archivo.file, buffer)
    except Exception as e:
        print(f"❌ Error al guardar imagen de juego en {destino}: {e}")
        raise HTTPException(status_code=500, detail="Error interno al guardar la imagen del juego en el servidor.")
    finally:
        await archivo.close()

    # Si es imagen convertible, optimizar a WebP
    if extension in FORMATOS_IMAGEN_CONVERTIBLES:
        destino = optimizar_y_convertir_imagen_a_webp(destino)
        nombre_unico = destino.name

    return nombre_unico


def eliminar_imagen_juego(nombre_archivo: Optional[str]) -> bool:
    """
    Elimina físicamente una imagen de juego de la carpeta 'imagenes/retratos/' si existe.
    Protege 'default.png' para que nunca sea eliminado.
    """
    return eliminar_imagen_personaje(nombre_archivo)

