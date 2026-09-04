from typing import Any, Optional, Dict, List
from database import GET_DB_CONNECTION

def CREATE_destacado_db(destacado: Dict[str, Any]) -> Dict[str, Any]:
    """
    Inserta un nuevo registro en la tabla 'destacados'.
    Retorna el diccionario del destacado incluyendo el 'id' generado.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    INSERT INTO destacados (categoria, imagen, tipo, personaje_id)
                    VALUES (%s, %s, %s, %s)
                """
                cursor.execute(
                    sql,
                    (
                        destacado["categoria"],
                        destacado["imagen"],
                        destacado["tipo"],
                        destacado["personaje_id"],
                    ),
                )
                conexion.commit()
                destacado_id = cursor.lastrowid
                return {"id": destacado_id, **destacado}
    except Exception as e:
        print(f"❌ Error al crear destacado en la base de datos: {e}")
        raise e


def GET_destacado_db(destacado_id: int) -> Optional[Dict[str, Any]]:
    """
    Obtiene un destacado por su ID.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    SELECT id, categoria, imagen, tipo, personaje_id
                    FROM destacados
                    WHERE id = %s
                """
                cursor.execute(sql, (destacado_id,))
                return cursor.fetchone()
    except Exception as e:
        print(f"❌ Error al obtener destacado con id {destacado_id}: {e}")
        raise e


def GETALL_destacados_db() -> List[Dict[str, Any]]:
    """
    Obtiene todos los registros de la tabla 'destacados'.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    SELECT id, categoria, imagen, tipo, personaje_id
                    FROM destacados
                    ORDER BY id DESC
                """
                cursor.execute(sql)
                return cursor.fetchall()
    except Exception as e:
        print(f"❌ Error al listar destacados: {e}")
        raise e


def GET_destacados_by_personaje_id_db(personaje_id: int) -> List[Dict[str, Any]]:
    """
    Obtiene todos los destacados asociados a un personaje_id.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    SELECT id, categoria, imagen, tipo, personaje_id
                    FROM destacados
                    WHERE personaje_id = %s
                    ORDER BY id DESC
                """
                cursor.execute(sql, (personaje_id,))
                return cursor.fetchall()
    except Exception as e:
        print(f"❌ Error al obtener destacados del personaje_id {personaje_id}: {e}")
        raise e


def UPDATE_destacado_db(destacado_id: int, datos: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """
    Actualiza dinámicamente los campos enviados de un destacado por su ID.
    """
    campos_permitidos = {"categoria", "imagen", "tipo", "personaje_id"}
    updates = []
    valores = []

    for clave, valor in datos.items():
        if clave in campos_permitidos and valor is not None:
            updates.append(f"`{clave}` = %s")
            valores.append(valor)

    if not updates:
        return GET_destacado_db(destacado_id)

    valores.append(destacado_id)

    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = f"UPDATE destacados SET {', '.join(updates)} WHERE id = %s"
                cursor.execute(sql, tuple(valores))
                conexion.commit()
        return GET_destacado_db(destacado_id)
    except Exception as e:
        print(f"❌ Error al actualizar destacado {destacado_id}: {e}")
        raise e


def DELETE_destacado_db(destacado_id: int) -> bool:
    """
    Elimina un destacado por su ID. Retorna True si se eliminó, False si no existía.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = "DELETE FROM destacados WHERE id = %s"
                cursor.execute(sql, (destacado_id,))
                conexion.commit()
                return cursor.rowcount > 0
    except Exception as e:
        print(f"❌ Error al eliminar destacado {destacado_id}: {e}")
        raise e