from typing import Dict, Any, List, Optional
from src.utils.normalizer import limpiar_texto, generar_nombre_unico_archivo, normalizar_nombre_archivo
from src.utils.video_thumbs import es_archivo_video, url_miniatura_video


def generar_nombre_imagen_destacado(nombre_archivo: str) -> str:
    """
    Genera un nombre de archivo seguro y único para imágenes en 'imagenes/destacados/'.
    """
    return generar_nombre_unico_archivo(nombre_archivo, prefijo="destacado")


def transform_destacado_input(
    datos: Dict[str, Any],
    renombrar_imagen: bool = True
) -> Dict[str, Any]:
    """
    Prepara y normaliza los datos de entrada de un destacado:
    - Conserva tildes y eñes en 'categoria' y 'tipo'.
    - Genera o normaliza el nombre de archivo seguro para la imagen.
    """
    imagen = str(datos.get("imagen", "")).strip()

    if imagen:
        if renombrar_imagen:
            imagen = generar_nombre_imagen_destacado(imagen)
        else:
            imagen = normalizar_nombre_archivo(imagen)

    resultado: Dict[str, Any] = {
        "categoria": limpiar_texto(datos.get("categoria")),
        "imagen": imagen,
        "tipo": limpiar_texto(datos.get("tipo")),
        "personaje_id": int(datos["personaje_id"]) if datos.get("personaje_id") is not None else None,
    }

    if "id" in datos and datos["id"] is not None:
        resultado["id"] = int(datos["id"])

    return resultado


def transform_destacado(
    destacado: Optional[Dict[str, Any]],
    ruta_base: str = "/imagenes/destacados/"
) -> Optional[Dict[str, Any]]:
    """
    Transforma un registro de destacado de la base de datos para la respuesta de la API.
    """
    if not destacado:
        return None

    nombre_imagen = str(destacado.get("imagen", "")).strip()
    url_imagen = f"{ruta_base.rstrip('/')}/{nombre_imagen}" if nombre_imagen else None
    tipo_limpio = limpiar_texto(destacado.get("tipo"))
    is_vid = es_archivo_video(nombre_imagen, tipo_limpio)
    thumb_url = (url_miniatura_video(nombre_imagen) or url_imagen) if (is_vid and nombre_imagen) else url_imagen

    return {
        "id": int(destacado["id"]) if destacado.get("id") is not None else None,
        "categoria": limpiar_texto(destacado.get("categoria")),
        "imagen": nombre_imagen,
        "imagen_url": url_imagen,
        "thumbnail_url": thumb_url,
        "tipo": tipo_limpio,
        "personaje_id": int(destacado["personaje_id"]) if destacado.get("personaje_id") is not None else None,
    }


def transform_destacados(
    destacados: List[Dict[str, Any]],
    ruta_base: str = "/imagenes/destacados/"
) -> List[Dict[str, Any]]:
    """
    Transforma una lista completa de destacados de la base de datos.
    """
    if not destacados:
        return []
    return [transform_destacado(d, ruta_base=ruta_base) for d in destacados if d is not None]
