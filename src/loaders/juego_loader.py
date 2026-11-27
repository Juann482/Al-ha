from typing import Optional, List, Dict, Any
from database import GET_DB_CONNECTION

def CREATE_juego_db(juego: Dict[str, Any]) -> Dict[str, Any]:
    """
    Inserta un nuevo juego en la tabla 'juegos'.
    Retorna el diccionario del juego incluyendo el 'id' generado.
    """
    puntos = juego.get("puntos", 0.0)
    v_jugados = juego.get("vJugados", 0)

    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    INSERT INTO juegos (
                        nombre, puesto, calificacion, enlaceAlbum, enlaceDrive, 
                        imagen, correo_id, vJugados, puntos, estado, calidad
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """
                cursor.execute(
                    sql,
                    (
                        juego["nombre"],
                        juego["puesto"],
                        juego["calificacion"],
                        juego["enlaceAlbum"],
                        juego["enlaceDrive"],
                        juego["imagen"],
                        juego["correo_id"],
                        v_jugados,
                        puntos,
                        juego.get("estado", "en proceso"),
                        int(juego.get("calidad", 80)),
                    ),
                )
                conexion.commit()
                juego_id = cursor.lastrowid
                return {"id": juego_id, **juego}
    except Exception as e:
        print(f"❌ Error al crear juego en la base de datos: {e}")
        raise e


def GET_juego_db(juego_id: int) -> Optional[Dict[str, Any]]:
    """
    Obtiene un juego por su ID.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    SELECT id, nombre, puesto, calificacion, enlaceAlbum, 
                           enlaceDrive, imagen, correo_id, vJugados, fechaRegistro, puntos, estado, calidad
                    FROM juegos
                    WHERE id = %s
                """
                cursor.execute(sql, (juego_id,))
                return cursor.fetchone()
    except Exception as e:
        print(f"❌ Error al obtener juego con id {juego_id}: {e}")
        raise e


def GETALL_juegos_db() -> List[Dict[str, Any]]:
    """
    Obtiene todos los registros de la tabla 'juegos'.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    SELECT id, nombre, 
                        puesto, 
                        calificacion, 
                        enlaceAlbum, 
                        enlaceDrive, 
                        imagen, 
                        correo_id, 
                        vJugados, 
                        fechaRegistro, 
                        puntos,
                        estado,
                        calidad
                    FROM juegos
                    ORDER BY id DESC
                """
                cursor.execute(sql)
                return cursor.fetchall()
    except Exception as e:
        print(f"❌ Error al listar juegos: {e}")
        raise e


def GETALL_juegos_con_personajes_db() -> List[Dict[str, Any]]:
    """
    Obtiene todos los registros de 'juegos' enriquecidos con la cantidad de personajes asociados
    y el correo electrónico, ordenados según su puesto numérico.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    SELECT 
                        j.id, j.nombre, j.puesto, j.calificacion, j.enlaceAlbum, j.enlaceDrive, 
                        j.imagen, j.correo_id, j.vJugados, j.fechaRegistro, j.puntos, j.estado, j.calidad,
                        COUNT(p.id) AS total_personajes,
                        c.email AS correo_email
                    FROM juegos j
                    LEFT JOIN personaje p ON p.juego_id = j.id
                    LEFT JOIN correo c ON j.correo_id = c.id
                    GROUP BY j.id
                    ORDER BY 
                        CASE 
                            WHEN j.puesto REGEXP '^[0-9]+$' THEN CAST(j.puesto AS UNSIGNED) 
                            ELSE 999999 
                            END ASC, 
                        j.id ASC
                """
                cursor.execute(sql)
                return cursor.fetchall()
    except Exception as e:
        print(f"❌ Error al listar juegos con personajes: {e}")
        raise e



def GET_juegos_by_correo_id_db(correo_id: int) -> List[Dict[str, Any]]:
    """
    Obtiene todos los juegos asociados a un correo_id específico.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    SELECT id, nombre, puesto, calificacion, enlaceAlbum, 
                           enlaceDrive, imagen, correo_id, vJugados, fechaRegistro, puntos, estado, calidad
                    FROM juegos
                    WHERE correo_id = %s
                    ORDER BY id DESC
                """
                cursor.execute(sql, (correo_id,))
                return cursor.fetchall()
    except Exception as e:
        print(f"❌ Error al obtener juegos del correo_id {correo_id}: {e}")
        raise e


def UPDATE_juego_db(juego_id: int, datos: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """
    Actualiza dinámicamente los campos enviados de un juego por su ID.
    """
    campos_permitidos = {
        "nombre", "puesto", "calificacion", "enlaceAlbum", 
        "enlaceDrive", "imagen", "correo_id", "vJugados", "puntos", "estado", "calidad"
    }
    updates = []
    valores = []

    for clave, valor in datos.items():
        if clave in campos_permitidos and valor is not None:
            updates.append(f"`{clave}` = %s")
            valores.append(valor)

    if not updates:
        return GET_juego_db(juego_id)

    valores.append(juego_id)

    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = f"UPDATE juegos SET {', '.join(updates)} WHERE id = %s"
                cursor.execute(sql, tuple(valores))
                conexion.commit()
        return GET_juego_db(juego_id)
    except Exception as e:
        print(f"❌ Error al actualizar juego {juego_id}: {e}")
        raise e


def DELETE_juego_db(juego_id: int) -> bool:
    """
    Elimina un juego por su ID. Retorna True si se eliminó, False si no existía.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = "DELETE FROM juegos WHERE id = %s"
                cursor.execute(sql, (juego_id,))
                conexion.commit()
                return cursor.rowcount > 0
    except Exception as e:
        print(f"❌ Error al eliminar juego {juego_id}: {e}")
        raise e