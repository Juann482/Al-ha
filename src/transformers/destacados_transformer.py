import os
import re
import uuid
from typing import Dict, Any, List, Optional


def generar_nombre_imagen_destacado(nombre_archivo: str) -> str:
    """
    Mezcla el nombre base del archivo de imagen con un código identificador único (UUID).
    Evita sobreescritura de archivos si se suben imágenes con el mismo nombre.
    
    Ejemplo:
        'portada.png' -> 'portada_a8f3b1c2.png'
        'mi foto (1).jpeg' -> 'mi_foto__1__4c9d7e10.jpeg'
    """
    if not nombre_archivo:
        return f"destacado_{uuid.uuid4().hex[:8]}.png"

    # Extraer el nombre base y su extensión
    nombre_limpio = os.path.basename(nombre_archivo)
    base, extension = os.path.splitext(nombre_limpio)

    # Limpiar caracteres conflictivos o espacios
    base_segura = re.sub(r"[^a-zA-Z0-9_\-]", "_", base).strip("_")
    if not base_segura:
        base_segura = "destacado"

    # Generar código identificador único (8 caracteres hexadecimales)
    codigo_identificador = uuid.uuid4().hex[:8]

    # Normalizar extensión
    ext = extension.lower() if extension else ".png"

    return f"{base_segura}_{codigo_identificador}{ext}"


def transform_destacado_input(
    datos: Dict[str, Any],
    renombrar_imagen: bool = True
) -> Dict[str, Any]:
    """
    Prepara y normaliza los datos de entrada de un destacado antes de almacenarlos.
    Si renombrar_imagen=True, transforma el nombre de la imagen anexando el código identificador único.
    """
    imagen = str(datos.get("imagen", "")).strip()

    if renombrar_imagen and imagen:
        imagen = generar_nombre_imagen_destacado(imagen)

    resultado: Dict[str, Any] = {
        "categoria": str(datos.get("categoria", "")).strip(),
        "imagen": imagen,
        "tipo": str(datos.get("tipo", "")).strip(),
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
    Incluye tanto el nombre de la imagen como la ruta relativa construida.
    """
    if not destacado:
        return None

    nombre_imagen = str(destacado.get("imagen", "")).strip()
    url_imagen = f"{ruta_base.rstrip('/')}/{nombre_imagen}" if nombre_imagen else None

    return {
        "id": int(destacado["id"]) if destacado.get("id") is not None else None,
        "categoria": destacado.get("categoria"),
        "imagen": nombre_imagen,
        "imagen_url": url_imagen,
        "tipo": destacado.get("tipo"),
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
