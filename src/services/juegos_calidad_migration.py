"""
Módulo de migración y sincronización automática:
Asegura la existencia del campo 'calidad' en la tabla 'juegos' y sincroniza el 'valor1' (Calidad)
de todos los personajes asociados para que compartan siempre el valor más alto del juego.
"""
from database import GET_DB_CONNECTION


def asegurar_columna_calidad_juegos():
    """
    Verifica que la columna 'calidad' exista en la tabla 'juegos'.
    Si no existe, la crea con valor por defecto 80.
    Calcula la calidad inicial de cada juego a partir del valor más alto (MAX) de sus personajes existentes
    y sincroniza a todos los personajes vinculados al juego para que compartan dicho valor en 'valor1'.
    """
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cur:
                # 1. Comprobar si existe la columna 'calidad' en 'juegos'
                cur.execute(
                    """
                    SELECT COUNT(*) as c
                    FROM INFORMATION_SCHEMA.COLUMNS
                    WHERE TABLE_SCHEMA = DATABASE()
                      AND TABLE_NAME = 'juegos'
                      AND COLUMN_NAME = 'calidad'
                    """
                )
                col_exists = int(cur.fetchone()["c"] or 0) > 0

                if not col_exists:
                    print("⚙️ [MIGRACIÓN] Añadiendo columna 'calidad' a la tabla 'juegos'...")
                    cur.execute("ALTER TABLE juegos ADD COLUMN calidad INT DEFAULT 80")
                    conn.commit()

                # 2. Inicializar la calidad de los juegos que aún no tengan valor (> 0)
                # tomando el valor MÁS ALTO (MAX) entre los personajes asociados a ese juego.
                cur.execute(
                    """
                    UPDATE juegos j
                    SET j.calidad = COALESCE(
                        (SELECT MAX(p.valor1) FROM personaje p WHERE p.juego_id = j.id AND p.valor1 > 0),
                        80
                    )
                    WHERE j.calidad IS NULL OR j.calidad = 0
                    """
                )
                conn.commit()

                # 3. Sincronizar todos los personajes para que su 'valor1' sea idéntico a la 'calidad' de su juego
                # y recalcular su puntaje 'total' ponderado (20% calidad + 35% cuerpo + 45% sexo).
                cur.execute(
                    """
                    UPDATE personaje p
                    JOIN juegos j ON p.juego_id = j.id
                    SET p.valor1 = j.calidad,
                        p.total = ROUND((j.calidad * 0.20) + (p.valor2 * 0.35) + (p.valor3 * 0.45), 2)
                    WHERE j.calidad > 0 AND p.valor1 != j.calidad
                    """
                )
                filas_actualizadas = cur.rowcount
                conn.commit()

                if filas_actualizadas > 0:
                    print(f"✅ [MIGRACIÓN] Sincronizados {filas_actualizadas} personajes con la calidad máxima de su juego.")
                    try:
                        from src.loaders.personaje_loader import REORGANIZAR_PUESTOS_DB
                        REORGANIZAR_PUESTOS_DB()
                    except Exception as e_puestos:
                        print(f"⚠️ [MIGRACIÓN] Aviso al reorganizar puestos: {e_puestos}")

                    # Recalcular puntos de los juegos afectados
                    try:
                        cur.execute("SELECT id FROM juegos")
                        juegos_ids = [r["id"] for r in cur.fetchall()]
                        from src.services.juegos import recalcular_puntos_juego_service
                        for j_id in juegos_ids:
                            recalcular_puntos_juego_service(j_id)
                    except Exception as e_pts:
                        print(f"⚠️ [MIGRACIÓN] Aviso al recalcular puntos de juegos: {e_pts}")

    except Exception as e:
        print(f"❌ [MIGRACIÓN ERROR] Error al asegurar columna calidad en juegos: {e}")
