from typing import Dict, Any, List, Optional


def transform_correo(correo: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    """
    Transforma un registro de correo de la base de datos a un formato seguro y limpio para la API.
    Elimina datos sensibles como contraseñas y estandariza los campos.
    """
    if not correo:
        return None

    return {
        "id": int(correo["id"]) if correo.get("id") is not None else None,
        "nombre": str(correo.get("nombre", "")).strip(),
        "email": str(correo.get("email", "")).strip().lower(),
    }


def transform_correos(correos: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Transforma una lista de registros de correos de la base de datos.
    """
    if not correos:
        return []
    return [transform_correo(c) for c in correos if c is not None]


def transform_correo_input(datos: Dict[str, Any]) -> Dict[str, Any]:
    """
    Normaliza y limpia los datos de entrada antes de guardarlos en la base de datos.
    - Limpia espacios en blanco.
    - Convierte el email a minúsculas.
    - Estandariza la clave de contraseña a 'contraseña'.
    """
    contrasena = datos.get("contraseña") or datos.get("password") or ""

    resultado = {
        "nombre": str(datos.get("nombre", "")).strip(),
        "email": str(datos.get("email", "")).strip().lower(),
        "contraseña": str(contrasena).strip(),
    }

    if "id" in datos and datos["id"] is not None:
        resultado["id"] = int(datos["id"])

    return resultado
