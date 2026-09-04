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
    GET_juego_db,
)
from src.schemas import PersonajeInput, PersonajeUpdate


def crear_personaje_service(datos: Union[PersonajeInput, Dict[str, Any]]) -> Dict[str, Any]:
    """
    Servicio para crear un nuevo personaje validando juego_id y unicidad de puesto.
    """
    payload = datos.model_dump() if hasattr(datos, "model_dump") else dict(datos)

    # Validar existencia de juego_id
    juego_id = payload.get("juego_id")
    if not juego_id or not GET_juego_db(juego_id):
        raise HTTPException(
            status_code=400,
            detail=f"El juego asociado con id {juego_id} no existe en la base de datos."
        )

    # Validar que el puesto no esté ya ocupado (columna única en BD)
    puesto = payload.get("puesto")
    if puesto is not None and GET_personaje_by_puesto_db(puesto):
        raise HTTPException(
            status_code=400,
            detail=f"El puesto {puesto} ya está ocupado por otro personaje."
        )

    return CREATE_personaje_db(payload)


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
    Servicio para actualizar los datos de un personaje existente.
    """
    personaje_actual = GET_personaje_db(personaje_id)
    if not personaje_actual:
        raise HTTPException(status_code=404, detail=f"Personaje con id {personaje_id} no encontrado.")

    payload = datos.model_dump(exclude_unset=True) if hasattr(datos, "model_dump") else {
        k: v for k, v in datos.items() if v is not None
    }

    # Si se actualiza el juego_id, validar que exista
    if "juego_id" in payload and payload["juego_id"]:
        if not GET_juego_db(payload["juego_id"]):
            raise HTTPException(
                status_code=400,
                detail=f"El nuevo juego con id {payload['juego_id']} no existe."
            )

    # Si se actualiza el puesto, validar que no esté ocupado por otro personaje
    if "puesto" in payload and payload["puesto"] != personaje_actual["puesto"]:
        personaje_en_puesto = GET_personaje_by_puesto_db(payload["puesto"])
        if personaje_en_puesto and personaje_en_puesto["id"] != personaje_id:
            raise HTTPException(
                status_code=400,
                detail=f"El puesto {payload['puesto']} ya está ocupado por otro personaje."
            )

    return UPDATE_personaje_db(personaje_id, payload)


def eliminar_personaje_service(personaje_id: int) -> Dict[str, str]:
    """
    Servicio para eliminar un personaje por su ID.
    """
    personaje_actual = GET_personaje_db(personaje_id)
    if not personaje_actual:
        raise HTTPException(status_code=404, detail=f"Personaje con id {personaje_id} no encontrado.")

    DELETE_personaje_db(personaje_id)
    return {"mensaje": f"Personaje con id {personaje_id} eliminado exitosamente."}
