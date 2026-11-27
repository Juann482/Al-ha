from typing import Dict, Any, List, Optional
from datetime import datetime
from src.utils.normalizer import limpiar_texto, generar_nombre_unico_archivo, normalizar_nombre_archivo


def calcular_puntos_juego(personajes: List[Dict[str, Any]]) -> float:
    """
    Calcula los puntos de un juego a partir del promedio del total de sus personajes:
    (Suma de los totales de todos los personajes) / (Cantidad de personajes).
    
    Si no hay personajes asociados, retorna 0.0.
    El resultado se normaliza a 2 dígitos decimales.
    """
    if not personajes:
        return 0.0

    totales: List[float] = []
    for p in personajes:
        if "total" in p and p["total"] is not None:
            totales.append(float(p["total"]))
        elif "valor1" in p and "valor2" in p and "valor3" in p:
            # Si no tiene 'total' precalculado, calcularlo con los 3 valores ponderados (20%, 35%, 45%)
            from src.transformers.personaje_transformer import calcular_total_personaje
            totales.append(calcular_total_personaje(p["valor1"], p["valor2"], p["valor3"]))
        else:
            totales.append(0.0)

    if not totales:
        return 0.0

    promedio = sum(totales) / len(totales)
    return round(promedio, 2)


def generar_nombre_imagen_juego(nombre_archivo: str) -> str:
    """
    Genera un nombre de archivo seguro y único para imágenes de juegos.
    """
    return generar_nombre_unico_archivo(nombre_archivo, prefijo="juego")


def transform_juego_input(
    datos: Dict[str, Any],
    renombrar_imagen: bool = False,
    personajes: Optional[List[Dict[str, Any]]] = None
) -> Dict[str, Any]:
    """
    Normaliza los datos de entrada de un juego antes de almacenarlo:
    - Conserva tildes y eñes en el nombre y puesto con codificación limpia NFC UTF-8.
    - Si se pasan personajes, calcula automáticamente los 'puntos' como el promedio de sus totales.
    - Normaliza el nombre del archivo de imagen para el sistema de archivos.
    - Limpia enlaces y formatea números.
    """
    imagen = str(datos.get("imagen", "")).strip()
    if imagen:
        if renombrar_imagen:
            imagen = generar_nombre_imagen_juego(imagen)
        else:
            imagen = normalizar_nombre_archivo(imagen)

    # Si se proporcionan personajes, los puntos se derivan de su promedio
    if personajes is not None:
        puntos = calcular_puntos_juego(personajes)
    else:
        puntos = round(float(datos.get("puntos", 0.0)), 2)

    resultado: Dict[str, Any] = {
        "nombre": limpiar_texto(datos.get("nombre")),
        "puesto": limpiar_texto(datos.get("puesto")),
        "calificacion": round(float(datos.get("calificacion", 0.0)), 2),
        "enlaceAlbum": str(datos.get("enlaceAlbum", "")).strip(),
        "enlaceDrive": str(datos.get("enlaceDrive", "")).strip(),
        "imagen": imagen,
        "correo_id": int(datos["correo_id"]) if datos.get("correo_id") is not None else None,
        "vJugados": int(datos.get("vJugados", 0)),
        "puntos": puntos,
        "estado": limpiar_texto(datos.get("estado")) if datos.get("estado") else "en proceso",
        "calidad": max(0, min(100, int(datos.get("calidad", 80) if datos.get("calidad") is not None else 80))),
    }

    if "id" in datos and datos["id"] is not None:
        resultado["id"] = int(datos["id"])

    return resultado


def transform_juego(
    juego: Optional[Dict[str, Any]],
    personajes: Optional[List[Dict[str, Any]]] = None,
    ruta_base: str = "/imagenes/retratos/"
) -> Optional[Dict[str, Any]]:
    """
    Transforma un registro de juego para la respuesta de la API.
    Si se suministran sus personajes, calcula dinámicamente sus puntos promedio
    y agrega la cantidad de personajes asociados.
    La imagen apunta a /imagenes/retratos/.
    """
    if not juego:
        return None

    nombre_imagen = str(juego.get("imagen", "")).strip()
    url_imagen = f"{ruta_base.rstrip('/')}/{nombre_imagen}" if nombre_imagen else None

    fecha_reg = juego.get("fechaRegistro")
    if isinstance(fecha_reg, datetime):
        fecha_reg = fecha_reg.isoformat()

    # Si vienen personajes, calculamos los puntos en base a ellos
    if personajes is not None:
        puntos = calcular_puntos_juego(personajes)
        cantidad_personajes = len(personajes)
    else:
        puntos = round(float(juego.get("puntos", 0.0)), 2)
        cantidad_personajes = None

    resultado = {
        "id": int(juego["id"]) if juego.get("id") is not None else None,
        "nombre": limpiar_texto(juego.get("nombre")),
        "puesto": limpiar_texto(juego.get("puesto")),
        "calificacion": round(float(juego.get("calificacion", 0.0)), 2),
        "enlaceAlbum": juego.get("enlaceAlbum"),
        "enlaceDrive": juego.get("enlaceDrive"),
        "imagen": nombre_imagen,
        "imagen_url": url_imagen,
        "correo_id": int(juego["correo_id"]) if juego.get("correo_id") is not None else None,
        "vJugados": int(juego.get("vJugados", 0)),
        "puntos": puntos,
        "estado": juego.get("estado") or "en proceso",
        "calidad": int(juego.get("calidad") if juego.get("calidad") is not None else 80),
        "fechaRegistro": fecha_reg,
    }

    if cantidad_personajes is not None:
        resultado["cantidad_personajes"] = cantidad_personajes

    return resultado


def transform_juegos(
    juegos: List[Dict[str, Any]],
    ruta_base: str = "/imagenes/retratos/"
) -> List[Dict[str, Any]]:
    """
    Transforma una lista completa de juegos para la API.
    """
    if not juegos:
        return []
    return [transform_juego(j, ruta_base=ruta_base) for j in juegos if j is not None]
