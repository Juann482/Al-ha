from typing import Dict, Any, List, Optional, Union
from src.utils.normalizer import limpiar_texto, generar_nombre_unico_archivo, normalizar_nombre_archivo

# Ponderación porcentual
PESO_VALOR1 = 0.20  # 20%
PESO_VALOR2 = 0.35  # 35%
PESO_VALOR3 = 0.45  # 45%


def calcular_total_personaje(
    valor1: Union[int, float],
    valor2: Union[int, float],
    valor3: Union[int, float]
) -> float:
    """
    Calcula el total ponderado de los 3 valores:
    - valor1: 20%
    - valor2: 35%
    - valor3: 45%
    Normaliza el resultado redondeando a los primeros 2 dígitos decimales.
    """
    v1 = float(valor1 or 0)
    v2 = float(valor2 or 0)
    v3 = float(valor3 or 0)

    total_calculado = (v1 * PESO_VALOR1) + (v2 * PESO_VALOR2) + (v3 * PESO_VALOR3)
    return round(total_calculado, 2)


def generar_nombre_imagen_personaje(nombre_archivo: str) -> str:
    """
    Genera un nombre de archivo seguro y único para imágenes en 'imagenes/retratos/'.
    """
    return generar_nombre_unico_archivo(nombre_archivo, prefijo="personaje")


def asignar_puestos_personajes(
    personajes: List[Dict[str, Any]]
) -> List[Dict[str, Any]]:
    """
    Recibe una lista de personajes, calcula sus totales si faltan,
    los ordena de mayor a menor total (con desempate por valor3, valor2, valor1)
    y asigna puestos secuenciales únicos (1, 2, 3, ...) garantizando que NO se repitan.
    """
    if not personajes:
        return []

    lista_procesada = []
    for p in personajes:
        item = dict(p)
        if "total" not in item or item["total"] is None:
            item["total"] = calcular_total_personaje(
                item.get("valor1", 0),
                item.get("valor2", 0),
                item.get("valor3", 0)
            )
        else:
            item["total"] = round(float(item["total"]), 2)
        lista_procesada.append(item)

    # Ordenar de mayor a menor por total y valores ponderados
    lista_procesada.sort(
        key=lambda p: (
            p.get("total", 0.0),
            float(p.get("valor3", 0)),
            float(p.get("valor2", 0)),
            float(p.get("valor1", 0)),
        ),
        reverse=True
    )

    # Asignar puestos consecutivos únicos partiendo de 1
    for index, personaje in enumerate(lista_procesada, start=1):
        personaje["puesto"] = index

    return lista_procesada


# Imagen por defecto si no se proporciona ninguna
IMAGEN_DEFAULT_PERSONAJE = "default.png"


def transform_personaje_input(
    datos: Dict[str, Any],
    renombrar_imagen: bool = False
) -> Dict[str, Any]:
    """
    Normaliza y valida los datos de un personaje antes de guardarlo en la base de datos:
    - CONSERVA las tildes y eñes correctamente con codificación NFC UTF-8.
    - Asigna 'default.png' si no se proporciona ninguna imagen.
    - Calcula automáticamente el campo 'total' (20% v1 + 35% v2 + 45% v3) a 2 decimales.
    - Normaliza el nombre del archivo de imagen para evitar errores de ruta en disco/web.
    """
    v1 = int(datos.get("valor1", 0))
    v2 = int(datos.get("valor2", 0))
    v3 = int(datos.get("valor3", 0))

    total = calcular_total_personaje(v1, v2, v3)

    imagen_recibida = str(datos.get("imagen", "")).strip()
    if not imagen_recibida or imagen_recibida.lower() in ("none", "null", ""):
        imagen = IMAGEN_DEFAULT_PERSONAJE
    elif imagen_recibida == IMAGEN_DEFAULT_PERSONAJE:
        imagen = IMAGEN_DEFAULT_PERSONAJE
    else:
        if renombrar_imagen:
            imagen = generar_nombre_imagen_personaje(imagen_recibida)
        else:
            imagen = normalizar_nombre_archivo(imagen_recibida)

    resultado: Dict[str, Any] = {
        "nombre": limpiar_texto(datos.get("nombre")),
        "cabello": limpiar_texto(datos.get("cabello")),
        "caracteristica": limpiar_texto(datos.get("caracteristica")),
        "cuerpo": limpiar_texto(datos.get("cuerpo")),
        "piel": limpiar_texto(datos.get("piel")),
        "sex": limpiar_texto(datos.get("sex")),
        "tamCulo": limpiar_texto(datos.get("tamCulo")),
        "tamTetas": limpiar_texto(datos.get("tamTetas")),
        "tamano": limpiar_texto(datos.get("tamano")),
        "imagen": imagen,
        "puesto": int(datos["puesto"]) if (datos.get("puesto") is not None and str(datos.get("puesto")).strip() not in ("", "None")) else None,
        "total": total,
        "valor1": v1,
        "valor2": v2,
        "valor3": v3,
        "juego_id": int(datos["juego_id"]) if datos.get("juego_id") is not None else None,
    }

    if "id" in datos and datos["id"] is not None:
        resultado["id"] = int(datos["id"])

    return resultado


def transform_personaje(
    personaje: Optional[Dict[str, Any]],
    ruta_base: str = "/imagenes/retratos/",
    logros_dict: Optional[Dict[int, Any]] = None,
    cargar_logros: bool = True,
) -> Optional[Dict[str, Any]]:
    """
    Transforma un registro de personaje para la respuesta de la API:
    - Conserva tildes y eñes en los campos de texto.
    - Asegura que el total esté normalizado a 2 decimales float.
    - Añade la URL pública de la imagen (imagen_url), usando default.png si está vacía.
    """
    if not personaje:
        return None

    raw_img = str(personaje.get("imagen") or "").strip()
    nombre_imagen = raw_img if raw_img and raw_img.lower() not in ("none", "null") else IMAGEN_DEFAULT_PERSONAJE
    url_imagen = f"{ruta_base.rstrip('/')}/{nombre_imagen}"

    total_val = float(personaje.get("total", 0.0))

    res = {
        "id": int(personaje["id"]) if personaje.get("id") is not None else None,
        "nombre": limpiar_texto(personaje.get("nombre")),
        "puesto": int(personaje["puesto"]) if personaje.get("puesto") is not None else None,
        "total": round(total_val, 2),
        "valor1": int(personaje.get("valor1", 0)),
        "valor2": int(personaje.get("valor2", 0)),
        "valor3": int(personaje.get("valor3", 0)),
        "cabello": limpiar_texto(personaje.get("cabello")),
        "caracteristica": limpiar_texto(personaje.get("caracteristica")),
        "cuerpo": limpiar_texto(personaje.get("cuerpo")),
        "piel": limpiar_texto(personaje.get("piel")),
        "sex": limpiar_texto(personaje.get("sex")),
        "tamCulo": limpiar_texto(personaje.get("tamCulo")),
        "tamTetas": limpiar_texto(personaje.get("tamTetas")),
        "tamano": limpiar_texto(personaje.get("tamano")),
        "imagen": nombre_imagen,
        "imagen_url": url_imagen,
        "juego_id": int(personaje["juego_id"]) if personaje.get("juego_id") is not None else None,
        "juego_nombre": limpiar_texto(personaje.get("juego_nombre")) if personaje.get("juego_nombre") else "Sin juego asignado",
    }

    if "ascenso" in personaje:
        res["ascenso"] = personaje["ascenso"]

    if cargar_logros and res.get("id"):
        if logros_dict is not None:
            res["logros_semanales"] = logros_dict.get(res["id"])
        else:
            try:
                from src.services.logros_service import obtener_logro_personaje
                res["logros_semanales"] = obtener_logro_personaje(res["id"])
            except Exception:
                pass

    return res


def transform_personajes(
    personajes: List[Dict[str, Any]],
    recalcular_puestos: bool = False,
    ruta_base: str = "/imagenes/retratos/",
    incluir_logros: bool = True,
) -> List[Dict[str, Any]]:
    """
    Transforma una lista de personajes para la API.
    Si recalcular_puestos=True, ordena de mayor a menor y asigna puestos únicos (1..N).
    Carga todos los logros en una sola consulta por lotes para máximo rendimiento.
    """
    if not personajes:
        return []

    lista = asignar_puestos_personajes(personajes) if recalcular_puestos else personajes

    logros_dict = None
    if incluir_logros:
        try:
            from src.services.logros_service import obtener_logros_todos_los_personajes
            logros_dict = obtener_logros_todos_los_personajes()
        except Exception:
            logros_dict = {}

    return [
        transform_personaje(p, ruta_base=ruta_base, logros_dict=logros_dict, cargar_logros=incluir_logros)
        for p in lista if p is not None
    ]
