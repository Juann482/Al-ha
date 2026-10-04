from typing import Any, Optional, Dict, List
from database import GET_DB_CONNECTION

def CREATE_personaje_db(personaje: Dict[str, Any]) -> Dict[str, Any]:
    """
    Inserta un nuevo personaje en la tabla 'personaje'.
    Retorna el diccionario del personaje incluyendo el 'id' generado.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    INSERT INTO personaje (
                        cabello, caracteristica, cuerpo, imagen, nombre, piel, 
                        puesto, sex, `tamCulo`, `tamTetas`, tamano, total, 
                        valor1, valor2, valor3, juego_id
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """
                cursor.execute(
                    sql,
                    (
                        personaje["cabello"],
                        personaje["caracteristica"],
                        personaje["cuerpo"],
                        personaje["imagen"],
                        personaje["nombre"],
                        personaje["piel"],
                        personaje["puesto"],
                        personaje["sex"],
                        personaje["tamCulo"],
                        personaje["tamTetas"],
                        personaje["tamano"],
                        personaje["total"],
                        personaje["valor1"],
                        personaje["valor2"],
                        personaje["valor3"],
                        personaje["juego_id"],
                    ),
                )
                conexion.commit()
                personaje_id = cursor.lastrowid
                return {"id": personaje_id, **personaje}
    except Exception as e:
        print(f"[ERROR] Error al crear personaje en la base de datos: {e}")
        raise e


def GET_personaje_db(personaje_id: int) -> Optional[Dict[str, Any]]:
    """
    Obtiene un personaje por su ID.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    SELECT id, cabello, caracteristica, cuerpo, imagen, nombre, 
                           piel, puesto, sex, `tamCulo`, `tamTetas`, tamano, total, 
                           valor1, valor2, valor3, juego_id
                    FROM personaje
                    WHERE id = %s
                """
                cursor.execute(sql, (personaje_id,))
                return cursor.fetchone()
    except Exception as e:
        print(f"[ERROR] Error al obtener personaje con id {personaje_id}: {e}")
        raise e


def GET_personaje_by_puesto_db(puesto: int) -> Optional[Dict[str, Any]]:
    """
    Obtiene un personaje por su puesto único.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    SELECT id, cabello, caracteristica, cuerpo, imagen, nombre, 
                           piel, puesto, sex, `tamCulo`, `tamTetas`, tamano, total, 
                           valor1, valor2, valor3, juego_id
                    FROM personaje
                    WHERE puesto = %s
                """
                cursor.execute(sql, (puesto,))
                return cursor.fetchone()
    except Exception as e:
        print(f"[ERROR] Error al obtener personaje por puesto {puesto}: {e}")
        raise e


def GETALL_personajes_db() -> List[Dict[str, Any]]:
    """
    Obtiene todos los registros de la tabla 'personaje' ordenados por puesto.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    SELECT p.id, p.cabello, p.caracteristica, p.cuerpo, p.imagen, p.nombre, 
                           p.piel, p.puesto, p.sex, p.`tamCulo`, p.`tamTetas`, p.tamano, p.total, 
                           p.valor1, p.valor2, p.valor3, p.juego_id,
                           j.nombre as juego_nombre
                    FROM personaje p
                    LEFT JOIN juegos j ON p.juego_id = j.id
                    ORDER BY p.puesto ASC, p.id ASC
                """
                cursor.execute(sql)
                return cursor.fetchall()
    except Exception as e:
        print(f"[ERROR] Error al listar personajes: {e}")
        raise e


def GET_personajes_by_juego_id_db(juego_id: int) -> List[Dict[str, Any]]:
    """
    Obtiene todos los personajes asociados a un juego_id específico.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = """
                    SELECT id, cabello, caracteristica, cuerpo, imagen, nombre, 
                           piel, puesto, sex, `tamCulo`, `tamTetas`, tamano, total, 
                           valor1, valor2, valor3, juego_id
                    FROM personaje
                    WHERE juego_id = %s
                    ORDER BY puesto ASC
                """
                cursor.execute(sql, (juego_id,))
                return cursor.fetchall()
    except Exception as e:
        print(f"[ERROR] Error al obtener personajes del juego_id {juego_id}: {e}")
        raise e


def UPDATE_personaje_db(personaje_id: int, datos: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """
    Actualiza dinámicamente los campos enviados de un personaje por su ID.
    """
    campos_permitidos = {
        "cabello", "caracteristica", "cuerpo", "imagen", "nombre", 
        "piel", "puesto", "sex", "tamCulo", "tamTetas", "tamano", 
        "total", "valor1", "valor2", "valor3", "juego_id"
    }
    updates = []
    valores = []

    for clave, valor in datos.items():
        if clave in campos_permitidos and valor is not None:
            updates.append(f"`{clave}` = %s")
            valores.append(valor)

    if not updates:
        return GET_personaje_db(personaje_id)

    valores.append(personaje_id)

    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = f"UPDATE personaje SET {', '.join(updates)} WHERE id = %s"
                cursor.execute(sql, tuple(valores))
                conexion.commit()
        return GET_personaje_db(personaje_id)
    except Exception as e:
        print(f"[ERROR] Error al actualizar personaje {personaje_id}: {e}")
        raise e


def DELETE_personaje_db(personaje_id: int) -> bool:
    """
    Elimina un personaje por su ID. Retorna True si se eliminó, False si no existía.
    """
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                sql = "DELETE FROM personaje WHERE id = %s"
                cursor.execute(sql, (personaje_id,))
                conexion.commit()
                return cursor.rowcount > 0
    except Exception as e:
        print(f"[ERROR] Error al eliminar personaje {personaje_id}: {e}")
        raise e


def REORGANIZAR_PUESTOS_DB(retornar_detalles: bool = False):
    """
    Reorganiza y asigna secuencialmente los puestos (1, 2, 3... N) a todos los personajes
    en la base de datos según su total ponderado descendente (y valores de desempate).
    Retorna la cantidad de personajes actualizados, o (cantidad, detalles_cambios) si retornar_detalles=True.
    """
    from src.transformers.personaje_transformer import calcular_total_personaje
    try:
        with GET_DB_CONNECTION() as conexion:
            with conexion.cursor() as cursor:
                cursor.execute("""
                    SELECT p.id, p.puesto, p.total, p.valor1, p.valor2, p.valor3,
                           p.nombre, p.imagen, j.nombre AS juego_nombre
                    FROM personaje p
                    LEFT JOIN juegos j ON p.juego_id = j.id
                """)
                personajes = cursor.fetchall()
                if not personajes:
                    return (0, {}) if retornar_detalles else 0

                for p in personajes:
                    if p.get("total") is None:
                        p["total"] = calcular_total_personaje(p.get("valor1", 0), p.get("valor2", 0), p.get("valor3", 0))

                # Diccionario con el personaje que ocupaba cada puesto antes de reorganizar
                antiguos_por_puesto = {}
                for p in personajes:
                    try:
                        p_val = int(p.get("puesto")) if p.get("puesto") is not None else None
                        if p_val is not None:
                            antiguos_por_puesto[p_val] = p
                    except (ValueError, TypeError):
                        pass

                personajes.sort(
                    key=lambda p: (
                        float(p.get("total", 0)),
                        float(p.get("valor3", 0)),
                        float(p.get("valor2", 0)),
                        float(p.get("valor1", 0)),
                        -int(p.get("id", 0))
                    ),
                    reverse=True
                )

                # Desplazamiento temporal para no violar UNIQUE
                cursor.execute("UPDATE personaje SET puesto = puesto + 100000;")

                detalles_cambios = {}
                todos_los_cambios = {}
                for index, p in enumerate(personajes, start=1):
                    cursor.execute("UPDATE personaje SET puesto = %s WHERE id = %s;", (index, p["id"]))
                    old_p = int(p.get("puesto") or 999999)
                    if index != old_p and old_p < 90000:
                        todos_los_cambios[p["id"]] = {
                            "puesto_anterior": old_p,
                            "puesto_nuevo": index,
                        }
                    if index < old_p:
                        desplazado = antiguos_por_puesto.get(index)
                        if desplazado and desplazado.get("id") == p.get("id"):
                            desplazado = None
                        detalles_cambios[p["id"]] = {
                            "puesto_anterior": old_p,
                            "puesto_nuevo": index,
                            "desplazado_id": desplazado.get("id") if desplazado else None,
                            "desplazado_nombre": desplazado.get("nombre") if desplazado else None,
                            "desplazado_juego": desplazado.get("juego_nombre") if desplazado else None,
                            "desplazado_imagen": desplazado.get("imagen") if desplazado else None,
                        }

                conexion.commit()

                try:
                    from src.services.logros_service import registrar_cambio_puestos_logros
                    registrar_cambio_puestos_logros(todos_los_cambios)
                except Exception as ex_logro:
                    print(f"⚠️ Error actualizando logros tras reorganización: {ex_logro}")

                if retornar_detalles:
                    return len(personajes), detalles_cambios
                return len(personajes)
    except Exception as e:
        print(f"[ERROR] Error al reorganizar puestos de personajes: {e}")
        raise e
