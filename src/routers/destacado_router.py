from typing import List, Dict, Any, Optional
from fastapi import APIRouter, status, UploadFile, File, Form, Response
from src.schemas import DestacadoInput, DestacadoUpdate
from src.services import (
    crear_destacado_service,
    crear_destacado_con_archivo_service,
    obtener_destacado_por_id_service,
    obtener_todos_los_destacados_service,
    obtener_destacados_por_personaje_service,
    actualizar_destacado_service,
    actualizar_destacado_con_archivo_service,
    eliminar_destacado_service,
    descargar_pack_destacados_personaje_service,
)
from src.transformers import transform_destacado, transform_destacados

router = APIRouter(prefix="/destacados", tags=["Destacados"])


@router.post("/", status_code=status.HTTP_201_CREATED)
def crear_destacado(datos: DestacadoInput):
    """
    Crea un nuevo elemento destacado a partir de un JSON (validando existencia de personaje_id).
    """
    destacado_creado = crear_destacado_service(datos)
    return transform_destacado(destacado_creado)


@router.post("/con-archivo", status_code=status.HTTP_201_CREATED)
async def crear_destacado_con_archivo(
    categoria: str = Form(...),
    personaje_id: int = Form(...),
    tipo: Optional[str] = Form("auto"),
    archivo: UploadFile = File(...)
):
    """
    Sube un archivo de imagen/video a 'imagenes/destacados/' con nombre único mezclado
    y registra el elemento destacado en la base de datos dividiéndolo por categoría y tipo.
    """
    destacado_creado = await crear_destacado_con_archivo_service(
        categoria=categoria,
        tipo=tipo or "auto",
        personaje_id=personaje_id,
        archivo=archivo
    )
    return transform_destacado(destacado_creado)


@router.post("/con-archivos-multiples", status_code=status.HTTP_201_CREATED)
async def crear_destacados_multiples_con_archivos(
    personaje_id: int = Form(...),
    categoria: Optional[str] = Form("pose"),
    categorias: Optional[List[str]] = Form(None),
    tipo: Optional[str] = Form("auto"),
    archivos: List[UploadFile] = File(...)
):
    """
    Sube múltiples archivos de imagen/video para un personaje, clasificándolos
    en sus categorías correspondientes (individuales por archivo o global)
    y detectando o asignando el tipo (imagen/video).
    """
    resultados = []
    for idx, archivo in enumerate(archivos):
        cat_especifica = (categorias[idx] if (categorias and idx < len(categorias)) else categoria) or "pose"
        destacado_creado = await crear_destacado_con_archivo_service(
            categoria=cat_especifica,
            tipo=tipo or "auto",
            personaje_id=personaje_id,
            archivo=archivo
        )
        resultados.append(transform_destacado(destacado_creado))
    return resultados


@router.get("/", status_code=status.HTTP_200_OK)
def listar_destacados():
    """
    Obtiene la lista de todos los elementos destacados registrados.
    """
    destacados = obtener_todos_los_destacados_service()
    return transform_destacados(destacados)


@router.get("/{destacado_id}", status_code=status.HTTP_200_OK)
def obtener_destacado(destacado_id: int):
    """
    Obtiene un elemento destacado por su ID.
    """
    destacado = obtener_destacado_por_id_service(destacado_id)
    return transform_destacado(destacado)


@router.get("/personaje/{personaje_id}", status_code=status.HTTP_200_OK)
def listar_destacados_por_personaje(personaje_id: int):
    """
    Obtiene todos los destacados asociados a un personaje específico.
    """
    destacados = obtener_destacados_por_personaje_service(personaje_id)
    return transform_destacados(destacados)


@router.get("/personaje/{personaje_id}/descargar-pack")
def descargar_pack_destacados_personaje(personaje_id: int):
    """
    Descarga en un archivo comprimido .ZIP todos los elementos destacados y el retrato del personaje indicado.
    """
    zip_bytes, filename = descargar_pack_destacados_personaje_service(personaje_id)
    return Response(
        content=zip_bytes,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )


@router.patch("/{destacado_id}", status_code=status.HTTP_200_OK)
def actualizar_destacado(destacado_id: int, datos: DestacadoUpdate):
    """
    Actualiza parcialmente un elemento destacado por su ID (usando PATCH).
    """
    destacado_actualizado = actualizar_destacado_service(destacado_id, datos)
    return transform_destacado(destacado_actualizado)


@router.patch("/{destacado_id}/con-archivo", status_code=status.HTTP_200_OK)
async def actualizar_destacado_con_archivo(
    destacado_id: int,
    categoria: Optional[str] = Form(None),
    tipo: Optional[str] = Form(None),
    personaje_id: Optional[int] = Form(None),
    archivo: Optional[UploadFile] = File(None)
):
    """
    Actualiza un destacado (usando PATCH) con reemplazo físico opcional de imagen en disco.
    """
    actualizado = await actualizar_destacado_con_archivo_service(
        destacado_id=destacado_id,
        categoria=categoria,
        tipo=tipo,
        personaje_id=personaje_id,
        archivo=archivo
    )
    return transform_destacado(actualizado)


@router.delete("/{destacado_id}", status_code=status.HTTP_200_OK)
def eliminar_destacado(destacado_id: int):
    """
    Elimina un elemento destacado de la base de datos y borra su archivo físico en disco.
    """
    return eliminar_destacado_service(destacado_id)
