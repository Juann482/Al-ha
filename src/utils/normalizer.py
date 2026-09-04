import os
import re
import uuid
import unicodedata
from typing import Optional


def limpiar_texto(texto: Optional[str]) -> str:
    """
    Limpia y estandariza el texto para que se guarde correctamente en MySQL:
    - CONSERVA las tildes y las eñes (á, é, í, ó, ú, ñ, Ñ, etc.).
    - Normaliza a la forma canónica compuesta (NFC) de Unicode para evitar que las tildes
      se separen en caracteres diacríticos extraños o se corrompan en la base de datos.
    - Remueve espacios sobrantes al inicio y final.
    """
    if texto is None:
        return ""

    texto_str = str(texto).strip()
    # NFC unifica 'n' + '~' en un único caracter 'ñ', y 'a' + '´' en 'á'
    return unicodedata.normalize("NFC", texto_str)


def normalizar_nombre_archivo(nombre_archivo: Optional[str]) -> str:
    """
    Normaliza el nombre físico de un archivo de imagen/video para el disco y la web:
    - Reemplaza tildes por letras simples (á -> a, ñ -> n) para evitar problemas de codificación en URLs y servidores.
    - Reemplaza espacios y caracteres conflictivos por guiones bajos (_).
    - Conserva únicamente caracteres alfanuméricos, guiones y la extensión en minúsculas.
    """
    if not nombre_archivo:
        return "archivo"

    nombre_limpio = os.path.basename(str(nombre_archivo).strip())
    base, extension = os.path.splitext(nombre_limpio)

    # Para archivos en disco: remover tildes y eñes
    descompuesto = unicodedata.normalize("NFKD", base)
    base_ascii = "".join(c for c in descompuesto if unicodedata.category(c) != "Mn")

    # Reemplazar cualquier caracter no seguro por _
    base_segura = re.sub(r"[^a-zA-Z0-9_\-]", "_", base_ascii).strip("_")
    if not base_segura:
        base_segura = "archivo"

    ext = extension.lower() if extension else ""
    return f"{base_segura}{ext}"


def generar_nombre_unico_archivo(nombre_archivo: str, prefijo: str = "archivo") -> str:
    """
    Genera un nombre de archivo seguro mezclando el nombre base limpio con un UUID corto.
    """
    if not nombre_archivo:
        return f"{prefijo}_{uuid.uuid4().hex[:8]}.png"

    archivo_seguro = normalizar_nombre_archivo(nombre_archivo)
    base, extension = os.path.splitext(archivo_seguro)
    ext = extension if extension else ".png"

    return f"{base}_{uuid.uuid4().hex[:8]}{ext}"
