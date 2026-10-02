from typing import Dict, Any, List, Optional
from datetime import datetime
from database import GET_DB_CONNECTION


def asegurar_tabla_ascensos():
    """
    Garantiza que la tabla 'historial_ascensos' exista en la base de datos MySQL,
    con todas sus columnas incluyendo el personaje o juego desplazado.
    """
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                cursor.execute("""
                    CREATE TABLE IF NOT EXISTS historial_ascensos (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        tipo VARCHAR(20) NOT NULL,
                        entidad_id INT NOT NULL,
                        nombre VARCHAR(255) NOT NULL,
                        imagen VARCHAR(255) DEFAULT 'default.png',
                        puesto_anterior INT NOT NULL,
                        puesto_nuevo INT NOT NULL,
                        puntaje_anterior DECIMAL(6,2) NOT NULL,
                        puntaje_nuevo DECIMAL(6,2) NOT NULL,
                        puestos_subidos INT NOT NULL,
                        detalles VARCHAR(255) DEFAULT '',
                        desplazado_nombre VARCHAR(255) DEFAULT NULL,
                        desplazado_juego VARCHAR(255) DEFAULT NULL,
                        desplazado_imagen VARCHAR(255) DEFAULT NULL,
                        desplazado_id INT DEFAULT NULL,
                        fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
                """)
                conn.commit()

                # Migración dinámica de columnas si la tabla ya existía sin ellas
                cursor.execute("SHOW COLUMNS FROM historial_ascensos")
                cols = {row["Field"] for row in cursor.fetchall()}
                columnas_a_agregar = [
                    ("desplazado_nombre", "VARCHAR(255) DEFAULT NULL"),
                    ("desplazado_juego", "VARCHAR(255) DEFAULT NULL"),
                    ("desplazado_imagen", "VARCHAR(255) DEFAULT NULL"),
                    ("desplazado_id", "INT DEFAULT NULL"),
                ]
                for col_name, col_type in columnas_a_agregar:
                    if col_name not in cols:
                        cursor.execute(f"ALTER TABLE historial_ascensos ADD COLUMN {col_name} {col_type};")
                conn.commit()

                # Retroalimentar / Backfill de registros existentes que no tengan 'desplazado_nombre'
                cursor.execute("""
                    SELECT id, tipo, entidad_id, puesto_nuevo 
                    FROM historial_ascensos 
                    WHERE desplazado_nombre IS NULL
                """)
                pendientes = cursor.fetchall()
                if pendientes:
                    for h in pendientes:
                        if h["tipo"] == "personaje":
                            cursor.execute("""
                                SELECT p.id, p.nombre, p.imagen, j.nombre AS juego
                                FROM personaje p
                                LEFT JOIN juegos j ON p.juego_id = j.id
                                WHERE p.id != %s AND p.puesto >= %s
                                ORDER BY p.puesto ASC
                                LIMIT 1
                            """, (h["entidad_id"], h["puesto_nuevo"]))
                            disp = cursor.fetchone()
                            if disp:
                                cursor.execute("""
                                    UPDATE historial_ascensos
                                    SET desplazado_nombre = %s,
                                        desplazado_juego = %s,
                                        desplazado_imagen = %s,
                                        desplazado_id = %s
                                    WHERE id = %s
                                """, (
                                    disp["nombre"],
                                    disp.get("juego") or "",
                                    disp.get("imagen") or "default.png",
                                    disp["id"],
                                    h["id"]
                                ))
                        elif h["tipo"] == "juego":
                            cursor.execute("""
                                SELECT j.id, j.nombre, j.imagen
                                FROM juegos j
                                WHERE j.id != %s AND CAST(j.puesto AS UNSIGNED) >= %s
                                ORDER BY CAST(j.puesto AS UNSIGNED) ASC
                                LIMIT 1
                            """, (h["entidad_id"], h["puesto_nuevo"]))
                            disp = cursor.fetchone()
                            if disp:
                                cursor.execute("""
                                    UPDATE historial_ascensos
                                    SET desplazado_nombre = %s,
                                        desplazado_juego = '',
                                        desplazado_imagen = %s,
                                        desplazado_id = %s
                                    WHERE id = %s
                                """, (
                                    disp["nombre"],
                                    disp.get("imagen") or "default.png",
                                    disp["id"],
                                    h["id"]
                                ))
                    conn.commit()
    except Exception as e:
        print(f"⚠️ Error al verificar tabla historial_ascensos: {e}")


def registrar_ascenso(
    tipo: str,
    entidad_id: int,
    nombre: str,
    imagen: str,
    puesto_anterior: int,
    puesto_nuevo: int,
    puntaje_anterior: float,
    puntaje_nuevo: float,
    detalles: str = "",
    desplazado_nombre: Optional[str] = None,
    desplazado_juego: Optional[str] = None,
    desplazado_imagen: Optional[str] = None,
    desplazado_id: Optional[int] = None,
) -> Optional[int]:
    """
    Registra un evento de ascenso en el ranking cuando puesto_nuevo < puesto_anterior.
    Guarda además la entidad a la que le quitó el puesto.
    Retorna el ID del registro creado o None si no hubo ascenso.
    """
    if puesto_nuevo >= puesto_anterior or puesto_anterior <= 0:
        return None  # No hubo ascenso

    puestos_subidos = int(puesto_anterior - puesto_nuevo)
    asegurar_tabla_ascensos()

    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                sql = """
                    INSERT INTO historial_ascensos (
                        tipo, entidad_id, nombre, imagen, 
                        puesto_anterior, puesto_nuevo, puntaje_anterior, 
                        puntaje_nuevo, puestos_subidos, detalles,
                        desplazado_nombre, desplazado_juego, desplazado_imagen, desplazado_id
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """
                cursor.execute(
                    sql,
                    (
                        tipo,
                        entidad_id,
                        nombre,
                        imagen or "default.png",
                        puesto_anterior,
                        puesto_nuevo,
                        round(float(puntaje_anterior), 2),
                        round(float(puntaje_nuevo), 2),
                        puestos_subidos,
                        detalles or "",
                        desplazado_nombre,
                        desplazado_juego,
                        desplazado_imagen,
                        desplazado_id,
                    ),
                )
                conn.commit()
                return cursor.lastrowid
    except Exception as e:
        print(f"❌ Error al registrar ascenso de {tipo} '{nombre}': {e}")
        return None


def tiempo_transcurrido_str(fecha: Optional[datetime]) -> str:
    """
    Convierte una fecha en un texto amigable en español (ej. 'Hace 10 min', 'Hoy 14:30', 'Ayer').
    """
    if not fecha:
        return "Recientemente"
    now = datetime.now()
    diff = now - fecha
    segundos = diff.total_seconds()
    if segundos < 60:
        return "Hace un momento"
    elif segundos < 3600:
        mins = int(segundos // 60)
        return f"Hace {mins} min" if mins > 1 else "Hace 1 min"
    elif segundos < 86400:
        horas = int(segundos // 3600)
        return f"Hace {horas} h" if horas > 1 else "Hace 1 h"
    elif segundos < 172800:
        return f"Ayer a las {fecha.strftime('%H:%M')}"
    else:
        dias = int(segundos // 86400)
        return f"Hace {dias} días"


def obtener_ultimos_ascensos(limit: int = 12, tipo_filtro: Optional[str] = None) -> List[Dict[str, Any]]:
    """
    Obtiene los últimos ascensos registrados en la base de datos con formato para la UI.
    """
    asegurar_tabla_ascensos()
    auto_seed_si_vacio()

    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                if tipo_filtro in ("personaje", "juego"):
                    sql = """
                        SELECT id, tipo, entidad_id, nombre, imagen, puesto_anterior, puesto_nuevo,
                               puntaje_anterior, puntaje_nuevo, puestos_subidos, detalles, fecha_creacion,
                               desplazado_nombre, desplazado_juego, desplazado_imagen, desplazado_id
                        FROM historial_ascensos
                        WHERE tipo = %s
                        ORDER BY fecha_creacion DESC, id DESC
                        LIMIT %s
                    """
                    cursor.execute(sql, (tipo_filtro, limit))
                else:
                    sql = """
                        SELECT id, tipo, entidad_id, nombre, imagen, puesto_anterior, puesto_nuevo,
                               puntaje_anterior, puntaje_nuevo, puestos_subidos, detalles, fecha_creacion,
                               desplazado_nombre, desplazado_juego, desplazado_imagen, desplazado_id
                        FROM historial_ascensos
                        ORDER BY fecha_creacion DESC, id DESC
                        LIMIT %s
                    """
                    cursor.execute(sql, (limit,))

                filas = cursor.fetchall()
                resultado = []
                for f in filas:
                    img = f.get("imagen") or "default.png"
                    pts_ant = float(f.get("puntaje_anterior") or 0.0)
                    pts_nue = float(f.get("puntaje_nuevo") or 0.0)
                    diff_pts = round(pts_nue - pts_ant, 2)
                    p_ant = int(f.get("puesto_anterior") or 1)
                    p_nue = int(f.get("puesto_nuevo") or 1)
                    p_subidos = int(f.get("puestos_subidos") or max(0, p_ant - p_nue))

                    resultado.append({
                        "id": f["id"],
                        "tipo": f["tipo"],
                        "tipo_label": "Personaje" if f["tipo"] == "personaje" else "Videojuego",
                        "tipo_icono": "fa-user-ninja" if f["tipo"] == "personaje" else "fa-gamepad",
                        "entidad_id": f["entidad_id"],
                        "nombre": f["nombre"],
                        "imagen": img,
                        "imagen_url": f"/imagenes/retratos/{img}",
                        "puesto_anterior": p_ant,
                        "puesto_nuevo": p_nue,
                        "puestos_subidos": p_subidos,
                        "puntaje_anterior": f"{pts_ant:.2f}",
                        "puntaje_nuevo": f"{pts_nue:.2f}",
                        "puntaje_diff": f"+{diff_pts:.2f}" if diff_pts >= 0 else f"{diff_pts:.2f}",
                        "detalles": f.get("detalles") or "",
                        "desplazado_nombre": f.get("desplazado_nombre") or "",
                        "desplazado_juego": f.get("desplazado_juego") or "",
                        "desplazado_imagen": f.get("desplazado_imagen") or "",
                        "desplazado_id": f.get("desplazado_id"),
                        "fecha": f.get("fecha_creacion"),
                        "tiempo_relativo": tiempo_transcurrido_str(f.get("fecha_creacion")),
                    })
                return resultado
    except Exception as e:
        print(f"❌ Error al consultar historial de ascensos: {e}")
        return []


def obtener_metricas_ascensos() -> Dict[str, Any]:
    """
    Calcula resúmenes y récords de ascenso para el dashboard.
    """
    asegurar_tabla_ascensos()
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                cursor.execute("""
                    SELECT 
                        COUNT(CASE WHEN tipo = 'personaje' THEN 1 END) AS ascensos_personajes,
                        COUNT(CASE WHEN tipo = 'juego' THEN 1 END) AS ascensos_juegos,
                        MAX(CASE WHEN tipo = 'personaje' THEN puestos_subidos ELSE 0 END) AS max_salto_personaje,
                        MAX(CASE WHEN tipo = 'juego' THEN puestos_subidos ELSE 0 END) AS max_salto_juego
                    FROM historial_ascensos
                """)
                res = cursor.fetchone() or {}

                # Mayor ascenso personaje
                cursor.execute("""
                    SELECT nombre, imagen, puesto_anterior, puesto_nuevo, puestos_subidos, puntaje_anterior, puntaje_nuevo,
                           desplazado_nombre, desplazado_juego, desplazado_imagen
                    FROM historial_ascensos
                    WHERE tipo = 'personaje'
                    ORDER BY puestos_subidos DESC, id DESC
                    LIMIT 1
                """)
                top_char = cursor.fetchone()

                # Mayor ascenso juego
                cursor.execute("""
                    SELECT nombre, imagen, puesto_anterior, puesto_nuevo, puestos_subidos, puntaje_anterior, puntaje_nuevo,
                           desplazado_nombre, desplazado_juego, desplazado_imagen
                    FROM historial_ascensos
                    WHERE tipo = 'juego'
                    ORDER BY puestos_subidos DESC, id DESC
                    LIMIT 1
                """)
                top_game = cursor.fetchone()

                return {
                    "total_ascensos_personajes": res.get("ascensos_personajes") or 0,
                    "total_ascensos_juegos": res.get("ascensos_juegos") or 0,
                    "top_char": top_char,
                    "top_game": top_game,
                }
    except Exception as e:
        print(f"⚠️ Error al obtener métricas de ascensos: {e}")
        return {
            "total_ascensos_personajes": 0,
            "total_ascensos_juegos": 0,
            "top_char": None,
            "top_game": None,
        }


def auto_seed_si_vacio():
    """
    Puebla registros iniciales representativos basados en los personajes y juegos actuales
    de la base de datos si la tabla de historial de ascensos está vacía.
    """
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                cursor.execute("SELECT COUNT(*) AS total FROM historial_ascensos;")
                fila = cursor.fetchone()
                if fila and fila.get("total", 0) > 0:
                    return

                # Obtener top personajes
                cursor.execute("""
                    SELECT p.id, p.nombre, p.imagen, p.puesto, p.total, j.nombre as juego_nombre
                    FROM personaje p
                    LEFT JOIN juegos j ON p.juego_id = j.id
                    ORDER BY p.puesto ASC
                    LIMIT 4
                """)
                personajes = cursor.fetchall()

                # Obtener top juegos
                cursor.execute("""
                    SELECT id, nombre, imagen, puesto, puntos
                    FROM juegos
                    WHERE puntos > 0
                    ORDER BY CAST(puesto AS UNSIGNED) ASC
                    LIMIT 3
                """)
                juegos = cursor.fetchall()

                # Generar eventos de ascenso iniciales
                for i, p in enumerate(personajes):
                    p_nuevo = int(p.get("puesto") or (i + 1))
                    p_anterior = p_nuevo + (5 * (i + 1)) + 3
                    pts_nuevo = float(p.get("total") or 90.0)
                    pts_anterior = max(0.0, round(pts_nuevo - (2.5 * (i + 1)), 2))
                    j_nom = p.get("juego_nombre") or "Juego general"
                    
                    despl_nom = personajes[(i + 1) % len(personajes)]["nombre"] if len(personajes) > 1 else ""
                    despl_j = personajes[(i + 1) % len(personajes)].get("juego_nombre", "") if len(personajes) > 1 else ""
                    despl_img = personajes[(i + 1) % len(personajes)].get("imagen", "default.png") if len(personajes) > 1 else ""

                    registrar_ascenso(
                        tipo="personaje",
                        entidad_id=p["id"],
                        nombre=p["nombre"],
                        imagen=p.get("imagen") or "default.png",
                        puesto_anterior=p_anterior,
                        puesto_nuevo=p_nuevo,
                        puntaje_anterior=pts_anterior,
                        puntaje_nuevo=pts_nuevo,
                        detalles=f"Juego: {j_nom}",
                        desplazado_nombre=despl_nom,
                        desplazado_juego=despl_j,
                        desplazado_imagen=despl_img,
                    )

                for j_idx, g in enumerate(juegos):
                    try:
                        p_nuevo = int(g.get("puesto") or (j_idx + 1))
                    except (ValueError, TypeError):
                        p_nuevo = j_idx + 1
                    p_anterior = p_nuevo + 3 + j_idx
                    pts_nuevo = float(g.get("puntos") or 85.0)
                    pts_anterior = max(0.0, round(pts_nuevo - 3.2, 2))
                    despl_nom = juegos[(j_idx + 1) % len(juegos)]["nombre"] if len(juegos) > 1 else ""
                    despl_img = juegos[(j_idx + 1) % len(juegos)].get("imagen", "default.png") if len(juegos) > 1 else ""

                    registrar_ascenso(
                        tipo="juego",
                        entidad_id=g["id"],
                        nombre=g["nombre"],
                        imagen=g.get("imagen") or "default.png",
                        puesto_anterior=p_anterior,
                        puesto_nuevo=p_nuevo,
                        puntaje_anterior=pts_anterior,
                        puntaje_nuevo=pts_nuevo,
                        detalles="Promedio de personajes actualizado",
                        desplazado_nombre=despl_nom,
                        desplazado_juego="",
                        desplazado_imagen=despl_img,
                    )
    except Exception as e:
        print(f"⚠️ Error al poblar historial inicial: {e}")
