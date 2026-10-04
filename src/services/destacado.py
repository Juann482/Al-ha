from typing import Dict, Any, List, Union, Optional
from fastapi import HTTPException, UploadFile
from src.loaders import (
    CREATE_destacado_db,
    GET_destacado_db,
    GETALL_destacados_db,
    GET_destacados_by_personaje_id_db,
    UPDATE_destacado_db,
    DELETE_destacado_db,
    GET_personaje_db,
)
from src.schemas import DestacadoInput, DestacadoUpdate
from src.utils.file_storage import guardar_imagen_destacado, eliminar_imagen_destacado


def crear_destacado_service(datos: Union[DestacadoInput, Dict[str, Any]]) -> Dict[str, Any]:
    """
    Servicio para crear un nuevo elemento destacado verificando la existencia del personaje_id.
    """
    payload = datos.model_dump() if hasattr(datos, "model_dump") else dict(datos)

    personaje_id = payload.get("personaje_id")
    if not personaje_id or not GET_personaje_db(personaje_id):
        raise HTTPException(
            status_code=400,
            detail=f"El personaje asociado con id {personaje_id} no existe en la base de datos."
        )

    return CREATE_destacado_db(payload)


async def crear_destacado_con_archivo_service(
    categoria: str,
    tipo: str,
    personaje_id: int,
    archivo: UploadFile
) -> Dict[str, Any]:
    """
    Servicio que sube la imagen/video física a 'imagenes/destacados/' con nombre único
    y crea el registro en la base de datos dividiendo por categoría y tipo (video/imagen).
    """
    # 1. Normalizar categoría
    cat_normalizada = (categoria or "").strip().lower()
    if not cat_normalizada or cat_normalizada == "sin categoría":
        cat_normalizada = "sin categoria"

    # 2. Auto-detectar o validar tipo (video/imagen)
    tipo_normalizado = (tipo or "").strip().lower()
    if not tipo_normalizado or tipo_normalizado == "auto":
        from pathlib import Path
        ext = Path(archivo.filename).suffix.lower() if archivo.filename else ""
        if ext in {".mp4", ".mkv", ".avi", ".mov", ".wmv", ".flv", ".webm", ".ogv", ".ogg"}:
            tipo_normalizado = "video"
        else:
            tipo_normalizado = "imagen"

    # 3. Guardar físicamente el archivo con el nombre mezclado
    nombre_imagen = await guardar_imagen_destacado(archivo)

    # 4. Registrar en la base de datos
    return crear_destacado_service({
        "categoria": cat_normalizada,
        "tipo": tipo_normalizado,
        "personaje_id": personaje_id,
        "imagen": nombre_imagen,
    })


def obtener_destacado_por_id_service(destacado_id: int) -> Dict[str, Any]:
    """
    Servicio para consultar un elemento destacado por su ID.
    """
    destacado = GET_destacado_db(destacado_id)
    if not destacado:
        raise HTTPException(status_code=404, detail=f"Destacado con id {destacado_id} no encontrado.")
    return destacado


def obtener_todos_los_destacados_service() -> List[Dict[str, Any]]:
    """
    Servicio para obtener la lista de todos los destacados.
    """
    return GETALL_destacados_db()


def obtener_destacados_por_personaje_service(personaje_id: int) -> List[Dict[str, Any]]:
    """
    Servicio para listar los destacados de un personaje específico.
    """
    if not GET_personaje_db(personaje_id):
        raise HTTPException(status_code=404, detail=f"El personaje con id {personaje_id} no existe.")

    return GET_destacados_by_personaje_id_db(personaje_id)


def actualizar_destacado_service(destacado_id: int, datos: Union[DestacadoUpdate, Dict[str, Any]]) -> Dict[str, Any]:
    """
    Servicio para actualizar un elemento destacado existente.
    """
    destacado_actual = GET_destacado_db(destacado_id)
    if not destacado_actual:
        raise HTTPException(status_code=404, detail=f"Destacado con id {destacado_id} no encontrado.")

    payload = datos.model_dump(exclude_unset=True) if hasattr(datos, "model_dump") else {
        k: v for k, v in datos.items() if v is not None
    }

    # Si se actualiza el personaje_id, validar que el nuevo personaje exista
    if "personaje_id" in payload and payload["personaje_id"]:
        if not GET_personaje_db(payload["personaje_id"]):
            raise HTTPException(
                status_code=400,
                detail=f"El nuevo personaje con id {payload['personaje_id']} no existe."
            )

    return UPDATE_destacado_db(destacado_id, payload)


async def actualizar_destacado_con_archivo_service(
    destacado_id: int,
    categoria: Optional[str] = None,
    tipo: Optional[str] = None,
    personaje_id: Optional[int] = None,
    archivo: Optional[UploadFile] = None
) -> Dict[str, Any]:
    """
    Servicio para actualizar un destacado con reemplazo opcional de imagen física en disco.
    """
    destacado_actual = GET_destacado_db(destacado_id)
    if not destacado_actual:
        raise HTTPException(status_code=404, detail=f"Destacado con id {destacado_id} no encontrado.")

    payload: Dict[str, Any] = {}
    if categoria is not None:
        payload["categoria"] = categoria
    if tipo is not None:
        payload["tipo"] = tipo
    if personaje_id is not None:
        payload["personaje_id"] = personaje_id

    # Si se envía un nuevo archivo, guardar el nuevo y borrar el viejo
    if archivo is not None and archivo.filename:
        nueva_imagen = await guardar_imagen_destacado(archivo)
        eliminar_imagen_destacado(destacado_actual.get("imagen"))
        payload["imagen"] = nueva_imagen

    return actualizar_destacado_service(destacado_id, payload)


def eliminar_destacado_service(destacado_id: int, borrar_archivo_disco: bool = True) -> Dict[str, str]:
    """
    Servicio para eliminar un elemento destacado por su ID y su imagen en disco.
    """
    destacado_actual = GET_destacado_db(destacado_id)
    if not destacado_actual:
        raise HTTPException(status_code=404, detail=f"Destacado con id {destacado_id} no encontrado.")

    # Borrar archivo físico del disco si existe
    if borrar_archivo_disco and destacado_actual.get("imagen"):
        eliminar_imagen_destacado(destacado_actual["imagen"])

    DELETE_destacado_db(destacado_id)
    return {"mensaje": f"Destacado con id {destacado_id} eliminado exitosamente."}
