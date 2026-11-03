import json
from typing import Dict, Any, List, Optional
from database import GET_DB_CONNECTION


def asegurar_tabla_favoritos():
    """
    Garantiza que la tabla 'favoritos' exista en la base de datos MySQL.
    """
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                cursor.execute("""
                    CREATE TABLE IF NOT EXISTS favoritos (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        usuario_id INT DEFAULT 1,
                        item_id VARCHAR(150) NOT NULL,
                        tipo VARCHAR(30) NOT NULL,
                        referencia_id INT DEFAULT NULL,
                        titulo VARCHAR(255) DEFAULT '',
                        subtitulo VARCHAR(255) DEFAULT '',
                        url TEXT NOT NULL,
                        thumbnail_url TEXT NOT NULL,
                        categoria VARCHAR(50) DEFAULT 'destacados',
                        badge VARCHAR(100) DEFAULT '',
                        puesto INT DEFAULT NULL,
                        puntos VARCHAR(20) DEFAULT NULL,
                        calificacion VARCHAR(20) DEFAULT NULL,
                        metadata JSON DEFAULT NULL,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        UNIQUE KEY uk_user_item (usuario_id, item_id)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
                """)
                conn.commit()
    except Exception as e:
        print(f"[FAVORITOS ERROR] Error al asegurar tabla favoritos: {e}")


def listar_favoritos_service(usuario_id: Optional[int] = None) -> Dict[str, Any]:
    """
    Retorna la lista de todos los elementos favoritos ordenados por fecha de creación descendente.
    """
    asegurar_tabla_favoritos()
    u_id = usuario_id if (usuario_id is not None and usuario_id > 0) else 1
    items: List[Dict[str, Any]] = []
    ids: List[str] = []

    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                cursor.execute("""
                    SELECT id, usuario_id, item_id, tipo, referencia_id,
                           titulo, subtitulo, url, thumbnail_url,
                           categoria, badge, puesto, puntos, calificacion,
                           metadata, created_at
                    FROM favoritos
                    WHERE usuario_id = %s
                    ORDER BY id DESC
                """, (u_id,))
                rows = cursor.fetchall()
                for r in rows:
                    item_id = str(r["item_id"])
                    ids.append(item_id)

                    meta = {}
                    if r.get("metadata"):
                        if isinstance(r["metadata"], dict):
                            meta = r["metadata"]
                        elif isinstance(r["metadata"], str):
                            try:
                                meta = json.loads(r["metadata"])
                            except Exception:
                                meta = {}

                    # Tipo de medio normalizado
                    t = r.get("tipo") or "image"
                    if t not in ("video", "image"):
                        t = "video" if str(r["url"]).lower().endswith((".mp4", ".webm", ".mov", ".mkv", ".ogv", ".ogg")) else "image"

                    item_obj = {
                        "id": item_id,
                        "type": t,
                        "title": r.get("titulo") or "",
                        "subtitle": r.get("subtitulo") or "",
                        "url": r["url"],
                        "thumbnail_url": r["thumbnail_url"],
                        "category": r.get("categoria") or "destacados",
                        "badge": r.get("badge") or "",
                        "puesto": r.get("puesto"),
                        "puntos": r.get("puntos"),
                        "calificacion": r.get("calificacion"),
                        "personaje_id": r.get("referencia_id") or meta.get("personaje_id"),
                        **meta
                    }
                    items.append(item_obj)
    except Exception as e:
        print(f"[FAVORITOS ERROR] Error al listar favoritos: {e}")

    return {
        "items": items,
        "ids": ids,
        "total": len(items)
    }


def toggle_favorito_service(datos: Dict[str, Any], usuario_id: Optional[int] = None) -> Dict[str, Any]:
    """
    Alterna el estado de favorito de un elemento: lo inserta si no existe, o lo elimina si ya existe.
    Retorna si quedó guardado como favorito y el total actual de favoritos.
    """
    asegurar_tabla_favoritos()
    u_id = usuario_id if (usuario_id is not None and usuario_id > 0) else 1
    item_id = (datos.get("id") or "").strip()
    if not item_id:
        raise ValueError("El campo 'id' del elemento es obligatorio.")

    es_favorito = False
    total = 0
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                # 1. Comprobar si ya existe
                cursor.execute(
                    "SELECT id FROM favoritos WHERE usuario_id = %s AND item_id = %s",
                    (u_id, item_id)
                )
                existente = cursor.fetchone()

                if existente:
                    # Si ya existe, eliminarlo
                    cursor.execute(
                        "DELETE FROM favoritos WHERE usuario_id = %s AND item_id = %s",
                        (u_id, item_id)
                    )
                    conn.commit()
                    es_favorito = False
                else:
                    # Si no existe, insertarlo
                    tipo = str(datos.get("type") or "image").lower()
                    url = str(datos.get("url") or datos.get("thumbnail_url") or "").strip()
                    thumb = str(datos.get("thumbnail_url") or datos.get("url") or "").strip()
                    titulo = str(datos.get("title") or "")[:255]
                    subtitulo = str(datos.get("subtitle") or "")[:255]
                    categoria = str(datos.get("category") or "destacados")[:50]
                    badge = str(datos.get("badge") or "")[:100]

                    puesto = datos.get("puesto")
                    try:
                        puesto = int(puesto) if puesto is not None and str(puesto).isdigit() else None
                    except Exception:
                        puesto = None

                    puntos = str(datos.get("puntos") or "")[:20] if datos.get("puntos") is not None else None
                    calif = str(datos.get("calificacion") or "")[:20] if datos.get("calificacion") is not None else None

                    ref_id = datos.get("personaje_id") or datos.get("referencia_id")
                    try:
                        ref_id = int(ref_id) if ref_id is not None and str(ref_id).isdigit() else None
                    except Exception:
                        ref_id = None

                    meta_dict = {
                        k: v for k, v in datos.items()
                        if k not in ("id", "type", "url", "thumbnail_url", "title", "subtitle", "category", "badge", "puesto", "puntos", "calificacion", "personaje_id")
                        and v is not None
                    }
                    meta_json = json.dumps(meta_dict, ensure_ascii=False) if meta_dict else None

                    cursor.execute("""
                        INSERT INTO favoritos (
                            usuario_id, item_id, tipo, referencia_id,
                            titulo, subtitulo, url, thumbnail_url,
                            categoria, badge, puesto, puntos, calificacion, metadata
                        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """, (
                        u_id, item_id, tipo, ref_id,
                        titulo, subtitulo, url, thumb,
                        categoria, badge, puesto, puntos, calif, meta_json
                    ))
                    conn.commit()
                    es_favorito = True

                # Conteo total actualizado
                cursor.execute("SELECT COUNT(*) as c FROM favoritos WHERE usuario_id = %s", (u_id,))
                total = int(cursor.fetchone()["c"] or 0)
    except Exception as e:
        print(f"[FAVORITOS ERROR] Error al alternar favorito {item_id}: {e}")
        raise e

    return {
        "item_id": item_id,
        "favorito": es_favorito,
        "total": total
    }


def sincronizar_favoritos_locales_service(items: List[Dict[str, Any]], usuario_id: Optional[int] = None) -> Dict[str, Any]:
    """
    Recibe favoritos locales de localStorage y los guarda en MySQL con INSERT IGNORE
    para preservar todo lo que el usuario ya tenía guardado.
    """
    asegurar_tabla_favoritos()
    u_id = usuario_id if (usuario_id is not None and usuario_id > 0) else 1
    if not items:
        return listar_favoritos_service(u_id)

    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cursor:
                for datos in items:
                    item_id = (datos.get("id") or "").strip()
                    if not item_id:
                        continue
                    tipo = str(datos.get("type") or "image").lower()
                    url = str(datos.get("url") or datos.get("thumbnail_url") or "").strip()
                    thumb = str(datos.get("thumbnail_url") or datos.get("url") or "").strip()
                    titulo = str(datos.get("title") or "")[:255]
                    subtitulo = str(datos.get("subtitle") or "")[:255]
                    categoria = str(datos.get("category") or "destacados")[:50]
                    badge = str(datos.get("badge") or "")[:100]

                    puesto = datos.get("puesto")
                    try:
                        puesto = int(puesto) if puesto is not None and str(puesto).isdigit() else None
                    except Exception:
                        puesto = None

                    puntos = str(datos.get("puntos") or "")[:20] if datos.get("puntos") is not None else None
                    calif = str(datos.get("calificacion") or "")[:20] if datos.get("calificacion") is not None else None

                    ref_id = datos.get("personaje_id") or datos.get("referencia_id")
                    try:
                        ref_id = int(ref_id) if ref_id is not None and str(ref_id).isdigit() else None
                    except Exception:
                        ref_id = None

                    meta_dict = {
                        k: v for k, v in datos.items()
                        if k not in ("id", "type", "url", "thumbnail_url", "title", "subtitle", "category", "badge", "puesto", "puntos", "calificacion", "personaje_id")
                        and v is not None
                    }
                    meta_json = json.dumps(meta_dict, ensure_ascii=False) if meta_dict else None

                    cursor.execute("""
                        INSERT IGNORE INTO favoritos (
                            usuario_id, item_id, tipo, referencia_id,
                            titulo, subtitulo, url, thumbnail_url,
                            categoria, badge, puesto, puntos, calificacion, metadata
                        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """, (
                        u_id, item_id, tipo, ref_id,
                        titulo, subtitulo, url, thumb,
                        categoria, badge, puesto, puntos, calif, meta_json
                    ))
                conn.commit()
    except Exception as e:
        print(f"[FAVORITOS ERROR] Error al sincronizar favoritos locales: {e}")

    return listar_favoritos_service(u_id)

