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
    ".mp4", ".mkv", ".avi", ".mov", ".wmv", ".flv", ".webm"
}


async def guardar_imagen_destacado(archivo: UploadFile) -> str:
    """
    Recibe un UploadFile de FastAPI, genera su nombre único seguro y
    lo guarda físicamente en la carpeta 'imagenes/destacados/'.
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
            return True
        except Exception as e:
            print(f"❌ Error al eliminar archivo {ruta_archivo}: {e}")
            return False
    return False


async def guardar_imagen_personaje(archivo: UploadFile) -> str:
    """
    Recibe un UploadFile de FastAPI, genera su nombre único seguro y
    lo guarda físicamente en la carpeta 'imagenes/retratos/'.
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

    return nombre_unico


def eliminar_imagen_juego(nombre_archivo: Optional[str]) -> bool:
    """
    Elimina físicamente una imagen de juego de la carpeta 'imagenes/retratos/' si existe.
    Protege 'default.png' para que nunca sea eliminado.
    """
    return eliminar_imagen_personaje(nombre_archivo)

