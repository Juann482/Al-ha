import sys
import time
from typing import Dict, Any, List, Optional
from database import GET_DB_CONNECTION
from src.utils.video_thumbs import url_miniatura_video

_CONTEOS_CACHE: Dict[str, Any] = {"data": None, "ts": 0.0}
_CONTEOS_TTL_SECONDS = 15.0


def obtener_conteos_galeria_db(force: bool = False) -> Dict[str, int]:
    """
    Retorna el total de elementos existentes para cada categoría de la galería.
    Usa caché breve en memoria (15s) para evitar 3 COUNT(*) repetitivos al hacer scroll.
    """
    now = time.monotonic()
    if not force and _CONTEOS_CACHE["data"] is not None and (now - _CONTEOS_CACHE["ts"]) < _CONTEOS_TTL_SECONDS:
        return dict(_CONTEOS_CACHE["data"])

    conteos = {"personajes": 0, "juegos": 0, "destacados": 0, "todos": 0}
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) as c FROM personaje")
                conteos["personajes"] = int(cur.fetchone()["c"] or 0)

                cur.execute("SELECT COUNT(*) as c FROM juegos")
                conteos["juegos"] = int(cur.fetchone()["c"] or 0)

                cur.execute("SELECT COUNT(*) as c FROM destacados")
                conteos["destacados"] = int(cur.fetchone()["c"] or 0)

                conteos["todos"] = conteos["personajes"] + conteos["juegos"] + conteos["destacados"]
        _CONTEOS_CACHE["data"] = dict(conteos)
        _CONTEOS_CACHE["ts"] = now
    except Exception as e:
        print(f"[Error] Fallo al consultar conteos de galeria: {e}")
    return conteos


def obtener_media_galeria_service(
    category: str = "personajes",
    page: int = 1,
    per_page: int = 40,
    search: Optional[str] = None,
    seed: Optional[int] = None,
    piel: Optional[str] = None,
    cabello: Optional[str] = None,
    cuerpo: Optional[str] = None,
    tamano: Optional[str] = None,
    sex: Optional[str] = None,
    tam_tetas: Optional[str] = None,
    tam_culo: Optional[str] = None,
    juego_id: Optional[int] = None,
) -> Dict[str, Any]:
    """
    Consulta paginada para la galería multimedia según la categoría solicitada:
    - 'personajes': Todos los personajes con sus retratos y puntajes, con soporte de filtros por rasgos físicos.
    - 'juegos': Todos los juegos con sus portadas y calificaciones.
    - 'destacados': Todos los momentos destacados (imágenes y videos) de los personajes (orden aleatorio).
    - 'todos': Colección combinada de todas las categorías.
    Soporta búsqueda opcional por texto (search / q), filtros de atributos de personajes y semilla aleatoria (seed).
    """
    page = max(1, page)
    per_page = max(1, min(100, per_page))
    offset = (page - 1) * per_page
    cat = (category or "personajes").strip().lower()
    q = (search or "").strip()
    has_search = bool(q)
    pattern = f"%{q}%" if has_search else None

    items: List[Dict[str, Any]] = []
    total_count = 0
    conteos = obtener_conteos_galeria_db()

    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cur:
                if cat in ("personajes", "personaje"):
                    where_clauses = []
                    params = []

                    if has_search:
                        where_clauses.append("(p.nombre LIKE %s OR j.nombre LIKE %s)")
                        params.extend([pattern, pattern])

                    if piel and piel.strip().lower() not in ("todas", "todos", ""):
                        where_clauses.append("p.piel LIKE %s")
                        params.append(f"%{piel.strip()}%")

                    if cabello and cabello.strip().lower() not in ("todos", "todas", ""):
                        where_clauses.append("p.cabello LIKE %s")
                        params.append(f"%{cabello.strip()}%")

                    if cuerpo and cuerpo.strip().lower() not in ("todos", "todas", ""):
                        where_clauses.append("p.cuerpo LIKE %s")
                        params.append(f"%{cuerpo.strip()}%")

                    if tamano and tamano.strip().lower() not in ("todos", "todas", ""):
                        where_clauses.append("p.tamano LIKE %s")
                        params.append(f"%{tamano.strip()}%")

                    if sex and sex.strip().lower() not in ("todos", "todas", ""):
                        where_clauses.append("p.sex = %s")
                        params.append(sex.strip())

                    if tam_tetas and tam_tetas.strip().lower() not in ("todos", "todas", ""):
                        where_clauses.append("p.tamTetas LIKE %s")
                        params.append(f"%{tam_tetas.strip()}%")

                    if tam_culo and tam_culo.strip().lower() not in ("todos", "todas", ""):
                        where_clauses.append("p.tamCulo LIKE %s")
                        params.append(f"%{tam_culo.strip()}%")

                    if juego_id is not None and juego_id > 0:
                        where_clauses.append("p.juego_id = %s")
                        params.append(juego_id)

                    has_filters = bool(where_clauses)
                    where_sql = ("WHERE " + " AND ".join(where_clauses)) if has_filters else ""

                    if has_filters:
                        cur.execute(
                            f"""
                            SELECT COUNT(*) as c 
                            FROM personaje p 
                            LEFT JOIN juegos j ON p.juego_id = j.id 
                            {where_sql}
                            """,
                            tuple(params),
                        )
                        total_count = int(cur.fetchone()["c"] or 0)
                        cur.execute(
                            f"""
                            SELECT p.id, p.nombre, p.imagen, p.puesto, p.total, p.cuerpo, p.cabello, p.piel, p.tamano, p.sex, p.tamTetas, p.tamCulo, j.nombre as juego_nombre
                            FROM personaje p
                            LEFT JOIN juegos j ON p.juego_id = j.id
                            {where_sql}
                            ORDER BY p.puesto ASC, p.id ASC
                            LIMIT %s OFFSET %s
                            """,
                            tuple(params + [per_page, offset]),
                        )
                    else:
                        total_count = conteos["personajes"]
                        cur.execute(
                            """
                            SELECT p.id, p.nombre, p.imagen, p.puesto, p.total, p.cuerpo, p.cabello, p.piel, p.tamano, p.sex, p.tamTetas, p.tamCulo, j.nombre as juego_nombre
                            FROM personaje p
                            LEFT JOIN juegos j ON p.juego_id = j.id
                            ORDER BY p.puesto ASC, p.id ASC
                            LIMIT %s OFFSET %s
                            """,
                            (per_page, offset),
                        )
                    rows = cur.fetchall()
                    for r in rows:
                        img = (r.get("imagen") or "default.png").strip()
                        juego = (r.get("juego_nombre") or "").strip()
                        pts = r.get("total")
                        pts_str = f"{round(float(pts), 1)}" if pts is not None else "-"
                        items.append({
                            "id": f"personaje-{r['id']}",
                            "type": "image",
                            "thumbnail_url": f"/imagenes/retratos/{img}",
                            "url": f"/imagenes/retratos/{img}",
                            "title": r.get("nombre") or f"Personaje #{r['id']}",
                            "subtitle": f"Puesto #{r.get('puesto', '-')} · Puntos: {r.get('total', 0)}",
                            "meta": juego or "Sin juego asignado",
                            "category": "personajes",
                            "badge": juego or "Personaje",
                            "puesto": r.get("puesto"),
                            "puntos": pts_str,
                            "personaje_id": r["id"],
                            "cuerpo": r.get("cuerpo") or "-",
                            "cabello": r.get("cabello") or "-",
                            "piel": r.get("piel") or "-",
                            "tamano": r.get("tamano") or "-",
                            "sex": r.get("sex") or "-",
                            "tamTetas": r.get("tamTetas") or "-",
                            "tamCulo": r.get("tamCulo") or "-",
                        })

                elif cat in ("juegos", "juego"):
                    if has_search:
                        cur.execute(
                            """
                            SELECT COUNT(*) as c 
                            FROM juegos j 
                            LEFT JOIN correo c ON j.correo_id = c.id 
                            WHERE j.nombre LIKE %s OR c.email LIKE %s
                            """,
                            (pattern, pattern),
                        )
                        total_count = int(cur.fetchone()["c"] or 0)
                        cur.execute(
                            """
                            SELECT j.id, j.nombre, j.imagen, j.puesto, j.calificacion, j.puntos,
                                   c.email as correo,
                                   (SELECT COUNT(*) FROM personaje p WHERE p.juego_id = j.id) as cant_personajes,
                                   (SELECT p2.nombre FROM personaje p2 WHERE p2.juego_id = j.id ORDER BY p2.total DESC, p2.id ASC LIMIT 1) as top_personaje,
                                   (SELECT p2.total FROM personaje p2 WHERE p2.juego_id = j.id ORDER BY p2.total DESC, p2.id ASC LIMIT 1) as top_puntos
                            FROM juegos j
                            LEFT JOIN correo c ON j.correo_id = c.id
                            WHERE j.nombre LIKE %s OR c.email LIKE %s
                            ORDER BY CAST(j.puesto AS UNSIGNED) ASC, j.id ASC
                            LIMIT %s OFFSET %s
                            """,
                            (pattern, pattern, per_page, offset),
                        )
                    else:
                        total_count = conteos["juegos"]
                        cur.execute(
                            """
                            SELECT j.id, j.nombre, j.imagen, j.puesto, j.calificacion, j.puntos,
                                   c.email as correo,
                                   (SELECT COUNT(*) FROM personaje p WHERE p.juego_id = j.id) as cant_personajes,
                                   (SELECT p2.nombre FROM personaje p2 WHERE p2.juego_id = j.id ORDER BY p2.total DESC, p2.id ASC LIMIT 1) as top_personaje,
                                   (SELECT p2.total FROM personaje p2 WHERE p2.juego_id = j.id ORDER BY p2.total DESC, p2.id ASC LIMIT 1) as top_puntos
                            FROM juegos j
                            LEFT JOIN correo c ON j.correo_id = c.id
                            ORDER BY CAST(j.puesto AS UNSIGNED) ASC, j.id ASC
                            LIMIT %s OFFSET %s
                            """,
                            (per_page, offset),
                        )
                    rows = cur.fetchall()
                    for r in rows:
                        img = (r.get("imagen") or "default.png").strip()
                        calif = r.get("calificacion")
                        puntos = r.get("puntos")
                        puntos_str = f"{round(float(puntos), 1)}" if puntos is not None else "-"
                        top_pts = r.get("top_puntos")
                        top_pts_str = f"{round(float(top_pts), 1)}" if top_pts is not None else "-"
                        items.append({
                            "id": f"juego-{r['id']}",
                            "type": "image",
                            "thumbnail_url": f"/imagenes/retratos/{img}",
                            "url": f"/imagenes/retratos/{img}",
                            "title": r.get("nombre") or f"Juego #{r['id']}",
                            "subtitle": f"Puesto #{r.get('puesto', '-')} · Calificación: {calif or '-'}/5",
                            "meta": f"Puntos: {puntos_str}",
                            "category": "juegos",
                            "badge": f"★ {calif}/5" if calif else "Juego",
                            "puesto": r.get("puesto"),
                            "calificacion": calif,
                            "puntos": puntos_str,
                            "correo": r.get("correo") or "Sin correo",
                            "cant_personajes": int(r.get("cant_personajes") or 0),
                            "top_personaje": r.get("top_personaje") or None,
                            "top_puntos": top_pts_str,
                        })

                elif cat in ("destacados", "destacado"):
                    if has_search:
                        cur.execute(
                            """
                            SELECT COUNT(*) as c 
                            FROM destacados d 
                            LEFT JOIN personaje p ON d.personaje_id = p.id 
                            WHERE p.nombre LIKE %s OR d.categoria LIKE %s
                            """,
                            (pattern, pattern),
                        )
                        total_count = int(cur.fetchone()["c"] or 0)
                        if seed is not None:
                            cur.execute(
                                """
                                SELECT d.id, d.categoria, d.imagen, d.tipo, d.personaje_id, p.nombre as personaje_nombre, p.imagen as personaje_imagen
                                FROM destacados d
                                LEFT JOIN personaje p ON d.personaje_id = p.id
                                WHERE p.nombre LIKE %s OR d.categoria LIKE %s
                                ORDER BY RAND(%s)
                                LIMIT %s OFFSET %s
                                """,
                                (pattern, pattern, seed, per_page, offset),
                            )
                        else:
                            cur.execute(
                                """
                                SELECT d.id, d.categoria, d.imagen, d.tipo, d.personaje_id, p.nombre as personaje_nombre, p.imagen as personaje_imagen
                                FROM destacados d
                                LEFT JOIN personaje p ON d.personaje_id = p.id
                                WHERE p.nombre LIKE %s OR d.categoria LIKE %s
                                ORDER BY RAND()
                                LIMIT %s OFFSET %s
                                """,
                                (pattern, pattern, per_page, offset),
                            )
                    else:
                        total_count = conteos["destacados"]
                        if seed is not None:
                            cur.execute(
                                """
                                SELECT d.id, d.categoria, d.imagen, d.tipo, d.personaje_id, p.nombre as personaje_nombre, p.imagen as personaje_imagen
                                FROM destacados d
                                LEFT JOIN personaje p ON d.personaje_id = p.id
                                ORDER BY RAND(%s)
                                LIMIT %s OFFSET %s
                                """,
                                (seed, per_page, offset),
                            )
                        else:
                            cur.execute(
                                """
                                SELECT d.id, d.categoria, d.imagen, d.tipo, d.personaje_id, p.nombre as personaje_nombre, p.imagen as personaje_imagen
                                FROM destacados d
                                LEFT JOIN personaje p ON d.personaje_id = p.id
                                ORDER BY RAND()
                                LIMIT %s OFFSET %s
                                """,
                                (per_page, offset),
                            )
                    rows = cur.fetchall()
                    for r in rows:
                        img = (r.get("imagen") or "default.png").strip()
                        tipo_raw = str(r.get("tipo") or "").strip().lower()
                        is_video = tipo_raw == "video" or img.lower().endswith((".webm", ".mp4", ".mov", ".mkv", ".ogv", ".ogg", ".avi", ".flv", ".wmv"))
                        p_nom = r.get("personaje_nombre")
                        cat_nom = r.get("categoria", "Destacado")
                        video_thumb = url_miniatura_video(img) if is_video else f"/imagenes/destacados/{img}"
                        items.append({
                            "id": f"destacado-{r['id']}",
                            "type": "video" if is_video else "image",
                            "thumbnail_url": video_thumb or f"/imagenes/destacados/{img}",
                            "url": f"/imagenes/destacados/{img}",
                            "title": f"{p_nom} ({cat_nom})" if p_nom else f"Destacado #{r['id']} — {cat_nom}",
                            "subtitle": f"Categoría: {cat_nom}",
                            "meta": f"Personaje: {p_nom}" if p_nom else "Destacado general",
                            "category": "destacados",
                            "badge": "Video" if is_video else "Destacado",
                            "puesto": r.get("id"),
                            "personaje_id": r.get("personaje_id"),
                            "personaje_imagen": f"/imagenes/retratos/{r.get('personaje_imagen')}" if r.get("personaje_imagen") else None,
                        })

                else:  # "todos"
                    if has_search:
                        cur.execute(
                            """
                            SELECT (
                                (SELECT COUNT(*) FROM personaje p LEFT JOIN juegos j ON p.juego_id = j.id WHERE p.nombre LIKE %s OR j.nombre LIKE %s) +
                                (SELECT COUNT(*) FROM juegos j LEFT JOIN correo c ON j.correo_id = c.id WHERE j.nombre LIKE %s OR c.email LIKE %s) +
                                (SELECT COUNT(*) FROM destacados d LEFT JOIN personaje p ON d.personaje_id = p.id WHERE p.nombre LIKE %s OR d.categoria LIKE %s)
                            ) as c
                            """,
                            (pattern, pattern, pattern, pattern, pattern, pattern),
                        )
                        total_count = int(cur.fetchone()["c"] or 0)
                        cur.execute(
                            """
                            (SELECT 'personajes' as origen, p.id, p.nombre as titulo, p.imagen, 
                                    CONCAT('Puesto #', p.puesto, ' · Puntos: ', p.total) as subtitulo,
                                    'image' as tipo, '/imagenes/retratos/' as ruta_base,
                                    COALESCE(j.nombre, 'Personaje') as badge,
                                    p.puesto as puesto,
                                    NULL as calificacion,
                                    p.total as puntos,
                                    NULL as correo,
                                    NULL as cant_personajes,
                                    NULL as top_personaje,
                                    NULL as top_puntos,
                                    p.id as personaje_id
                             FROM personaje p
                             LEFT JOIN juegos j ON p.juego_id = j.id
                             WHERE p.nombre LIKE %s OR j.nombre LIKE %s)
                            UNION ALL
                            (SELECT 'juegos' as origen, j.id, j.nombre as titulo, j.imagen,
                                    CONCAT('Puesto #', j.puesto, ' · Calificación: ', j.calificacion) as subtitulo,
                                    'image' as tipo, '/imagenes/retratos/' as ruta_base,
                                    'Juego' as badge,
                                    j.puesto as puesto,
                                    j.calificacion as calificacion,
                                    j.puntos as puntos,
                                    c.email as correo,
                                    (SELECT COUNT(*) FROM personaje p WHERE p.juego_id = j.id) as cant_personajes,
                                    (SELECT p2.nombre FROM personaje p2 WHERE p2.juego_id = j.id ORDER BY p2.total DESC, p2.id ASC LIMIT 1) as top_personaje,
                                    (SELECT p2.total FROM personaje p2 WHERE p2.juego_id = j.id ORDER BY p2.total DESC, p2.id ASC LIMIT 1) as top_puntos,
                                    NULL as personaje_id
                             FROM juegos j
                             LEFT JOIN correo c ON j.correo_id = c.id
                             WHERE j.nombre LIKE %s OR c.email LIKE %s)
                            UNION ALL
                            (SELECT 'destacados' as origen, d.id, 
                                    CONCAT('Destacado #', d.id, ' — ', d.categoria) as titulo, 
                                    d.imagen, CONCAT('Categoría: ', d.categoria) as subtitulo,
                                    IF(d.tipo = 'video', 'video', 'image') as tipo,
                                    '/imagenes/destacados/' as ruta_base,
                                    'Destacado' as badge,
                                    d.id as puesto,
                                    NULL as calificacion,
                                    NULL as puntos,
                                    NULL as correo,
                                    NULL as cant_personajes,
                                    NULL as top_personaje,
                                    NULL as top_puntos,
                                    d.personaje_id as personaje_id
                             FROM destacados d
                             LEFT JOIN personaje p ON d.personaje_id = p.id
                             WHERE p.nombre LIKE %s OR d.categoria LIKE %s)
                            LIMIT %s OFFSET %s
                            """,
                            (pattern, pattern, pattern, pattern, pattern, pattern, per_page, offset),
                        )
                    else:
                        total_count = conteos["todos"]
                        cur.execute(
                            """
                            (SELECT 'personajes' as origen, p.id, p.nombre as titulo, p.imagen, 
                                    CONCAT('Puesto #', p.puesto, ' · Puntos: ', p.total) as subtitulo,
                                    'image' as tipo, '/imagenes/retratos/' as ruta_base,
                                    COALESCE(j.nombre, 'Personaje') as badge,
                                    p.puesto as puesto,
                                    NULL as calificacion,
                                    p.total as puntos,
                                    NULL as correo,
                                    NULL as cant_personajes,
                                    NULL as top_personaje,
                                    NULL as top_puntos,
                                    p.id as personaje_id
                             FROM personaje p
                             LEFT JOIN juegos j ON p.juego_id = j.id)
                            UNION ALL
                            (SELECT 'juegos' as origen, j.id, j.nombre as titulo, j.imagen,
                                    CONCAT('Puesto #', j.puesto, ' · Calificación: ', j.calificacion) as subtitulo,
                                    'image' as tipo, '/imagenes/retratos/' as ruta_base,
                                    'Juego' as badge,
                                    j.puesto as puesto,
                                    j.calificacion as calificacion,
                                    j.puntos as puntos,
                                    c.email as correo,
                                    (SELECT COUNT(*) FROM personaje p WHERE p.juego_id = j.id) as cant_personajes,
                                    (SELECT p2.nombre FROM personaje p2 WHERE p2.juego_id = j.id ORDER BY p2.total DESC, p2.id ASC LIMIT 1) as top_personaje,
                                    (SELECT p2.total FROM personaje p2 WHERE p2.juego_id = j.id ORDER BY p2.total DESC, p2.id ASC LIMIT 1) as top_puntos,
                                    NULL as personaje_id
                             FROM juegos j
                             LEFT JOIN correo c ON j.correo_id = c.id)
                            UNION ALL
                            (SELECT 'destacados' as origen, d.id, 
                                    CONCAT('Destacado #', d.id, ' — ', d.categoria) as titulo, 
                                    d.imagen, CONCAT('Categoría: ', d.categoria) as subtitulo,
                                    IF(d.tipo = 'video', 'video', 'image') as tipo,
                                    '/imagenes/destacados/' as ruta_base,
                                    'Destacado' as badge,
                                    d.id as puesto,
                                    NULL as calificacion,
                                    NULL as puntos,
                                    NULL as correo,
                                    NULL as cant_personajes,
                                    NULL as top_personaje,
                                    NULL as top_puntos,
                                    d.personaje_id as personaje_id
                             FROM destacados d)
                            LIMIT %s OFFSET %s
                            """,
                            (per_page, offset),
                        )
                    rows = cur.fetchall()
                    for r in rows:
                        img = (r.get("imagen") or "default.png").strip()
                        ruta_base = r.get("ruta_base") or "/imagenes/retratos/"
                        tipo_raw = str(r.get("tipo") or "image").lower()
                        is_video = tipo_raw == "video" or img.lower().endswith((".webm", ".mp4", ".mov", ".mkv", ".ogv", ".ogg", ".avi", ".flv", ".wmv"))
                        pts = r.get("puntos")
                        pts_str = f"{round(float(pts), 1)}" if pts is not None else "-"
                        top_pts = r.get("top_puntos")
                        top_pts_str = f"{round(float(top_pts), 1)}" if top_pts is not None else "-"
                        thumb_url = (url_miniatura_video(img) or f"{ruta_base}{img}") if is_video else f"{ruta_base}{img}"
                        items.append({
                            "id": f"{r['origen']}-{r['id']}",
                            "type": "video" if is_video else "image",
                            "thumbnail_url": thumb_url,
                            "url": f"{ruta_base}{img}",
                            "title": r.get("titulo") or f"Item #{r['id']}",
                            "subtitle": r.get("subtitulo") or "",
                            "meta": r.get("badge"),
                            "category": r.get("origen"),
                            "badge": r.get("badge"),
                            "puesto": r.get("puesto"),
                            "calificacion": r.get("calificacion"),
                            "puntos": pts_str,
                            "correo": r.get("correo") or "Sin correo",
                            "cant_personajes": int(r.get("cant_personajes") or 0) if r.get("cant_personajes") is not None else None,
                            "top_personaje": r.get("top_personaje"),
                            "top_puntos": top_pts_str,
                            "personaje_id": r.get("personaje_id"),
                        })

    except Exception as e:
        print(f"[Error] Fallo al consultar galeria multimedia: {e}")

    has_more = (offset + len(items)) < total_count

    return {
        "items": items,
        "page": page,
        "per_page": per_page,
        "total": total_count,
        "has_more": has_more,
        "category": cat,
        "counts": conteos,
    }
