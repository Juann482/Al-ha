from typing import Dict, Any, List, Union
from fastapi import HTTPException
from src.loaders import (
    CREATE_correo_db,
    GET_correo_db,
    GET_correo_by_email_db,
    GETALL_correos_db,
    UPDATE_correo_db,
    DELETE_correo_db,
)
from src.schemas import CorreoInput, CorreoUpdate
from src.utils import hash_password, verify_password, dummy_verify, needs_rehash


def crear_correo_service(datos: Union[CorreoInput, Dict[str, Any]]) -> Dict[str, Any]:
    """
    Servicio para registrar un nuevo correo con contraseña encriptada.
    """
    payload = datos.model_dump() if hasattr(datos, "model_dump") else dict(datos)

    # Validar si el email ya está en uso
    correo_existente = GET_correo_by_email_db(payload["email"])
    if correo_existente:
        raise HTTPException(
            status_code=400,
            detail=f"El correo electrónico '{payload['email']}' ya se encuentra registrado."
        )

    # Encriptar la contraseña
    contrasena_plana = payload.get("contraseña") or payload.get("password")
    if not contrasena_plana:
        raise HTTPException(status_code=400, detail="La contraseña es requerida.")
    
    payload["contraseña"] = hash_password(contrasena_plana)

    nuevo_correo = CREATE_correo_db(payload)
    nuevo_correo.pop("contraseña", None)
    nuevo_correo.pop("password", None)
    return nuevo_correo


def obtener_correo_por_id_service(correo_id: int) -> Dict[str, Any]:
    """
    Servicio para consultar un correo por su ID.
    """
    correo = GET_correo_db(correo_id)
    if not correo:
        raise HTTPException(status_code=404, detail=f"Correo con id {correo_id} no encontrado.")
    
    correo.pop("contraseña", None)
    return correo


def obtener_todos_los_correos_service() -> List[Dict[str, Any]]:
    """
    Servicio para obtener la lista de todos los correos registrados.
    """
    correos = GETALL_correos_db()
    for c in correos:
        c.pop("contraseña", None)
    return correos


def actualizar_correo_service(correo_id: int, datos: Union[CorreoUpdate, Dict[str, Any]]) -> Dict[str, Any]:
    """
    Servicio para actualizar los datos de un correo existente.
    """
    correo_actual = GET_correo_db(correo_id)
    if not correo_actual:
        raise HTTPException(status_code=404, detail=f"Correo con id {correo_id} no encontrado.")

    payload = datos.model_dump(exclude_unset=True) if hasattr(datos, "model_dump") else {
        k: v for k, v in datos.items() if v is not None
    }

    # Si se intenta cambiar el email, verificar que no esté ya registrado en otro correo
    if "email" in payload and payload["email"] != correo_actual["email"]:
        correo_con_email = GET_correo_by_email_db(payload["email"])
        if correo_con_email and correo_con_email["id"] != correo_id:
            raise HTTPException(
                status_code=400,
                detail=f"El correo electrónico '{payload['email']}' ya está en uso."
            )

    # Si se actualiza la contraseña, encriptarla
    if "contraseña" in payload and payload["contraseña"]:
        payload["contraseña"] = hash_password(payload["contraseña"])
    elif "password" in payload and payload["password"]:
        payload["contraseña"] = hash_password(payload["password"])
        payload.pop("password", None)

    correo_actualizado = UPDATE_correo_db(correo_id, payload)
    if correo_actualizado:
        correo_actualizado.pop("contraseña", None)
    return correo_actualizado


def eliminar_correo_service(correo_id: int) -> Dict[str, str]:
    """
    Servicio para eliminar un correo por su ID.
    """
    correo_actual = GET_correo_db(correo_id)
    if not correo_actual:
        raise HTTPException(status_code=404, detail=f"Correo con id {correo_id} no encontrado.")

    DELETE_correo_db(correo_id)
    return {"mensaje": f"Correo con id {correo_id} eliminado exitosamente."}


def autenticar_correo_service(email: str, password: str) -> Dict[str, Any]:
    """
    Servicio para autenticar credenciales (login).
    Incluye protección contra timing attacks y migración transparente de contraseñas a bcrypt.
    """
    correo = GET_correo_by_email_db(email)
    if not correo:
        # Mitigación de timing attack para evitar enumeración de correos
        dummy_verify()
        raise HTTPException(status_code=401, detail="Correo electrónico o contraseña incorrectos.")

    contrasena_hash = correo.get("contraseña") or ""
    if not verify_password(password, contrasena_hash):
        raise HTTPException(status_code=401, detail="Correo electrónico o contraseña incorrectos.")

    # Si la contraseña almacenada era texto plano o necesita actualización a bcrypt
    if needs_rehash(contrasena_hash):
        try:
            nuevo_hash = hash_password(password)
            UPDATE_correo_db(correo["id"], {"contraseña": nuevo_hash})
        except Exception as e:
            print(f"[SECURITY] No se pudo migrar el hash del correo {correo.get('id')}: {e}")

    correo.pop("contraseña", None)
    return correo
