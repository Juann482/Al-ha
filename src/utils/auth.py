import os
import re
from typing import Optional, Dict, Any
from urllib.parse import urlparse
from fastapi import Request, HTTPException, status
from fastapi.responses import RedirectResponse, Response

from src.utils.security import (
    decode_access_token,
    SESSION_COOKIE_NAME,
    DEFAULT_EXPIRE_MINUTES,
    REMEMBER_EXPIRE_MINUTES,
)
from src.loaders import GET_correo_by_id_db

# ------------------------------------------------------------------------------
# Configuración de Cookies de Sesión
# ------------------------------------------------------------------------------
# En entornos HTTPS de producción se puede activar COOKIE_SECURE=true en .env
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() in ("true", "1", "yes")
COOKIE_SAMESITE = "lax"
COOKIE_HTTPONLY = True


def get_client_ip(request: Request) -> str:
    """
    Obtiene la dirección IP del cliente, respetando cabeceras de proxy reverso si existen.
    """
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
    real_ip = request.headers.get("x-real-ip")
    if real_ip:
        return real_ip.strip()
    if request.client and request.client.host:
        return request.client.host
    return "127.0.0.1"


def generar_iniciales(nombre: Optional[str]) -> str:
    """
    Genera hasta 2 iniciales en mayúsculas a partir del nombre completo.
    Ejemplo: 'Juan Prieto' -> 'JP', 'Polnito 01' -> 'PO', 'Admin' -> 'AD'.
    """
    if not nombre or not isinstance(nombre, str):
        return "AL"
    letras = [c.upper() for c in nombre if c.isalpha()]
    if not letras:
        return "AL"
    if len(letras) == 1:
        return (letras[0] + "L").upper()
    palabras = [p for p in re.split(r"\s+", nombre.strip()) if p and any(c.isalpha() for c in p)]
    if len(palabras) >= 2:
        l1 = next((c.upper() for c in palabras[0] if c.isalpha()), "")
        l2 = next((c.upper() for c in palabras[1] if c.isalpha()), "")
        if l1 and l2:
            return l1 + l2
    return (letras[0] + letras[1]).upper()


def validar_url_redireccion(url: Optional[str], default: str = "/dashboard") -> str:
    """
    Valida y sanitiza una URL de retorno para prevenir ataques de Redirección Abierta (CWE-601).
    Solo permite rutas relativas internas que comiencen con '/' y descarta '///' o esquemas externos.
    """
    if not url or not isinstance(url, str):
        return default

    url = url.strip()

    # Prevenir bypasses con doble barra o barras invertidas
    if url.startswith("//") or url.startswith("/\\"):
        return default

    # Solo permitir rutas relativas que inicien con '/'
    if not url.startswith("/"):
        return default

    # Analizar la URL para verificar que no tenga scheme ni netloc
    parsed = urlparse(url)
    if parsed.scheme or parsed.netloc:
        return default

    return url


def obtener_usuario_actual(request: Request) -> Optional[Dict[str, Any]]:
    """
    Extrae e identifica al usuario autenticado a partir de la cookie de sesión
    o de la cabecera 'Authorization: Bearer <token>'.
    Retorna el diccionario del usuario sin contraseñas, o None si no es válido.
    """
    token = request.cookies.get(SESSION_COOKIE_NAME)

    # Si no se encuentra en cookie, buscar en cabecera Authorization (para APIs o clientes HTTP)
    if not token:
        auth_header = request.headers.get("authorization") or ""
        if auth_header.lower().startswith("bearer "):
            token = auth_header[7:].strip()

    if not token:
        return None

    payload = decode_access_token(token)
    if not payload:
        return None

    user_id_raw = payload.get("sub")
    if not user_id_raw:
        return None

    try:
        user_id = int(user_id_raw)
    except (ValueError, TypeError):
        return None

    # Validar que el usuario persista en la base de datos
    try:
        usuario = GET_correo_by_id_db(user_id)
        if not usuario:
            return None
        usuario.pop("contraseña", None)
        return usuario
    except Exception:
        # Fallback resiliente usando los datos contenidos en el payload firmado
        return {
            "id": user_id,
            "email": payload.get("email", ""),
            "nombre": payload.get("nombre", "Usuario"),
        }


def requerir_autenticacion(request: Request) -> Dict[str, Any]:
    """
    Dependencia de seguridad que exige autenticación.
    Si el usuario no está autenticado:
    - En peticiones web de navegador (HTML), lanza una excepción de redirección limpia.
    - En peticiones de API (JSON), lanza HTTP 401 Unauthorized.
    """
    usuario = obtener_usuario_actual(request)
    if usuario:
        return usuario

    # Si la petición es del navegador esperando HTML, redirigir a /login con el parámetro 'next'
    accept = request.headers.get("accept", "").lower()
    if "text/html" in accept:
        current_path = str(request.url.path)
        if request.url.query:
            current_path += f"?{request.url.query}"
        login_url = f"/login?next={current_path}"
        raise HTTPException(
            status_code=status.HTTP_307_TEMPORARY_REDIRECT,
            headers={"Location": login_url}
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Acceso no autorizado. Inicia sesión para continuar.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def fijar_cookie_sesion(
    response: Response,
    token: str,
    remember: bool = False
) -> None:
    """
    Configura la cookie HTTP con flags estrictos de seguridad.
    """
    max_age = (REMEMBER_EXPIRE_MINUTES if remember else DEFAULT_EXPIRE_MINUTES) * 60
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=max_age,
        expires=max_age,
        path="/",
        httponly=COOKIE_HTTPONLY,
        samesite=COOKIE_SAMESITE,
        secure=COOKIE_SECURE,
    )


def eliminar_cookie_sesion(response: Response) -> None:
    """
    Elimina la cookie de sesión del navegador.
    """
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        path="/",
        httponly=COOKIE_HTTPONLY,
        samesite=COOKIE_SAMESITE,
        secure=COOKIE_SECURE,
    )
