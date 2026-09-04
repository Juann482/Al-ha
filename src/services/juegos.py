from typing import Dict, Any, List, Union
from fastapi import HTTPException
from src.loaders import (
    CREATE_juego_db,
    GET_juego_db,
    GETALL_juegos_db,
    GET_juegos_by_correo_id_db,
    UPDATE_juego_db,
    DELETE_juego_db,
    GET_correo_db,
)
from src.schemas import JuegoInput, JuegoUpdate


def crear_juego_service(datos: Union[JuegoInput, Dict[str, Any]]) -> Dict[str, Any]:
    """
    Servicio para crear un nuevo juego verificando la existencia del correo_id.
    """
    payload = datos.model_dump() if hasattr(datos, "model_dump") else dict(datos)

    correo_id = payload.get("correo_id")
    if not correo_id or not GET_correo_db(correo_id):
        raise HTTPException(
            status_code=400,
            detail=f"El correo asociado con id {correo_id} no existe en la base de datos."
        )

    return CREATE_juego_db(payload)


def obtener_juego_por_id_service(juego_id: int) -> Dict[str, Any]:
    """
    Servicio para consultar un juego por su ID.
    """
    juego = GET_juego_db(juego_id)
    if not juego:
        raise HTTPException(status_code=404, detail=f"Juego con id {juego_id} no encontrado.")
    return juego


def obtener_todos_los_juegos_service() -> List[Dict[str, Any]]:
    """
    Servicio para consultar todos los juegos.
    """
    return GETALL_juegos_db()


def obtener_juegos_por_correo_service(correo_id: int) -> List[Dict[str, Any]]:
    """
    Servicio para listar los juegos de un usuario específico por su correo_id.
    """
    if not GET_correo_db(correo_id):
        raise HTTPException(status_code=404, detail=f"El correo con id {correo_id} no existe.")

    return GET_juegos_by_correo_id_db(correo_id)


def actualizar_juego_service(juego_id: int, datos: Union[JuegoUpdate, Dict[str, Any]]) -> Dict[str, Any]:
    """
    Servicio para actualizar un juego existente.
    """
    juego_actual = GET_juego_db(juego_id)
    if not juego_actual:
        raise HTTPException(status_code=404, detail=f"Juego con id {juego_id} no encontrado.")

    payload = datos.model_dump(exclude_unset=True) if hasattr(datos, "model_dump") else {
        k: v for k, v in datos.items() if v is not None
    }

    # Si se actualiza el correo_id, validar que el nuevo correo exista
    if "correo_id" in payload and payload["correo_id"]:
        if not GET_correo_db(payload["correo_id"]):
            raise HTTPException(
                status_code=400,
                detail=f"El nuevo correo con id {payload['correo_id']} no existe."
            )

    return UPDATE_juego_db(juego_id, payload)


def eliminar_juego_service(juego_id: int) -> Dict[str, str]:
    """
    Servicio para eliminar un juego por su ID.
    """
    juego_actual = GET_juego_db(juego_id)
    if not juego_actual:
        raise HTTPException(status_code=404, detail=f"Juego con id {juego_id} no encontrado.")

    DELETE_juego_db(juego_id)
    return {"mensaje": f"Juego con id {juego_id} eliminado exitosamente."}


def recalcular_puntos_juego_service(juego_id: int) -> float:
    """
    Recalcula los puntos del juego promediando los totales de sus personajes
    y actualiza el campo 'puntos' en la base de datos.
    """
    from src.loaders import GET_personajes_by_juego_id_db
    from src.transformers.juegos_transformer import calcular_puntos_juego

    juego_actual = GET_juego_db(juego_id)
    if not juego_actual:
        raise HTTPException(status_code=404, detail=f"Juego con id {juego_id} no encontrado.")

    personajes = GET_personajes_by_juego_id_db(juego_id)
    nuevos_puntos = calcular_puntos_juego(personajes)

    UPDATE_juego_db(juego_id, {"puntos": nuevos_puntos})
    return nuevos_puntos

