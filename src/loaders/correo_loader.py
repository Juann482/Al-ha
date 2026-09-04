from typing import Optional, List, Dict, Any
from database import GET_DB_CONNECTION

def CREATE_correo_db(correo: Dict[str, Any]) -> Dict[str, Any]:
    """
    Inserta un nuevo registro en la tabla 'correo'.
    Retorna el diccionario del correo incluyendo el 'id' generado.
    """
    contrasena = correo.get("contraseña") or correo.get("password")

    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    INSERT INTO correo (nombre, email, `contraseña`)
                    VALUES (%s, %s, %s)
                """
                cursor.execute(
                    sql,
                    (
                        correo["nombre"],
                        correo["email"],
                        contrasena,
                    ),
                )
                conexion.commit()
                correo_id = cursor.lastrowid
                return {"id": correo_id, **correo}
    except Exception as e:
        print(f"❌ Error al crear correo en la base de datos: {e}")
        raise e


def GET_correo_by_id_db(correo_id: int) -> Optional[Dict[str, Any]]:
    """
    Obtiene un correo por su ID.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = "SELECT id, nombre, email, `contraseña` FROM correo WHERE id = %s"
                cursor.execute(sql, (correo_id,))
                return cursor.fetchone()
    except Exception as e:
        print(f"❌ Error al obtener correo por id {correo_id}: {e}")
        raise e


def GET_correo_by_email_db(email: str) -> Optional[Dict[str, Any]]:
    """
    Busca un correo por su dirección de email.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = "SELECT id, nombre, email, `contraseña` FROM correo WHERE email = %s"
                cursor.execute(sql, (email,))
                return cursor.fetchone()
    except Exception as e:
        print(f"❌ Error al obtener correo por email {email}: {e}")
        raise e


def GET_all_correos_db() -> List[Dict[str, Any]]:
    """
    Obtiene todos los registros de la tabla 'correo'.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = "SELECT id, nombre, email, `contraseña` FROM correo ORDER BY id DESC"
                cursor.execute(sql)
                return cursor.fetchall()
    except Exception as e:
        print(f"❌ Error al listar correos: {e}")
        raise e


def UPDATE_correo_db(correo_id: int, datos: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """
    Actualiza dinámicamente los campos enviados de un correo por su ID.
    """
    campos_permitidos = {"nombre", "email", "contraseña"}
    updates = []
    valores = []

    for clave, valor in datos.items():
        if clave == "password" and "contraseña" not in datos:
            clave = "contraseña"

        if clave in campos_permitidos and valor is not None:
            updates.append(f"`{clave}` = %s")
            valores.append(valor)

    if not updates:
        return GET_correo_by_id_db(correo_id)

    valores.append(correo_id)

    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = f"UPDATE correo SET {', '.join(updates)} WHERE id = %s"
                cursor.execute(sql, tuple(valores))
                conexion.commit()
        return GET_correo_by_id_db(correo_id)
    except Exception as e:
        print(f"❌ Error al actualizar correo {correo_id}: {e}")
        raise e


def DELETE_correo_db(correo_id: int) -> bool:
    """
    Elimina un correo por su ID. Retorna True si se eliminó, False si no existía.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = "DELETE FROM correo WHERE id = %s"
                cursor.execute(sql, (correo_id,))
                conexion.commit()
                return cursor.rowcount > 0
    except Exception as e:
        print(f"❌ Error al eliminar correo {correo_id}: {e}")
        raise e

# Alias para mantener consistencia de nombres con los otros loaders
GET_correo_db = GET_correo_by_id_db
GETALL_correos_db = GET_all_correos_db