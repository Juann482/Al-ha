import os
import shutil
from pathlib import Path
from typing import Optional
from fastapi import UploadFile, HTTPException
from src.transformers.destacados_transformer import generar_nombre_imagen_destacado

# Ruta absoluta a la raíz del proyecto y a las carpetas de imágenes
BASE_DIR = Path(__file__).resolve().parent.parent.parent
DESTACADOS_DIR = BASE_DIR / "imagenes" / "destacados"
RETRATOS_DIR = BASE_DIR / "imagenes" / "retratos"

# Asegurar que las carpetas existan
DESTACADOS_DIR.mkdir(parents=True, exist_ok=True)
RETRATOS_DIR.mkdir(parents=True, exist_ok=True)

EXTENSIONES_PERMITIDAS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".mkv", ".avi", ".mov", ".wmv", ".flv", ".webm"}


async def guardar_imagen_destacado(archivo: UploadFile) -> str:
    """
    Recibe un UploadFile de FastAPI, genera su nombre único mezclado y
    lo guarda físicamente en la carpeta 'imagenes/destacados/'.
    Retorna el nombre final del archivo guardado.
    """
    if not archivo or not archivo.filename:
        raise HTTPException(status_code=400, detail="No se proporcionó ningún archivo de imagen.")

    # Validar extensión
    extension = Path(archivo.filename).suffix.lower()
    if extension not in EXTENSIONES_PERMITIDAS:
        raise HTTPException(
            status_code=400,
            detail=f"Formato no permitido. Las extensiones válidas son: {', '.join(EXTENSIONES_PERMITIDAS)}"
        )

    # 1. Generar el nombre único con el transformador
    nombre_unico = generar_nombre_imagen_destacado(archivo.filename)
    destino = DESTACADOS_DIR / nombre_unico

    # 2. Guardar físicamente en el disco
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
    Elimina físicamente una imagen de la carpeta 'imagenes/destacados/' si existe.
    Útil al borrar un destacado o al reemplazar su imagen.
    """
    if not nombre_archivo:
        return False

    # Tomar solo el nombre base para prevenir ataques de path traversal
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
