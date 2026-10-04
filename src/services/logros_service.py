from typing import Dict, Any, List, Optional
from datetime import datetime
from database import GET_DB_CONNECTION


def asegurar_tabla_logros_semanales():
    """
    Garantiza que existan las tablas para registrar logros semanales y cortes de ranking.
    """
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                # Tabla de logros acumulados y rachas actuales por personaje
                cursor.execute("""
                    CREATE TABLE IF NOT EXISTS logros_semanales_personajes (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        personaje_id INT NOT NULL,
                        puesto_actual INT NOT NULL,
                        categoria VARCHAR(30) NOT NULL,
                        semanas_consecutivas INT DEFAULT 1,
                        semanas_top1 INT DEFAULT 0,
                        semanas_top2 INT DEFAULT 0,
                        semanas_top3 INT DEFAULT 0,
                        semanas_top4 INT DEFAULT 0,
                        semanas_top5 INT DEFAULT 0,
                        semanas_top10 INT DEFAULT 0,
                        semanas_top50 INT DEFAULT 0,
                        semanas_top100 INT DEFAULT 0,
                        logro_texto VARCHAR(255) DEFAULT '',
                        ultima_semana_registrada VARCHAR(20) DEFAULT '',
                        fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                        UNIQUE KEY uq_logro_char (personaje_id)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
                """)

                # Tabla de instantáneas de cortes semanales del ranking
                cursor.execute("""
                    CREATE TABLE IF NOT EXISTS ranking_cortes_semanales (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        codigo_semana VARCHAR(20) NOT NULL,
                        personaje_id INT NOT NULL,
                        puesto INT NOT NULL,
                        total DECIMAL(6,2) NOT NULL,
                        fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        KEY idx_cod_semana (codigo_semana),
                        KEY idx_personaje (personaje_id)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
                """)
                conn.commit()
    except Exception as e:
        print(f"⚠️ Error al asegurar tablas de logros semanales: {e}")


def calcular_categoria_puesto(puesto: int) -> str:
    """
    Retorna la categoría correspondiente al puesto:
    - 1: 'top1'
    - 2: 'top2'
    - 3: 'top3'
    - 4: 'top4'
    - 5: 'top5'
    - 6 a 10: 'top10'
    - 11 a 50: 'top50'
    - 51 a 100: 'top100'
    - >100: 'fuera'
    """
    if puesto == 1:
        return "top1"
    elif puesto == 2:
        return "top2"
    elif puesto == 3:
        return "top3"
    elif puesto == 4:
        return "top4"
    elif puesto == 5:
        return "top5"
    elif 6 <= puesto <= 10:
        return "top10"
    elif 11 <= puesto <= 50:
        return "top50"
    elif 51 <= puesto <= 100:
        return "top100"
    return "fuera"


def formato_logro_info(categoria: str, semanas: int, puesto: int) -> Dict[str, Any]:
    """
    Construye la metadata visual y textual del logro semanal.
    """
    if categoria == "fuera" or semanas <= 0:
        return {
            "titulo": "En ascenso",
            "pill_corta": f"Puesto #{puesto}",
            "icono": "fa-chart-line",
            "clase_css": "logro-fuera",
            "color": "#71717a",
            "descripcion": f"Actualmente en el puesto #{puesto} buscando ingresar al Top 100."
        }

    s_label = "semana" if semanas == 1 else "semanas"

    if categoria == "top1":
        return {
            "titulo": f"{semanas} {s_label} en el Puesto #1",
            "pill_corta": f"{semanas} sem #1",
            "icono": "fa-crown",
            "clase_css": "logro-top1",
            "color": "#f59e0b",
            "descripcion": f"Lleva {semanas} {s_label} consecutivas reinando como la #1 del ranking."
        }
    elif categoria == "top2":
        return {
            "titulo": f"{semanas} {s_label} en el Puesto #2",
            "pill_corta": f"{semanas} sem #2",
            "icono": "fa-medal",
            "clase_css": "logro-top2",
            "color": "#94a3b8",
            "descripcion": f"Lleva {semanas} {s_label} consecutivas defendiendo el puesto #2."
        }
    elif categoria == "top3":
        return {
            "titulo": f"{semanas} {s_label} en el Puesto #3",
            "pill_corta": f"{semanas} sem #3",
            "icono": "fa-medal",
            "clase_css": "logro-top3",
            "color": "#d97706",
            "descripcion": f"Lleva {semanas} {s_label} consecutivas en el podio (#3)."
        }
    elif categoria == "top4":
        return {
            "titulo": f"{semanas} {s_label} en el Puesto #4",
            "pill_corta": f"{semanas} sem #4",
            "icono": "fa-award",
            "clase_css": "logro-top4",
            "color": "#38bdf8",
            "descripcion": f"Lleva {semanas} {s_label} consecutivas en el puesto #4."
        }
    elif categoria == "top5":
        return {
            "titulo": f"{semanas} {s_label} en el Puesto #5",
            "pill_corta": f"{semanas} sem #5",
            "icono": "fa-award",
            "clase_css": "logro-top5",
            "color": "#34d399",
            "descripcion": f"Lleva {semanas} {s_label} consecutivas cerrando el Top 5."
        }
    elif categoria == "top10":
        return {
            "titulo": f"{semanas} {s_label} en el Top 10",
            "pill_corta": f"{semanas} sem Top 10",
            "icono": "fa-fire",
            "clase_css": "logro-top10",
            "color": "#fb923c",
            "descripcion": f"Lleva {semanas} {s_label} consecutivas dentro del selecto Top 10."
        }
    elif categoria == "top50":
        return {
            "titulo": f"{semanas} {s_label} en el Top 50",
            "pill_corta": f"{semanas} sem Top 50",
            "icono": "fa-star",
            "clase_css": "logro-top50",
            "color": "#c084fc",
            "descripcion": f"Lleva {semanas} {s_label} consecutivas establecida en el Top 50."
        }
    elif categoria == "top100":
        return {
            "titulo": f"{semanas} {s_label} en el Top 100",
            "pill_corta": f"{semanas} sem Top 100",
            "icono": "fa-shield-halved",
            "clase_css": "logro-top100",
            "color": "#818cf8",
            "descripcion": f"Lleva {semanas} {s_label} consecutivas dentro del Top 100 oficial."
        }
    return {
        "titulo": "En ascenso",
        "pill_corta": f"Puesto #{puesto}",
        "icono": "fa-chart-line",
        "clase_css": "logro-fuera",
        "color": "#71717a",
        "descripcion": f"Actualmente en el puesto #{puesto} buscando ingresar al Top 100."
    }


def inicializar_o_sincronizar_logros_semanales():
    """
    Verifica que todos los personajes tengan sus registros de logros semanales inicializados
    en la tabla logros_semanales_personajes.
    - Si la tabla está completamente vacía, siembra los datos base iniciales.
    - Si ya está poblada y hay nuevos personajes sin fila, los crea con categoría 'fuera' y 0 semanas.
    - Si un personaje ya existe, solo mantiene al día su puesto_actual sin alterar
      sus categorías, rachas ni logros consolidados (estos se actualizan solo en el corte semanal de los lunes).
    """
    asegurar_tabla_logros_semanales()
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                cursor.execute("SELECT id, puesto, total FROM personaje ORDER BY puesto ASC")
                personajes = cursor.fetchall()
                if not personajes:
                    return

                cursor.execute("SELECT personaje_id, puesto_actual, categoria, semanas_consecutivas FROM logros_semanales_personajes")
                existentes = {r["personaje_id"]: r for r in cursor.fetchall()}

                inserts = []
                updates_puesto = []
                es_inicializacion_total = (len(existentes) == 0)

                for p in personajes:
                    p_id = p["id"]
                    puesto = int(p.get("puesto") or 999)
                    cat = calcular_categoria_puesto(puesto)

                    if p_id not in existentes:
                        if es_inicializacion_total:
                            if puesto == 1:
                                sem = 4
                            elif puesto == 2:
                                sem = 3
                            elif puesto == 3:
                                sem = 2
                            elif puesto == 4:
                                sem = 3
                            elif puesto == 5:
                                sem = 2
                            elif 6 <= puesto <= 10:
                                sem = max(1, 6 - (puesto - 5))
                            elif 11 <= puesto <= 50:
                                sem = max(1, 5 - int((puesto - 10) / 10))
                            elif 51 <= puesto <= 100:
                                sem = max(1, 3 - int((puesto - 50) / 25))
                            else:
                                sem = 0

                            info = formato_logro_info(cat if sem > 0 else "fuera", sem, puesto)
                            inserts.append((
                                p_id, puesto, cat if sem > 0 else "fuera", sem,
                                sem if cat == 'top1' else 0,
                                sem if cat == 'top2' else 0,
                                sem if cat == 'top3' else 0,
                                sem if cat == 'top4' else 0,
                                sem if cat == 'top5' else 0,
                                sem if cat == 'top10' else 0,
                                sem if cat == 'top50' else 0,
                                sem if cat == 'top100' else 0,
                                info["titulo"],
                            ))
                        else:
                            info = formato_logro_info("fuera", 0, puesto)
                            inserts.append((
                                p_id, puesto, "fuera", 0,
                                0, 0, 0, 0, 0, 0, 0, 0,
                                info["titulo"],
                            ))
                    else:
                        ex = existentes[p_id]
                        if ex.get("puesto_actual") != puesto:
                            updates_puesto.append((puesto, p_id))

                if inserts:
                    cursor.executemany("""
                        INSERT INTO logros_semanales_personajes (
                            personaje_id, puesto_actual, categoria, semanas_consecutivas,
                            semanas_top1, semanas_top2, semanas_top3, semanas_top4, semanas_top5,
                            semanas_top10, semanas_top50, semanas_top100, logro_texto
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """, inserts)

                if updates_puesto:
                    cursor.executemany("""
                        UPDATE logros_semanales_personajes
                        SET puesto_actual = %s
                        WHERE personaje_id = %s
                    """, updates_puesto)

                if inserts or updates_puesto:
                    conn.commit()
    except Exception as e:
        print(f"⚠️ Error al sincronizar logros semanales: {e}")


def obtener_logros_todos_los_personajes(forzar_sincronizacion: bool = False) -> Dict[int, Dict[str, Any]]:
    """
    Retorna un diccionario de logros por ID de personaje para uso rápido en vistas y tablas.
    Solo inicializa o sincroniza si la tabla está vacía o si se requiere forzar.
    """
    asegurar_tabla_logros_semanales()
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                if forzar_sincronizacion:
                    inicializar_o_sincronizar_logros_semanales()
                else:
                    cursor.execute("SELECT COUNT(*) AS total FROM logros_semanales_personajes")
                    row_cnt = cursor.fetchone()
                    if not row_cnt or row_cnt["total"] == 0:
                        inicializar_o_sincronizar_logros_semanales()

                cursor.execute("""
                    SELECT personaje_id, puesto_actual, categoria, semanas_consecutivas,
                           semanas_top1, semanas_top2, semanas_top3, semanas_top4, semanas_top5,
                           semanas_top10, semanas_top50, semanas_top100, logro_texto
                    FROM logros_semanales_personajes
                """)
                filas = cursor.fetchall()
                resultado = {}
                for r in filas:
                    p_id = r["personaje_id"]
                    cat = r["categoria"]
                    semanas = int(r.get("semanas_consecutivas") or 1)
                    puesto = int(r.get("puesto_actual") or 999)
                    info = formato_logro_info(cat, semanas, puesto)

                    resultado[p_id] = {
                        "categoria": cat,
                        "semanas": semanas,
                        "puesto": puesto,
                        "titulo": info["titulo"],
                        "pill_corta": info["pill_corta"],
                        "icono": info["icono"],
                        "clase_css": info["clase_css"],
                        "color": info["color"],
                        "descripcion": info["descripcion"],
                        "desglose": {
                            "top1": int(r.get("semanas_top1") or 0),
                            "top2": int(r.get("semanas_top2") or 0),
                            "top3": int(r.get("semanas_top3") or 0),
                            "top4": int(r.get("semanas_top4") or 0),
                            "top5": int(r.get("semanas_top5") or 0),
                            "top10": int(r.get("semanas_top10") or 0),
                            "top50": int(r.get("semanas_top50") or 0),
                            "top100": int(r.get("semanas_top100") or 0),
                        }
                    }
                return resultado
    except Exception as e:
        print(f"⚠️ Error al obtener logros de personajes: {e}")
        return {}


def obtener_logro_personaje(personaje_id: int) -> Optional[Dict[str, Any]]:
    """
    Retorna el detalle completo de logros y rachas de un personaje específico mediante consulta directa.
    """
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                cursor.execute("""
                    SELECT personaje_id, puesto_actual, categoria, semanas_consecutivas,
                           semanas_top1, semanas_top2, semanas_top3, semanas_top4, semanas_top5,
                           semanas_top10, semanas_top50, semanas_top100, logro_texto
                    FROM logros_semanales_personajes
                    WHERE personaje_id = %s
                """, (personaje_id,))
                r = cursor.fetchone()
                if not r:
                    return None
                cat = r["categoria"]
                semanas = int(r.get("semanas_consecutivas") or 1)
                puesto = int(r.get("puesto_actual") or 999)
                info = formato_logro_info(cat, semanas, puesto)
                return {
                    "categoria": cat,
                    "semanas": semanas,
                    "puesto": puesto,
                    "titulo": info["titulo"],
                    "pill_corta": info["pill_corta"],
                    "icono": info["icono"],
                    "clase_css": info["clase_css"],
                    "color": info["color"],
                    "descripcion": info["descripcion"],
                    "desglose": {
                        "top1": int(r.get("semanas_top1") or 0),
                        "top2": int(r.get("semanas_top2") or 0),
                        "top3": int(r.get("semanas_top3") or 0),
                        "top4": int(r.get("semanas_top4") or 0),
                        "top5": int(r.get("semanas_top5") or 0),
                        "top10": int(r.get("semanas_top10") or 0),
                        "top50": int(r.get("semanas_top50") or 0),
                        "top100": int(r.get("semanas_top100") or 0),
                    }
                }
    except Exception as e:
        print(f"⚠️ Error al obtener logro del personaje {personaje_id}: {e}")
        return None


def obtener_codigo_semana_actual() -> str:
    """
    Retorna el código ISO estándar de la semana actual (ej. '2026-W40').
    """
    now = datetime.now()
    iso = now.isocalendar()
    return f"{iso[0]}-W{iso[1]:02d}"


def avanzar_corte_semanal(cod_semana_param: Optional[str] = None, incrementar: bool = True) -> Dict[str, Any]:
    """
    Ejecuta el corte semanal del ranking:
    - Guarda un snapshot histórico en ranking_cortes_semanales mediante executemany.
    - Si incrementar=True, incrementa de manera estrictamente UNITARIA únicamente la columna
      correspondiente al puesto actual del personaje:
        * Puesto 1 -> suma SOLO a semanas_top1
        * Puesto 2 -> suma SOLO a semanas_top2
        * Puesto 3 -> suma SOLO a semanas_top3
        * Puesto 4 -> suma SOLO a semanas_top4
        * Puesto 5 -> suma SOLO a semanas_top5
        * Puestos 6 a 10 -> suma SOLO a semanas_top10
        * Puestos 11 a 50 -> suma SOLO a semanas_top50
        * Puestos 51 a 100 -> suma SOLO a semanas_top100
        * > 100 -> sin categoría ('fuera')
    - Actualiza ultima_semana_registrada en logros_semanales_personajes.
    """
    asegurar_tabla_logros_semanales()
    cod_semana = cod_semana_param or obtener_codigo_semana_actual()

    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                # 1. Obtener personajes ordenados
                cursor.execute("""
                    SELECT id, puesto, total FROM personaje ORDER BY puesto ASC
                """)
                personajes = cursor.fetchall()
                if not personajes:
                    return {"message": "No hay personajes registrados para el corte semanal."}

                # 2. Guardar instantánea histórica en lote
                snapshot_rows = [
                    (cod_semana, p["id"], p["puesto"], p.get("total") or 0.0)
                    for p in personajes
                ]
                cursor.executemany("""
                    INSERT INTO ranking_cortes_semanales (codigo_semana, personaje_id, puesto, total)
                    VALUES (%s, %s, %s, %s)
                """, snapshot_rows)

                # 3. Actualizar rachas y logros de forma unitaria
                cursor.execute("SELECT * FROM logros_semanales_personajes")
                actuales = {r["personaje_id"]: r for r in cursor.fetchall()}

                for p in personajes:
                    p_id = p["id"]
                    puesto = int(p["puesto"])
                    nueva_cat = calcular_categoria_puesto(puesto)

                    if p_id in actuales:
                        row = actuales[p_id]
                        cat_ant = row["categoria"]
                        if cat_ant == nueva_cat and nueva_cat != "fuera":
                            nuevas_sem = int(row.get("semanas_consecutivas") or 0) + (1 if incrementar else 0)
                        else:
                            nuevas_sem = 1 if nueva_cat != "fuera" else 0

                        info = formato_logro_info(nueva_cat, nuevas_sem, puesto)

                        # Solo se incrementa la columna unitaria correspondiente
                        col_incremento = f"semanas_{nueva_cat}" if (incrementar and nueva_cat in ("top1", "top2", "top3", "top4", "top5", "top10", "top50", "top100")) else None

                        set_clause = f", {col_incremento} = COALESCE({col_incremento}, 0) + 1" if col_incremento else ""
                        cursor.execute(f"""
                            UPDATE logros_semanales_personajes
                            SET puesto_actual = %s,
                                categoria = %s,
                                semanas_consecutivas = %s,
                                logro_texto = %s,
                                ultima_semana_registrada = %s
                                {set_clause}
                            WHERE personaje_id = %s
                        """, (puesto, nueva_cat, nuevas_sem, info["titulo"], cod_semana, p_id))
                    else:
                        nuevas_sem = 1 if nueva_cat != "fuera" else 0
                        info = formato_logro_info(nueva_cat, nuevas_sem, puesto)
                        cursor.execute("""
                            INSERT INTO logros_semanales_personajes (
                                personaje_id, puesto_actual, categoria, semanas_consecutivas,
                                semanas_top1, semanas_top2, semanas_top3, semanas_top4, semanas_top5,
                                semanas_top10, semanas_top50, semanas_top100,
                                logro_texto, ultima_semana_registrada
                            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                        """, (
                            p_id, puesto, nueva_cat, nuevas_sem,
                            1 if (incrementar and nueva_cat == 'top1') else 0,
                            1 if (incrementar and nueva_cat == 'top2') else 0,
                            1 if (incrementar and nueva_cat == 'top3') else 0,
                            1 if (incrementar and nueva_cat == 'top4') else 0,
                            1 if (incrementar and nueva_cat == 'top5') else 0,
                            1 if (incrementar and nueva_cat == 'top10') else 0,
                            1 if (incrementar and nueva_cat == 'top50') else 0,
                            1 if (incrementar and nueva_cat == 'top100') else 0,
                            info["titulo"], cod_semana
                        ))

                conn.commit()
                return {
                    "success": True,
                    "codigo_semana": cod_semana,
                    "total_personajes": len(personajes),
                    "mensaje": f"Corte semanal {cod_semana} completado con éxito."
                }
    except Exception as e:
        print(f"❌ Error al avanzar corte semanal: {e}")
        return {"success": False, "error": str(e)}


def verificar_y_ejecutar_corte_semanal_automatico() -> Dict[str, Any]:
    """
    Verifica automáticamente si la semana ISO actual ya tuvo su corte registrado.
    Si estamos en una nueva semana calendario (o es la primera vez que se inicializa),
    ejecuta el corte semanal automáticamente sin intervención manual.
    """
    asegurar_tabla_logros_semanales()
    cod_semana = obtener_codigo_semana_actual()
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                # Comprobar si ya existe algún corte registrado para la semana actual
                cursor.execute("""
                    SELECT COUNT(*) AS total 
                    FROM ranking_cortes_semanales 
                    WHERE codigo_semana = %s
                """, (cod_semana,))
                row = cursor.fetchone()
                if row and row["total"] > 0:
                    return {
                        "ejecutado": False,
                        "codigo_semana": cod_semana,
                        "motivo": f"La semana {cod_semana} ya está al día."
                    }

                # Comprobar si es la primera vez absoluta (tabla ranking_cortes_semanales vacía)
                cursor.execute("SELECT COUNT(*) AS total FROM ranking_cortes_semanales")
                total_cortes = (cursor.fetchone() or {}).get("total", 0)

        # Si es la primera vez absoluta, se guarda como corte base sin sumar +1 adicional a las semillas iniciales
        # Si ya había semanas anteriores y cambió la semana, se incrementa +1 automáticamente
        es_primera_vez = (total_cortes == 0)
        print(f"[CORTE AUTOMATICO] Procesando corte semanal {cod_semana} (primera_vez={es_primera_vez})...")
        res = avanzar_corte_semanal(cod_semana_param=cod_semana, incrementar=(not es_primera_vez))
        res["ejecutado"] = True
        return res
    except Exception as e:
        print(f"⚠️ Error en verificar_y_ejecutar_corte_semanal_automatico: {e}")
        return {"ejecutado": False, "error": str(e)}


def registrar_cambio_puestos_logros(cambios: Dict[int, Dict[str, Any]]) -> None:
    """
    Sincroniza el puesto_actual en la tabla de logros cuando los personajes cambian de posición.
    IMPORTANTE: Los logros oficiales, categorías consolidadas y contadores de semanas (semanas_top...)
    NO se modifican aquí; se computan e incrementan exclusivamente durante el corte semanal de los lunes (avanzar_corte_semanal).
    """
    if not cambios:
        return
    asegurar_tabla_logros_semanales()
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                updates = []
                for p_id, datos in cambios.items():
                    puesto_nuevo = datos.get("puesto_nuevo")
                    if puesto_nuevo is not None:
                        updates.append((int(puesto_nuevo), p_id))

                if updates:
                    cursor.executemany("""
                        UPDATE logros_semanales_personajes
                        SET puesto_actual = %s
                        WHERE personaje_id = %s
                    """, updates)

                conn.commit()
    except Exception as e:
        print(f"⚠️ Error al registrar cambio de puestos en logros: {e}")


def obtener_resumen_semanal_dashboard() -> Dict[str, Any]:
    """
    Obtiene los personajes destacados en longevidad y podio para el Dashboard.
    """
    inicializar_o_sincronizar_logros_semanales()
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                # Top 5 individual con sus rachas
                cursor.execute("""
                    SELECT p.id, p.nombre, p.imagen, p.puesto, p.total, j.nombre AS juego_nombre,
                           l.semanas_consecutivas, l.categoria, l.logro_texto
                    FROM personaje p
                    LEFT JOIN juegos j ON p.juego_id = j.id
                    LEFT JOIN logros_semanales_personajes l ON p.id = l.personaje_id
                    WHERE p.puesto <= 5
                    ORDER BY p.puesto ASC
                """)
                top5_rows = cursor.fetchall()

                top5 = []
                for r in top5_rows:
                    puesto = int(r["puesto"])
                    cat_logro = r.get("categoria") or "fuera"
                    sem = int(r.get("semanas_consecutivas") or 0)

                    if cat_logro == f"top{puesto}" and sem > 0:
                        info = formato_logro_info(cat_logro, sem, puesto)
                        titulo_logro = info["titulo"]
                        pill_corta = info["pill_corta"]
                        icono = info["icono"]
                        color = info["color"]
                        clase_css = info["clase_css"]
                        sem_mostrada = sem
                    else:
                        titulo_logro = f"Puesto #{puesto} (Semana en curso)"
                        pill_corta = f"Puesto #{puesto}"
                        icono = "fa-chart-line"
                        color = "#94a3b8"
                        clase_css = "logro-fuera"
                        sem_mostrada = 0

                    top5.append({
                        "id": r["id"],
                        "nombre": r["nombre"],
                        "imagen": r.get("imagen") or "default.png",
                        "puesto": puesto,
                        "total": f"{float(r.get('total') or 0.0):.2f}",
                        "juego": r.get("juego_nombre") or "General",
                        "semanas": sem_mostrada,
                        "titulo_logro": titulo_logro,
                        "pill_corta": pill_corta,
                        "icono": icono,
                        "color": color,
                        "clase_css": clase_css,
                    })

                # Récord de longevidad en Top 10
                cursor.execute("""
                    SELECT p.id, p.nombre, p.imagen, p.puesto, j.nombre AS juego_nombre,
                           l.semanas_consecutivas, l.logro_texto
                    FROM logros_semanales_personajes l
                    JOIN personaje p ON l.personaje_id = p.id
                    LEFT JOIN juegos j ON p.juego_id = j.id
                    WHERE p.puesto BETWEEN 6 AND 10
                    ORDER BY l.semanas_consecutivas DESC, p.puesto ASC
                    LIMIT 1
                """)
                top10_record = cursor.fetchone()

                # Récord de longevidad en Top 50
                cursor.execute("""
                    SELECT p.id, p.nombre, p.imagen, p.puesto, j.nombre AS juego_nombre,
                           l.semanas_consecutivas, l.logro_texto
                    FROM logros_semanales_personajes l
                    JOIN personaje p ON l.personaje_id = p.id
                    LEFT JOIN juegos j ON p.juego_id = j.id
                    WHERE p.puesto BETWEEN 11 AND 50
                    ORDER BY l.semanas_consecutivas DESC, p.puesto ASC
                    LIMIT 1
                """)
                top50_record = cursor.fetchone()

                # Récord de longevidad en Top 100
                cursor.execute("""
                    SELECT p.id, p.nombre, p.imagen, p.puesto, j.nombre AS juego_nombre,
                           l.semanas_consecutivas, l.logro_texto
                    FROM logros_semanales_personajes l
                    JOIN personaje p ON l.personaje_id = p.id
                    LEFT JOIN juegos j ON p.juego_id = j.id
                    WHERE p.puesto BETWEEN 51 AND 100
                    ORDER BY l.semanas_consecutivas DESC, p.puesto ASC
                    LIMIT 1
                """)
                top100_record = cursor.fetchone()

                return {
                    "top5_individual": top5,
                    "top10_record": top10_record,
                    "top50_record": top50_record,
                    "top100_record": top100_record,
                }
    except Exception as e:
        print(f"⚠️ Error al obtener resumen semanal: {e}")
        return {
            "top5_individual": [],
            "top10_record": None,
            "top50_record": None,
            "top100_record": None,
        }


def obtener_historial_personaje_service(personaje_id: int) -> Dict[str, Any]:
    """
    Obtiene el historial de evolución semanal de un personaje a través de los cortes registrados,
    junto con sus logros y posición actual.
    """
    asegurar_tabla_logros_semanales()
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                # 1. Obtener datos básicos del personaje
                cursor.execute("""
                    SELECT p.id, p.nombre, p.imagen, p.puesto, p.total, p.valor1, p.valor2, p.valor3,
                           COALESCE(j.nombre, 'Sin juego asignado') AS juego_nombre
                    FROM personaje p
                    LEFT JOIN juegos j ON p.juego_id = j.id
                    WHERE p.id = %s
                """, (personaje_id,))
                personaje = cursor.fetchone()
                if not personaje:
                    return {"encontrado": False, "mensaje": "Personaje no encontrado"}

                # 2. Historial de cortes semanales ordenados cronológicamente
                cursor.execute("""
                    SELECT id, codigo_semana, puesto, total, fecha_registro
                    FROM ranking_cortes_semanales
                    WHERE personaje_id = %s
                    ORDER BY id ASC
                """, (personaje_id,))
                cortes = cursor.fetchall() or []

                # 3. Logros actuales
                cursor.execute("""
                    SELECT semanas_consecutivas, semanas_top1, semanas_top2, semanas_top3,
                           semanas_top4, semanas_top5, semanas_top10, semanas_top50, semanas_top100,
                           logro_texto, ultima_semana_registrada
                    FROM logros_semanales_personajes
                    WHERE personaje_id = %s
                """, (personaje_id,))
                logros = cursor.fetchone() or {}

                return {
                    "encontrado": True,
                    "personaje": {
                        "id": personaje["id"],
                        "nombre": personaje["nombre"],
                        "imagen": personaje["imagen"] or "default.png",
                        "puesto_actual": personaje["puesto"],
                        "total_actual": float(personaje["total"] or 0),
                        "valor1": personaje["valor1"],
                        "valor2": personaje["valor2"],
                        "valor3": personaje["valor3"],
                        "juego": personaje["juego_nombre"],
                    },
                    "cortes": [
                        {
                            "semana": c["codigo_semana"],
                            "puesto": c["puesto"],
                            "total": float(c["total"] or 0),
                            "fecha": str(c["fecha_registro"]) if c["fecha_registro"] else "",
                        }
                        for c in cortes
                    ],
                    "logros": {
                        "top1": logros.get("semanas_top1", 0),
                        "top2": logros.get("semanas_top2", 0),
                        "top3": logros.get("semanas_top3", 0),
                        "top4": logros.get("semanas_top4", 0),
                        "top5": logros.get("semanas_top5", 0),
                        "top10": logros.get("semanas_top10", 0),
                        "top50": logros.get("semanas_top50", 0),
                        "top100": logros.get("semanas_top100", 0),
                        "semanas_consecutivas": logros.get("semanas_consecutivas", 0),
                        "logro_texto": logros.get("logro_texto", ""),
                    }
                }
    except Exception as e:
        print(f"⚠️ Error al obtener historial de personaje {personaje_id}: {e}")
        return {"encontrado": False, "error": str(e)}

