from typing import Dict, Any, List, Union
from fastapi import HTTPException
from src.loaders import (
    CREATE_personaje_db,
    GET_personaje_db,
    GET_personaje_by_puesto_db,
    GETALL_personajes_db,
    GET_personajes_by_juego_id_db,
    UPDATE_personaje_db,
    DELETE_personaje_db,
    REORGANIZAR_PUESTOS_DB,
    GET_juego_db,
)
from src.schemas import PersonajeInput, PersonajeUpdate
from src.transformers.personaje_transformer import transform_personaje_input
from src.utils.file_storage import eliminar_imagen_personaje


def crear_personaje_service(
    datos: Union[PersonajeInput, Dict[str, Any]], 
    reorganizar_ranking: bool = True
) -> Dict[str, Any]:
    """
    Servicio para crear un nuevo personaje:
    - Normaliza datos, asigna default.png si falta y calcula total ponderado según los 3 valores.
    - Valida que juego_id exista.
    - El puesto se calcula según los valores y se reorganiza automáticamente el ranking en BD.
    - Recalcula automáticamente los puntos promedio del juego asociado.
    """
    raw_payload = datos.model_dump() if hasattr(datos, "model_dump") else dict(datos)
    payload = transform_personaje_input(raw_payload)

    # Validar existencia de juego_id
    juego_id = payload.get("juego_id")
    if not juego_id or not GET_juego_db(juego_id):
        raise HTTPException(
            status_code=400,
            detail=f"El juego asociado con id {juego_id} no existe en la base de datos."
        )

    # Asignar o validar puesto
    puesto = payload.get("puesto")
    if puesto is None or int(puesto) <= 0:
        todos = GETALL_personajes_db()
        max_p = max((int(p.get("puesto") or 0) for p in todos), default=0)
        payload["puesto"] = max_p + 1
    elif GET_personaje_by_puesto_db(int(puesto)):
        if reorganizar_ranking:
            todos = GETALL_personajes_db()
            max_p = max((int(p.get("puesto") or 0) for p in todos), default=0)
            payload["puesto"] = max_p + 1
        else:
            raise HTTPException(
                status_code=400,
                detail=f"El puesto {puesto} ya está ocupado por otro personaje."
            )

    nuevo_personaje = CREATE_personaje_db(payload)

    # Si se solicitó reorganizar puestos según puntuación
    if reorganizar_ranking:
        REORGANIZAR_PUESTOS_DB()
        nuevo_personaje = GET_personaje_db(nuevo_personaje["id"]) or nuevo_personaje

    # Recalcular puntos del juego asociado automáticamente
    from src.services.juegos import recalcular_puntos_juego_service
    recalcular_puntos_juego_service(juego_id)

    return nuevo_personaje


def obtener_personaje_por_id_service(personaje_id: int) -> Dict[str, Any]:
    """
    Servicio para consultar un personaje por su ID.
    """
    personaje = GET_personaje_db(personaje_id)
    if not personaje:
        raise HTTPException(status_code=404, detail=f"Personaje con id {personaje_id} no encontrado.")
    return personaje


def obtener_personaje_por_puesto_service(puesto: int) -> Dict[str, Any]:
    """
    Servicio para consultar un personaje por su puesto único.
    """
    personaje = GET_personaje_by_puesto_db(puesto)
    if not personaje:
        raise HTTPException(status_code=404, detail=f"No se encontró personaje en el puesto {puesto}.")
    return personaje


def obtener_todos_los_personajes_service() -> List[Dict[str, Any]]:
    """
    Servicio para listar todos los personajes.
    """
    return GETALL_personajes_db()


def obtener_personajes_por_juego_service(juego_id: int) -> List[Dict[str, Any]]:
    """
    Servicio para listar los personajes de un juego específico.
    """
    if not GET_juego_db(juego_id):
        raise HTTPException(status_code=404, detail=f"El juego con id {juego_id} no existe.")

    return GET_personajes_by_juego_id_db(juego_id)


def actualizar_personaje_service(personaje_id: int, datos: Union[PersonajeUpdate, Dict[str, Any]]) -> Dict[str, Any]:
    """
    Servicio para actualizar los datos de un personaje existente y actualizar puntos del juego.
    """
    personaje_actual = GET_personaje_db(personaje_id)
    if not personaje_actual:
        raise HTTPException(status_code=404, detail=f"Personaje con id {personaje_id} no encontrado.")

    payload = datos.model_dump(exclude_unset=True) if hasattr(datos, "model_dump") else {
        k: v for k, v in datos.items() if v is not None
    }

    # Si se actualizan valor1, valor2 o valor3, recalcular el total
    valores_modificados = any(k in payload for k in ("valor1", "valor2", "valor3"))
    if valores_modificados:
        from src.transformers.personaje_transformer import calcular_total_personaje
        v1 = payload.get("valor1", personaje_actual.get("valor1", 0))
        v2 = payload.get("valor2", personaje_actual.get("valor2", 0))
        v3 = payload.get("valor3", personaje_actual.get("valor3", 0))
        payload["total"] = calcular_total_personaje(v1, v2, v3)

    # Si se actualiza el juego_id, validar que exista
    nuevo_juego_id = payload.get("juego_id")
    if nuevo_juego_id and not GET_juego_db(nuevo_juego_id):
        raise HTTPException(
            status_code=400,
            detail=f"El nuevo juego con id {nuevo_juego_id} no existe."
        )

    # Si se actualiza el puesto manualmente y no se modificaron valores, validar que no esté ocupado
    if "puesto" in payload and payload["puesto"] != personaje_actual["puesto"] and not valores_modificados:
        personaje_en_puesto = GET_personaje_by_puesto_db(payload["puesto"])
        if personaje_en_puesto and personaje_en_puesto["id"] != personaje_id:
            raise HTTPException(
                status_code=400,
                detail=f"El puesto {payload['puesto']} ya está ocupado por otro personaje."
            )

    personaje_actualizado = UPDATE_personaje_db(personaje_id, payload)

    # Si los valores fueron actualizados, reorganizar automáticamente los puestos de todos según el nuevo puntaje
    if valores_modificados:
        REORGANIZAR_PUESTOS_DB()
        personaje_actualizado = GET_personaje_db(personaje_id) or personaje_actualizado

    # Recalcular puntos del juego (o de ambos si cambió de juego)
    from src.services.juegos import recalcular_puntos_juego_service
    juego_original_id = personaje_actual.get("juego_id")
    if juego_original_id:
        recalcular_puntos_juego_service(juego_original_id)
    if nuevo_juego_id and nuevo_juego_id != juego_original_id:
        recalcular_puntos_juego_service(nuevo_juego_id)

    return personaje_actualizado


def eliminar_personaje_service(personaje_id: int, borrar_imagen_disco: bool = True) -> Dict[str, str]:
    """
    Servicio para eliminar un personaje por su ID, eliminando sus momentos destacados,
    su imagen en disco, recalculando los puntos de su juego y reorganizando los puestos.
    """
    personaje_actual = GET_personaje_db(personaje_id)
    if not personaje_actual:
        raise HTTPException(status_code=404, detail=f"Personaje con id {personaje_id} no encontrado.")

    # 1. Eliminar momentos destacados asociados para evitar fallos de integridad referencial
    try:
        from src.loaders.destacado_loader import GET_destacados_by_personaje_id_db
        from src.services.destacado import eliminar_destacado_service
        destacados = GET_destacados_by_personaje_id_db(personaje_id)
        for dest in destacados:
            eliminar_destacado_service(dest["id"], borrar_archivo_disco=borrar_imagen_disco)
    except Exception as e:
        print(f"⚠️ Error limpiando destacados del personaje {personaje_id}: {e}")

    # 2. Borrar imagen física si no es la por defecto
    if borrar_imagen_disco and personaje_actual.get("imagen"):
        eliminar_imagen_personaje(personaje_actual["imagen"])

    # 3. Eliminar de la base de datos
    DELETE_personaje_db(personaje_id)

    # 4. Recalcular puntos del juego asociado
    juego_id = personaje_actual.get("juego_id")
    if juego_id:
        try:
            from src.services.juegos import recalcular_puntos_juego_service
            recalcular_puntos_juego_service(juego_id)
        except Exception as e:
            print(f"⚠️ Error recalculando puntos del juego {juego_id}: {e}")

    # 5. Reorganizar puestos en la BD para que no queden huecos
    try:
        REORGANIZAR_PUESTOS_DB()
    except Exception as e:
        print(f"⚠️ Error reorganizando puestos tras eliminar personaje {personaje_id}: {e}")

    return {"mensaje": f"Personaje con id {personaje_id} eliminado exitosamente."}


def reorganizar_puestos_personajes_service() -> Dict[str, Any]:
    """
    Reorganiza y sincroniza en la base de datos los puestos de todos los personajes (1 a N)
    de forma secuencial y sin huecos, ordenados por total descendente.
    """
    total_actualizados = REORGANIZAR_PUESTOS_DB()
    return {
        "exito": True,
        "mensaje": f"Se reorganizaron los puestos de {total_actualizados} personajes correctamente (1 a {total_actualizados}).",
        "total_personajes": total_actualizados,
    }


def obtener_metricas_puestos_personajes_service() -> Dict[str, Any]:
    """
    Retorna el conteo de personajes clasificados por puesto/medalla:
    - Puesto dorado (>= 80 pts)
    - Puesto plateado (>= 60 y < 80 pts)
    - Puesto bronce (>= 40 y < 60 pts)
    - Total de personajes
    """
    from database import GET_DB_CONNECTION
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT 
                        COUNT(*) as total_personajes,
                        COALESCE(SUM(CASE WHEN total >= 80 THEN 1 ELSE 0 END), 0) as puesto_dorado,
                        COALESCE(SUM(CASE WHEN total >= 60 AND total < 80 THEN 1 ELSE 0 END), 0) as puesto_plateado,
                        COALESCE(SUM(CASE WHEN total >= 40 AND total < 60 THEN 1 ELSE 0 END), 0) as puesto_bronce
                    FROM personaje
                """)
                fila = cur.fetchone() or {}
                total = int(fila.get("total_personajes") or 0)
                dorado = int(fila.get("puesto_dorado") or 0)
                plateado = int(fila.get("puesto_plateado") or 0)
                bronce = int(fila.get("puesto_bronce") or 0)

                pct_dorado = round((dorado / total) * 100, 1) if total > 0 else 0.0
                pct_plateado = round((plateado / total) * 100, 1) if total > 0 else 0.0
                pct_bronce = round((bronce / total) * 100, 1) if total > 0 else 0.0

                return {
                    "total_personajes": total,
                    "puesto_dorado": dorado,
                    "puesto_plateado": plateado,
                    "puesto_bronce": bronce,
                    "pct_dorado": pct_dorado,
                    "pct_plateado": pct_plateado,
                    "pct_bronce": pct_bronce,
                }
    except Exception as e:
        print(f"❌ Error al consultar métricas de puestos de personajes: {e}")
        return {
            "total_personajes": 0,
            "puesto_dorado": 0,
            "puesto_plateado": 0,
            "puesto_bronce": 0,
            "pct_dorado": 0.0,
            "pct_plateado": 0.0,
            "pct_bronce": 0.0,
        }

