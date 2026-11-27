from typing import List, Dict, Any, Optional
from fastapi import APIRouter, status, UploadFile, File, Form, Query
from src.schemas import JuegoInput, JuegoUpdate, JuegoResponse
from src.services import (
    crear_juego_service,
    crear_juego_con_archivo_service,
    obtener_juego_por_id_service,
    obtener_todos_los_juegos_service,
    obtener_juegos_por_correo_service,
    actualizar_juego_service,
    actualizar_juego_con_archivo_service,
    eliminar_juego_service,
    recalcular_puntos_juego_service,
    obtener_personajes_por_juego_service,
)
from src.transformers import transform_juego, transform_juegos

router = APIRouter(prefix="/juegos", tags=["Juegos"])


@router.post("/", status_code=status.HTTP_201_CREATED)
def crear_juego(datos: JuegoInput):
    """
    Crea un nuevo juego a partir de un JSON validando la FK correo_id.
    """
    juego_creado = crear_juego_service(datos)
    return transform_juego(juego_creado)


@router.post("/con-imagen", status_code=status.HTTP_201_CREATED)
async def crear_juego_con_imagen(
    nombre: str = Form(...),
    puesto: str = Form(...),
    calificacion: float = Form(...),
    enlaceAlbum: str = Form(...),
    enlaceDrive: str = Form(...),
    correo_id: int = Form(...),
    vJugados: int = Form(0),
    estado: Optional[str] = Form("en proceso"),
    calidad: int = Form(80),
    archivo: UploadFile = File(...)
):
    """
    Crea un juego subiendo físicamente su imagen a 'imagenes/retratos/'.
    """
    juego_creado = await crear_juego_con_archivo_service(
        nombre=nombre,
        puesto=puesto,
        calificacion=calificacion,
        enlaceAlbum=enlaceAlbum,
        enlaceDrive=enlaceDrive,
        correo_id=correo_id,
        vJugados=vJugados,
        archivo=archivo,
        estado=estado,
        calidad=calidad,
    )
    return transform_juego(juego_creado)


@router.get("/", status_code=status.HTTP_200_OK)
def listar_juegos():
    """
    Obtiene la lista de todos los juegos registrados (con imagen apuntando a /imagenes/retratos/).
    """
    juegos = obtener_todos_los_juegos_service()
    return transform_juegos(juegos)


@router.get("/{juego_id}", status_code=status.HTTP_200_OK)
def obtener_juego(juego_id: int):
    """
    Obtiene un juego por su ID con sus puntos calculados a partir del promedio de sus personajes
    y su imagen apuntando a /imagenes/retratos/.
    """
    juego = obtener_juego_por_id_service(juego_id)
    personajes = obtener_personajes_por_juego_service(juego_id)
    return transform_juego(juego, personajes=personajes)


@router.get("/correo/{correo_id}", status_code=status.HTTP_200_OK)
def listar_juegos_por_correo(correo_id: int):
    """
    Lista todos los juegos asociados a un correo_id específico.
    """
    juegos = obtener_juegos_por_correo_service(correo_id)
    return transform_juegos(juegos)


@router.patch("/{juego_id}", status_code=status.HTTP_200_OK)
def actualizar_juego(juego_id: int, datos: JuegoUpdate):
    """
    Actualiza parcialmente los campos enviados de un juego por su ID (usando PATCH).
    """
    juego_actualizado = actualizar_juego_service(juego_id, datos)
    return transform_juego(juego_actualizado)


@router.patch("/{juego_id}/imagen", status_code=status.HTTP_200_OK)
async def actualizar_imagen_juego(
    juego_id: int,
    archivo: UploadFile = File(...)
):
    """
    Reemplaza la imagen física de un juego en 'imagenes/retratos/':
    Guarda la nueva imagen, elimina la anterior y actualiza la base de datos (usando PATCH).
    """
    actualizado = await actualizar_juego_con_archivo_service(
        juego_id=juego_id,
        datos={},
        archivo=archivo
    )
    return transform_juego(actualizado)


@router.delete("/{juego_id}", status_code=status.HTTP_200_OK)
def eliminar_juego(juego_id: int, cascada: bool = Query(default=False)):
    """
    Elimina un juego de la BD y borra su archivo de imagen en 'imagenes/retratos/'.
    Si cascada es True, elimina también todos los personajes vinculados al juego.
    """
    return eliminar_juego_service(juego_id, cascada=cascada)


@router.post("/{juego_id}/recalcular-puntos", status_code=status.HTTP_200_OK)
def recalcular_puntos(juego_id: int):
    """
    Recalcula manualmente los puntos de un juego sumando y promediando los totales de sus personajes.
    """
    nuevos_puntos = recalcular_puntos_juego_service(juego_id)
    return {
        "juego_id": juego_id,
        "nuevos_puntos": nuevos_puntos,
        "mensaje": "Puntos del juego recalculados y actualizados exitosamente."
    }
