from typing import List, Dict, Any
from fastapi import APIRouter, status, Body, Request, HTTPException
from src.schemas import CorreoInput, CorreoUpdate, CorreoResponse
from src.services import (
    crear_correo_service,
    obtener_correo_por_id_service,
    obtener_todos_los_correos_service,
    actualizar_correo_service,
    eliminar_correo_service,
    autenticar_correo_service,
)
from src.transformers import transform_correo, transform_correos
from src.utils import (
    check_login_rate_limit,
    record_failed_login,
    reset_login_attempts,
    get_client_ip,
)

router = APIRouter(prefix="/correos", tags=["Correos"])


@router.post("/", response_model=CorreoResponse, status_code=status.HTTP_201_CREATED)
def crear_correo(datos: CorreoInput):
    """
    Registra un nuevo correo con contraseña encriptada.
    """
    correo_creado = crear_correo_service(datos)
    return transform_correo(correo_creado)


@router.get("/", response_model=List[CorreoResponse], status_code=status.HTTP_200_OK)
def listar_correos():
    """
    Obtiene la lista de todos los correos registrados (sin contraseñas).
    """
    correos = obtener_todos_los_correos_service()
    return transform_correos(correos)


@router.get("/{correo_id}", response_model=CorreoResponse, status_code=status.HTTP_200_OK)
def obtener_correo(correo_id: int):
    """
    Obtiene un correo específico por su ID.
    """
    correo = obtener_correo_por_id_service(correo_id)
    return transform_correo(correo)


@router.patch("/{correo_id}", response_model=CorreoResponse, status_code=status.HTTP_200_OK)
def actualizar_correo(correo_id: int, datos: CorreoUpdate):
    """
    Actualiza parcialmente los datos de un correo por su ID (nombre, email o contraseña).
    """
    correo_actualizado = actualizar_correo_service(correo_id, datos)
    return transform_correo(correo_actualizado)


@router.delete("/{correo_id}", status_code=status.HTTP_200_OK)
def eliminar_correo(correo_id: int):
    """
    Elimina un correo por su ID.
    """
    return eliminar_correo_service(correo_id)


@router.post("/login", response_model=CorreoResponse, status_code=status.HTTP_200_OK)
def login_correo(
    request: Request,
    email: str = Body(..., embed=True),
    password: str = Body(..., embed=True)
):
    """
    Verifica credenciales de acceso por email y contraseña con mitigación de fuerza bruta.
    """
    client_ip = get_client_ip(request)
    identifier = f"{client_ip}:{email.strip().lower()}"

    is_blocked, remaining = check_login_rate_limit(identifier)
    if is_blocked:
        minutos = max(1, (remaining + 59) // 60)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Demasiados intentos fallidos. Bloqueado temporalmente por {minutos} minuto(s)."
        )

    try:
        usuario = autenticar_correo_service(email.strip(), password)
        reset_login_attempts(identifier)
        return transform_correo(usuario)
    except HTTPException as e:
        if e.status_code == 401:
            record_failed_login(identifier)
        raise e
