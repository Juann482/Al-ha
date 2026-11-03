from typing import Dict, Any, List
from fastapi import APIRouter, Request, status, HTTPException
from src.services.favoritos_service import (
    listar_favoritos_service,
    toggle_favorito_service,
    sincronizar_favoritos_locales_service,
)
from src.utils import obtener_usuario_actual

router = APIRouter(prefix="/api/favoritos", tags=["Favoritos"])


def get_current_user_id(request: Request) -> int:
    usuario = obtener_usuario_actual(request)
    if usuario and usuario.get("id"):
        try:
            return int(usuario["id"])
        except Exception:
            return 1
    return 1


@router.get("", status_code=status.HTTP_200_OK)
@router.get("/", status_code=status.HTTP_200_OK)
def obtener_favoritos(request: Request):
    """
    Obtiene todos los elementos favoritos guardados en MySQL para el usuario activo.
    """
    user_id = get_current_user_id(request)
    return listar_favoritos_service(user_id)


@router.post("/toggle", status_code=status.HTTP_200_OK)
async def alternar_favorito(request: Request):
    """
    Alterna un favorito en la base de datos MySQL (guardar o eliminar).
    """
    try:
        datos = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Cuerpo de la petición inválido.")

    if not isinstance(datos, dict) or not datos.get("id"):
        raise HTTPException(status_code=400, detail="Se requiere el campo 'id'.")

    user_id = get_current_user_id(request)
    return toggle_favorito_service(datos, user_id)


@router.post("/sincronizar", status_code=status.HTTP_200_OK)
async def sincronizar_favoritos(request: Request):
    """
    Sincroniza y migra favoritos locales (localStorage) hacia la base de datos MySQL.
    """
    try:
        payload = await request.json()
    except Exception:
        payload = {}

    if isinstance(payload, list):
        items = payload
    elif isinstance(payload, dict):
        items = payload.get("items", [])
    else:
        items = []

    user_id = get_current_user_id(request)
    return sincronizar_favoritos_locales_service(items, user_id)

