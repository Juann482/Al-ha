from typing import List, Dict, Any, Optional
from fastapi import APIRouter, status, Query, UploadFile, File, Form
from src.schemas import PersonajeInput, PersonajeUpdate, PersonajeResponse
from src.services import (
    crear_personaje_service,
    obtener_personaje_por_id_service,
    obtener_personaje_por_puesto_service,
    obtener_todos_los_personajes_service,
    obtener_personajes_por_juego_service,
    actualizar_personaje_service,
    eliminar_personaje_service,
    reorganizar_puestos_personajes_service,
)
from src.transformers import transform_personaje, transform_personajes
from src.utils.file_storage import guardar_imagen_personaje, eliminar_imagen_personaje

router = APIRouter(prefix="/personajes", tags=["Personajes"])


@router.post("/", status_code=status.HTTP_201_CREATED)
def crear_personaje(datos: PersonajeInput, reorganizar: bool = Query(default=True)):
    """
    Crea un nuevo personaje. Si no se envía imagen, se le asigna 'default.png'.
    Calcula automáticamente el total ponderado (20% v1, 35% v2, 45% v3) normalizado a 2 decimales
    y actualiza los puntos del juego asociado.
    """
    personaje_creado = crear_personaje_service(datos, reorganizar_ranking=reorganizar)
    return transform_personaje(personaje_creado)


@router.post("/con-imagen", status_code=status.HTTP_201_CREATED)
async def crear_personaje_con_imagen(
    nombre: str = Form(...),
    cabello: str = Form(...),
    caracteristica: str = Form(...),
    cuerpo: str = Form(...),
    piel: str = Form(...),
    sex: str = Form(...),
    tamCulo: str = Form(...),
    tamTetas: str = Form(...),
    tamano: str = Form(...),
    puesto: Optional[int] = Form(None),
    valor1: int = Form(...),
    valor2: int = Form(...),
    valor3: int = Form(...),
    juego_id: int = Form(...),
    reorganizar: bool = Form(True),
    archivo: Optional[UploadFile] = File(None)
):
    """
    Crea un personaje subiendo físicamente una imagen a 'imagenes/retratos/'.
    Si no se envía archivo, se asigna automáticamente 'default.png'.
    """
    if archivo and archivo.filename:
        nombre_imagen = await guardar_imagen_personaje(archivo)
    else:
        nombre_imagen = "default.png"

    datos_dict = {
        "nombre": nombre,
        "cabello": cabello,
        "caracteristica": caracteristica,
        "cuerpo": cuerpo,
        "piel": piel,
        "sex": sex,
        "tamCulo": tamCulo,
        "tamTetas": tamTetas,
        "tamano": tamano,
        "puesto": puesto,
        "valor1": valor1,
        "valor2": valor2,
        "valor3": valor3,
        "juego_id": juego_id,
        "imagen": nombre_imagen,
    }

    personaje_creado = crear_personaje_service(datos_dict, reorganizar_ranking=reorganizar)
    return transform_personaje(personaje_creado)


@router.get("/", status_code=status.HTTP_200_OK)
def listar_personajes(
    ranking: bool = Query(
        default=False, 
        description="Si es True, ordena de mayor a menor total y asigna puestos únicos sin repetir (1..N)"
    )
):
    """
    Lista todos los personajes registrados.
    """
    personajes = obtener_todos_los_personajes_service()
    return transform_personajes(personajes, recalcular_puestos=ranking)


@router.post("/reorganizar-puestos", status_code=status.HTTP_200_OK)
def reorganizar_puestos_personajes():
    """
    Reorganiza y sincroniza en la base de datos los puestos de todos los personajes (1 a N)
    de forma secuencial y sin huecos, ordenados por total ponderado descendente.
    """
    return reorganizar_puestos_personajes_service()


@router.get("/{personaje_id}", status_code=status.HTTP_200_OK)
def obtener_personaje(personaje_id: int):
    """
    Obtiene un personaje por su ID con su total normalizado a 2 decimales y URL de retrato.
    """
    personaje = obtener_personaje_por_id_service(personaje_id)
    return transform_personaje(personaje)


@router.get("/puesto/{puesto}", status_code=status.HTTP_200_OK)
def obtener_personaje_por_puesto(puesto: int):
    """
    Busca un personaje por su puesto único en el ranking.
    """
    personaje = obtener_personaje_por_puesto_service(puesto)
    return transform_personaje(personaje)


@router.get("/juego/{juego_id}", status_code=status.HTTP_200_OK)
def listar_personajes_por_juego(
    juego_id: int,
    ranking: bool = Query(
        default=True,
        description="Si es True, ordena los personajes de este juego por total descendente"
    )
):
    """
    Obtiene todos los personajes de un juego específico.
    """
    personajes = obtener_personajes_por_juego_service(juego_id)
    return transform_personajes(personajes, recalcular_puestos=ranking)


@router.get("/{personaje_id}/historial", status_code=status.HTTP_200_OK)
def obtener_historial_personaje(personaje_id: int):
    """
    Obtiene la trayectoria histórica de puestos y puntajes en los cortes semanales para este personaje.
    """
    from src.services.logros_service import obtener_historial_personaje_service
    return obtener_historial_personaje_service(personaje_id)



@router.patch("/{personaje_id}", status_code=status.HTTP_200_OK)
def actualizar_personaje(personaje_id: int, datos: PersonajeUpdate):
    """
    Actualiza parcialmente los datos de un personaje (usando PATCH).
    Si se modifican los valores 1, 2 o 3, recalcula automáticamente el total y los puntos del juego.
    """
    personaje_actualizado = actualizar_personaje_service(personaje_id, datos)
    return transform_personaje(personaje_actualizado)


@router.patch("/{personaje_id}/imagen", status_code=status.HTTP_200_OK)
async def actualizar_imagen_personaje(
    personaje_id: int,
    archivo: UploadFile = File(...)
):
    """
    Reemplaza la imagen física de un personaje:
    Guarda la nueva en 'imagenes/retratos/', borra la anterior (si no es default.png) y actualiza la BD.
    """
    personaje_actual = obtener_personaje_por_id_service(personaje_id)

    # Guardar nueva imagen
    nueva_imagen = await guardar_imagen_personaje(archivo)

    # Borrar la anterior del disco si no es default.png
    eliminar_imagen_personaje(personaje_actual.get("imagen"))

    # Actualizar BD
    actualizado = actualizar_personaje_service(personaje_id, {"imagen": nueva_imagen})
    return transform_personaje(actualizado)


@router.delete("/{personaje_id}", status_code=status.HTTP_200_OK)
def eliminar_personaje(personaje_id: int):
    """
    Elimina un personaje de la BD, borra su archivo de imagen en disco (si no es default.png)
    y recalcula los puntos del juego correspondiente.
    """
    return eliminar_personaje_service(personaje_id)
