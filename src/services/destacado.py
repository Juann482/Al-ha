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


def descargar_pack_destacados_personaje_service(personaje_id: int) -> tuple[bytes, str]:
    """
    Empaqueta en un archivo ZIP todos los destacados físicos y el retrato principal
    del personaje especificado para descarga en lote.
    Retorna una tupla (zip_bytes, filename).
    """
    import io
    import re
    import zipfile
    from src.utils.file_storage import DESTACADOS_DIR, RETRATOS_DIR

    personaje = GET_personaje_db(personaje_id)
    if not personaje:
        raise HTTPException(status_code=404, detail=f"El personaje con id {personaje_id} no existe.")

    destacados = GET_destacados_by_personaje_id_db(personaje_id)
    nombre_personaje = (personaje.get("nombre") or f"Personaje_{personaje_id}").strip()
    nombre_seguro = re.sub(r'[^\w\s-]', '', nombre_personaje).strip().replace(" ", "_") or f"Personaje_{personaje_id}"

    buf = io.BytesIO()
    archivos_agregados = 0

    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        # 1. Retrato principal del personaje
        retrato_nombre = (personaje.get("imagen") or "").strip()
        if retrato_nombre:
            retrato_path = RETRATOS_DIR / retrato_nombre
            if retrato_path.exists() and retrato_path.is_file():
                arcname = f"00_Retrato_Principal_{nombre_seguro}{retrato_path.suffix}"
                zf.write(retrato_path, arcname=arcname)
                archivos_agregados += 1

        # 2. Todos los momentos destacados (imágenes y videos)
        for idx, d in enumerate(destacados):
            img_nombre = (d.get("imagen") or "").strip()
            if not img_nombre:
                continue
            archivo_path = DESTACADOS_DIR / img_nombre
            if archivo_path.exists() and archivo_path.is_file():
                cat = (d.get("categoria") or "destacado").strip()
                cat_segura = re.sub(r'[^\w\s-]', '', cat).strip().replace(" ", "_") or "destacado"
                ext = archivo_path.suffix
                arcname = f"{idx+1:02d}_{cat_segura}_{archivo_path.stem}{ext}"
                zf.write(archivo_path, arcname=arcname)
                archivos_agregados += 1

    if archivos_agregados == 0:
        raise HTTPException(
            status_code=404,
            detail=f"No se encontraron archivos multimedia disponibles en disco para '{nombre_personaje}'."
        )

    buf.seek(0)
    filename = f"Pack_{nombre_seguro}_Destacados.zip"
    return buf.getvalue(), filename

