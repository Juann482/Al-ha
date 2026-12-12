import os
import sys
from pathlib import Path
from typing import Optional, Union

# Asegurar codificación segura de consola en Windows (evitar UnicodeEncodeError charmap)
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


from fastapi import FastAPI, Request, status, Query, Response, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse, FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from src.routers import (
    correo_router,
    destacado_router,
    juego_router,
    personaje_router,
    export_router,
    favorito_router,
)
from src.services.favoritos_service import asegurar_tabla_favoritos
from src.services.juegos_calidad_migration import asegurar_columna_calidad_juegos
from src.services.galeria_service import (
    obtener_media_galeria_service,
    obtener_conteos_galeria_db,
)
from src.services.correo import autenticar_correo_service
from src.utils import (
    obtener_usuario_actual,
    fijar_cookie_sesion,
    eliminar_cookie_sesion,
    validar_url_redireccion,
    generar_iniciales,
    get_client_ip,
    check_login_rate_limit,
    record_failed_login,
    reset_login_attempts,
    create_access_token,
)
import mimetypes

# Asegurar tipos MIME para reproducción de video en navegador
mimetypes.add_type("video/ogg", ".ogv")
mimetypes.add_type("video/ogg", ".ogg")
mimetypes.add_type("video/webm", ".webm")
mimetypes.add_type("video/mp4", ".mp4")

# ------------------------------------------------------------------------------
# 1. Configuración de Rutas y Directorios Base
# ------------------------------------------------------------------------------
if getattr(sys, "frozen", False):
    _exe_dir = Path(sys.executable).resolve().parent
    if (_exe_dir / "templates").exists():
        BASE_DIR = _exe_dir
    elif (_exe_dir.parent.parent / "templates").exists():
        BASE_DIR = _exe_dir.parent.parent
    elif (Path.cwd() / "templates").exists():
        BASE_DIR = Path.cwd()
    else:
        BASE_DIR = _exe_dir
else:
    BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
TEMPLATES_DIR = BASE_DIR / "templates"
IMAGENES_DIR = BASE_DIR / "imagenes"

# Asegurar directorios de almacenamiento de multimedia
IMAGENES_DIR.mkdir(parents=True, exist_ok=True)
(IMAGENES_DIR / "destacados").mkdir(parents=True, exist_ok=True)
(IMAGENES_DIR / "retratos").mkdir(parents=True, exist_ok=True)
(IMAGENES_DIR / "thumbs").mkdir(parents=True, exist_ok=True)

# ------------------------------------------------------------------------------
# 2. Inicialización de la Aplicación FastAPI
# ------------------------------------------------------------------------------
app = FastAPI(
    title="Aléha API",
    version="1.0.0",
    description="API REST modular para la gestión de Correos, Juegos, Personajes y Destacados.",
    docs_url="/docs",
    redoc_url="/redoc",
)

@app.on_event("startup")
async def startup_event():
    import asyncio
    from src.services.logros_service import verificar_y_ejecutar_corte_semanal_automatico

    # 1. Asegurar tabla de favoritos en MySQL
    try:
        asegurar_tabla_favoritos()
    except Exception as e:
        print(f"[STARTUP ERROR] Error al verificar tabla favoritos: {e}")

    # 2. Asegurar columna calidad en juegos y sincronizar personajes
    try:
        asegurar_columna_calidad_juegos()
    except Exception as e:
        print(f"[STARTUP ERROR] Error al asegurar columna calidad de juegos: {e}")

    # 2. Verificar y ejecutar corte semanal al iniciar si corresponde
    try:
        verificar_y_ejecutar_corte_semanal_automatico()
    except Exception as e:
        print(f"[STARTUP ERROR] Error al verificar corte semanal automatico: {e}")

    # 2. Tarea de fondo: verifica cada hora si ya inició una nueva semana ISO
    async def cron_loop_semanal():
        while True:
            await asyncio.sleep(3600)  # Cada 1 hora
            try:
                verificar_y_ejecutar_corte_semanal_automatico()
            except Exception as e:
                print(f"[CRON ERROR] Error en verificación de corte semanal: {e}")

    asyncio.create_task(cron_loop_semanal())

# ------------------------------------------------------------------------------
# 3. Configuración de Middleware (CORS y Seguridad)
# ------------------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    """
    Inyecta cabeceras HTTP de endurecimiento de seguridad (Security Hardening).
    """
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

    # Prevenir que vistas privadas queden cacheadas en el navegador (evita acceso por historial/atrás)
    content_type = response.headers.get("content-type", "").lower()
    if "text/html" in content_type:
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0, private"
        response.headers["Pragma"] = "no-cache"

    return response


def check_web_auth(request: Request):
    """
    Comprueba si existe un usuario autenticado para las vistas web.
    Si no hay sesión válida, retorna (None, RedirectResponse hacia /login?next=...).
    Si hay sesión activa, retorna (usuario, None).
    """
    usuario = obtener_usuario_actual(request)
    if not usuario:
        dest_path = str(request.url.path)
        if request.url.query:
            dest_path += f"?{request.url.query}"
        return None, RedirectResponse(url=f"/login?next={dest_path}", status_code=303)
    return usuario, None

# ------------------------------------------------------------------------------
# 4. Montaje de Archivos Estáticos y Recursos Multimedia con Caché Óptima
# ------------------------------------------------------------------------------
class CachedStaticFiles(StaticFiles):
    """
    Subclase de StaticFiles que añade cabeceras de caché prolongada y streaming de rangos
    para evitar re-descargas pesadas y stuttering de videos e imágenes.
    """
    def file_response(self, *args, **kwargs) -> Response:
        resp = super().file_response(*args, **kwargs)
        resp.headers.setdefault("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800")
        resp.headers.setdefault("Accept-Ranges", "bytes")
        return resp


if IMAGENES_DIR.exists():
    app.mount("/imagenes", CachedStaticFiles(directory=str(IMAGENES_DIR)), name="imagenes")

if STATIC_DIR.exists():
    app.mount("/static", CachedStaticFiles(directory=str(STATIC_DIR)), name="static")
    # Alias /assets para plantillas que referencian recursos como 'assets/styles.css'
    app.mount("/assets", CachedStaticFiles(directory=str(STATIC_DIR)), name="assets")

# Configuración de motor de plantillas HTML
templates = Jinja2Templates(directory=str(TEMPLATES_DIR)) if TEMPLATES_DIR.exists() else None


@app.get("/favicon.ico", include_in_schema=False)
async def favicon():
    fav_path = STATIC_DIR / "img" / "favicon.ico"
    if fav_path.exists():
        return FileResponse(fav_path, media_type="image/x-icon")
    return Response(status_code=204)


@app.get("/manifest.json", include_in_schema=False)
async def pwa_manifest():
    manifest_path = STATIC_DIR / "manifest.json"
    if manifest_path.exists():
        return FileResponse(manifest_path, media_type="application/manifest+json")
    return Response(status_code=404)


@app.get("/sw.js", include_in_schema=False)
async def pwa_service_worker():
    sw_path = STATIC_DIR / "sw.js"
    if sw_path.exists():
        return FileResponse(
            sw_path,
            media_type="application/javascript",
            headers={
                "Service-Worker-Allowed": "/",
                "Cache-Control": "no-cache, no-store, must-revalidate",
            }
        )
    return Response(status_code=404)

# ------------------------------------------------------------------------------
# 5. Vistas Web / Plantillas HTML del Frontend
# ------------------------------------------------------------------------------
@app.get("/dashboard", response_class=HTMLResponse, tags=["Vistas Web"], include_in_schema=False)
@app.get("/dashboard.html", response_class=HTMLResponse, tags=["Vistas Web"], include_in_schema=False)
async def view_dashboard(request: Request):
    usuario, redirect = check_web_auth(request)
    if redirect:
        return redirect

    if templates:
        from src.services.personaje import obtener_metricas_puestos_personajes_service
        from src.services.ascensos_service import obtener_ultimos_ascensos, obtener_metricas_ascensos
        from datetime import datetime

        metricas = obtener_metricas_puestos_personajes_service()
        ascensos = obtener_ultimos_ascensos(limit=16)
        metricas_ascensos = obtener_metricas_ascensos()

        stats = [
            {
                "card_class": "card-gold",
                "label": "Puesto dorado",
                "delta": f"{metricas['pct_dorado']}%" if metricas.get("pct_dorado") else "≥80 pts",
                "delta_class": "gold",
                "valor": str(metricas["puesto_dorado"]),
                "gradient_id": "spark-gold",
                "stop_color": "#f59e0b",
                "stroke_color": "#facc15",
                "spark_d": "M0,22 L14,17 L28,19 L42,10 L56,13 L70,6 L84,9 L100,3",
                "fill_d": "M0,22 L14,17 L28,19 L42,10 L56,13 L70,6 L84,9 L100,3 L100,28 L0,28 Z",
                "has_gradient": True,
            },
            {
                "card_class": "card-silver",
                "label": "Puesto plateado",
                "delta": f"{metricas['pct_plateado']}%" if metricas.get("pct_plateado") else "≥60 pts",
                "delta_class": "silver",
                "valor": str(metricas["puesto_plateado"]),
                "gradient_id": "spark-silver",
                "stop_color": "#e2e8f0",
                "stroke_color": "#cbd5e1",
                "spark_d": "M0,20 L14,20 L28,15 L42,16 L56,11 L70,12 L84,7 L100,8",
                "fill_d": "M0,20 L14,20 L28,15 L42,16 L56,11 L70,12 L84,7 L100,8 L100,28 L0,28 Z",
                "has_gradient": True,
            },
            {
                "card_class": "card-bronze",
                "label": "Puesto bronce",
                "delta": f"{metricas['pct_bronce']}%" if metricas.get("pct_bronce") else "≥40 pts",
                "delta_class": "bronze",
                "valor": str(metricas["puesto_bronce"]),
                "gradient_id": "spark-bronze",
                "stop_color": "#ea580c",
                "stroke_color": "#fb923c",
                "spark_d": "M0,14 L14,15 L28,12 L42,18 L56,16 L70,13 L84,14 L100,10",
                "fill_d": "M0,14 L14,15 L28,12 L42,18 L56,16 L70,13 L84,14 L100,10 L100,28 L0,28 Z",
                "has_gradient": True,
            },
            {
                "card_class": "card-total",
                "label": "Total de personajes",
                "delta": "100%",
                "delta_class": "total",
                "valor": str(metricas["total_personajes"]),
                "gradient_id": "spark-total",
                "stop_color": "#6366f1",
                "stroke_color": "#818cf8",
                "spark_d": "M0,18 L14,12 L28,15 L42,9 L56,12 L70,7 L84,11 L100,4",
                "fill_d": "M0,18 L14,12 L28,15 L42,9 L56,12 L70,7 L84,11 L100,4 L100,28 L0,28 Z",
                "has_gradient": True,
            },
        ]
        from src.services.logros_service import obtener_resumen_semanal_dashboard
        resumen_semanal = obtener_resumen_semanal_dashboard()

        return templates.TemplateResponse(
            request=request,
            name="dashboard.html",
            context={
                "active_page": "dashboard",
                "usuario_actual": usuario,
                "nombre_usuario": usuario.get("nombre") or "Aléha Studio",
                "usuario_iniciales": generar_iniciales(usuario.get("nombre")),
                "usuario_email": usuario.get("email") or "",
                "fecha_hoy": datetime.now().strftime("%d de %m de %Y"),
                "metricas": metricas,
                "stats": stats,
                "ascensos": ascensos,
                "metricas_ascensos": metricas_ascensos,
                "resumen_semanal": resumen_semanal,
            },
        )
    return HTMLResponse("<h1>Dashboard</h1><p>Motor de plantillas no disponible.</p>")


@app.get("/api/v1/ascensos", tags=["Ranking"], include_in_schema=False)
@app.get("/api/ascensos", tags=["Ranking"])
def api_obtener_ascensos(tipo: Optional[str] = None, limit: int = 16):
    """
    Endpoint para consultar los últimos ascensos registrados en tiempo real.
    """
    from src.services.ascensos_service import obtener_ultimos_ascensos, obtener_metricas_ascensos
    return {
        "ascensos": obtener_ultimos_ascensos(limit=limit, tipo_filtro=tipo),
        "metricas": obtener_metricas_ascensos(),
    }


@app.post("/api/ranking/corte-semanal", tags=["Ranking"])
def api_corte_semanal():
    """
    Ejecuta el corte semanal del ranking y avanza las rachas de longevidad.
    """
    from src.services.logros_service import avanzar_corte_semanal
    return avanzar_corte_semanal(incrementar=True)


@app.get("/api/ranking/resumen-semanal", tags=["Ranking"])
def api_resumen_semanal():
    """
    Retorna el cuadro de honor y récords semanales en Top 1-5, 10, 50 y 100.
    """
    from src.services.logros_service import obtener_resumen_semanal_dashboard
    return obtener_resumen_semanal_dashboard()


@app.get("/api/buscar-global", tags=["Búsqueda"])
def api_buscar_global(q: str = Query(default="", min_length=1)):
    """
    Búsqueda global reactiva entre Personajes y Videojuegos para la paleta de comandos (Ctrl+K).
    """
    from database import GET_DB_CONNECTION
    patron = f"%{q.strip()}%"
    resultados = {"personajes": [], "juegos": []}
    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cur:
                # 1. Personajes
                cur.execute("""
                    SELECT p.id, p.nombre, p.imagen, p.puesto, p.total,
                           COALESCE(j.nombre, 'Sin juego') AS juego_nombre
                    FROM personaje p
                    LEFT JOIN juegos j ON p.juego_id = j.id
                    WHERE p.nombre LIKE %s OR j.nombre LIKE %s OR p.caracteristica LIKE %s
                    ORDER BY p.puesto ASC, p.total DESC
                    LIMIT 6
                """, (patron, patron, patron))
                rows_p = cur.fetchall() or []
                for r in rows_p:
                    resultados["personajes"].append({
                        "id": r["id"],
                        "nombre": r["nombre"],
                        "imagen": f"/imagenes/retratos/{r['imagen'] or 'default.png'}",
                        "puesto": r["puesto"],
                        "total": float(r["total"] or 0),
                        "juego": r["juego_nombre"],
                    })

                # 2. Juegos
                cur.execute("""
                    SELECT j.id, j.nombre, j.imagen, j.puesto, j.puntos, j.calificacion,
                           (SELECT COUNT(*) FROM personaje p WHERE p.juego_id = j.id) AS total_personajes
                    FROM juegos j
                    WHERE j.nombre LIKE %s
                    ORDER BY j.puesto ASC
                    LIMIT 4
                """, (patron,))
                rows_j = cur.fetchall() or []
                for r in rows_j:
                    resultados["juegos"].append({
                        "id": r["id"],
                        "nombre": r["nombre"],
                        "imagen": f"/imagenes/retratos/{r['imagen'] or 'default.png'}",
                        "puesto": r["puesto"],
                        "puntos": float(r["puntos"] or 0),
                        "calificacion": float(r["calificacion"] or 0),
                        "total_personajes": r["total_personajes"],
                    })
    except Exception as e:
        print(f"[Error Busqueda Global] {e}")
    return resultados



@app.get("/personajes", response_class=HTMLResponse, tags=["Vistas Web"], include_in_schema=False)
async def view_tablas(request: Request):
    # Si la petición es API esperando JSON puro (sin navegación HTML)
    if "application/json" in request.headers.get("accept", "") and "text/html" not in request.headers.get("accept", ""):
        from src.services.personaje import obtener_todos_los_personajes_service
        from src.transformers.personaje_transformer import transform_personajes
        ranking = request.query_params.get("ranking", "false").lower() in ("true", "1")
        personajes = obtener_todos_los_personajes_service()
        return JSONResponse(content=transform_personajes(personajes, recalcular_puestos=ranking))

    usuario, redirect = check_web_auth(request)
    if redirect:
        return redirect

    if templates:
        from src.services.personaje import obtener_todos_los_personajes_service
        from src.services.juegos import obtener_todos_los_juegos_service
        from src.services.logros_service import obtener_logros_todos_los_personajes
        from src.transformers.personaje_transformer import transform_personajes
        raw_personajes = obtener_todos_los_personajes_service()
        personajes = transform_personajes(raw_personajes)
        juegos = obtener_todos_los_juegos_service()
        logros_personajes = obtener_logros_todos_los_personajes()
        return templates.TemplateResponse(
            request=request,
            name="personajes.html",
            context={
                "active_page": "tablas",
                "active_subtab": "personajes",
                "usuario_actual": usuario,
                "nombre_usuario": usuario.get("nombre") or "Usuario",
                "usuario_iniciales": generar_iniciales(usuario.get("nombre")),
                "usuario_email": usuario.get("email") or "",
                "personajes": personajes,
                "logros_personajes": logros_personajes,
                "total_personajes": len(personajes),
                "total_juegos": len(juegos),
                "juegos": juegos,
            },
        )
    return HTMLResponse("<h1>Tablas</h1><p>Motor de plantillas no disponible.</p>")


@app.get("/juegos", response_class=HTMLResponse, tags=["Vistas Web"], include_in_schema=False)
@app.get("/juegos.html", response_class=HTMLResponse, tags=["Vistas Web"], include_in_schema=False)
@app.get("/personajes/juegos", response_class=HTMLResponse, tags=["Vistas Web"], include_in_schema=False)
async def view_juegos(request: Request):
    # Si la petición es API esperando JSON puro (sin navegación HTML)
    if "application/json" in request.headers.get("accept", "") and "text/html" not in request.headers.get("accept", ""):
        from src.services.juegos import obtener_todos_los_juegos_service
        from src.transformers.juegos_transformer import transform_juegos
        return JSONResponse(content=transform_juegos(obtener_todos_los_juegos_service()))

    usuario, redirect = check_web_auth(request)
    if redirect:
        return redirect

    if templates:
        from src.services.juegos import obtener_todos_los_juegos_enriquecidos_service
        from src.services.personaje import obtener_todos_los_personajes_service
        juegos = obtener_todos_los_juegos_enriquecidos_service()
        personajes = obtener_todos_los_personajes_service()
        total_juegos = len(juegos)
        total_personajes = len(personajes)
        promedio_puntos = round(sum(j["puntos"] for j in juegos) / total_juegos, 1) if total_juegos > 0 else 0

        return templates.TemplateResponse(
            request=request,
            name="juegos.html",
            context={
                "active_page": "juegos",
                "active_subtab": "juegos",
                "usuario_actual": usuario,
                "nombre_usuario": usuario.get("nombre") or "Usuario",
                "usuario_iniciales": generar_iniciales(usuario.get("nombre")),
                "usuario_email": usuario.get("email") or "",
                "juegos": juegos,
                "total_juegos": total_juegos,
                "total_personajes": total_personajes,
                "promedio_puntos": promedio_puntos,
            },
        )
    return HTMLResponse("<h1>Juegos</h1><p>Motor de plantillas no disponible.</p>")



@app.get("/formularios", response_class=HTMLResponse, tags=["Vistas Web"], include_in_schema=False)
@app.get("/formularios.html", response_class=HTMLResponse, tags=["Vistas Web"], include_in_schema=False)
async def view_formularios(request: Request):
    usuario, redirect = check_web_auth(request)
    if redirect:
        return redirect

    if templates:
        from src.services.juegos import obtener_todos_los_juegos_service
        from src.services.personaje import obtener_todos_los_personajes_service
        from src.loaders import GETALL_juegos_con_personajes_db
        juegos_raw = obtener_todos_los_juegos_service()
        juegos = sorted(juegos_raw, key=lambda j: (j.get("nombre") or "").lower())
        juegos_enriquecidos = GETALL_juegos_con_personajes_db()
        juegos_ranking_data = []
        for j in juegos_enriquecidos:
            try:
                p_num = int(j.get("puesto") or 999)
            except (ValueError, TypeError):
                p_num = 999
            juegos_ranking_data.append({
                "id": j["id"],
                "nombre": j.get("nombre") or "",
                "puntos": round(float(j.get("puntos") or 0.0), 2),
                "puesto": p_num,
                "total_personajes": int(j.get("total_personajes") or 0),
            })

        personajes = obtener_todos_los_personajes_service()
        total_personajes = len(personajes)
        max_puesto = max((int(p.get("puesto") or 0) for p in personajes), default=0)
        siguiente_puesto = max(total_personajes + 1, max_puesto + 1)
        from src.transformers.personaje_transformer import calcular_total_personaje
        ranking_scores = []
        for p in personajes:
            t = p.get("total")
            v1 = float(p.get("valor1") or 0)
            v2 = float(p.get("valor2") or 0)
            v3 = float(p.get("valor3") or 0)
            if t is None:
                t = calcular_total_personaje(v1, v2, v3)
            ranking_scores.append({
                "total": float(t or 0),
                "v3": v3,
                "v2": v2,
                "v1": v1,
            })

        return templates.TemplateResponse(
            request=request,
            name="formularios.html",
            context={
                "active_page": "formularios",
                "usuario_actual": usuario,
                "nombre_usuario": usuario.get("nombre") or "Usuario",
                "usuario_iniciales": generar_iniciales(usuario.get("nombre")),
                "usuario_email": usuario.get("email") or "",
                "juegos": juegos,
                "juegos_ranking_data": juegos_ranking_data,
                "total_personajes": total_personajes,
                "total_juegos": len(juegos),
                "siguiente_puesto": siguiente_puesto,
                "ranking_scores": ranking_scores,
            },
        )
    return HTMLResponse("<h1>Formularios</h1><p>Motor de plantillas no disponible.</p>")


@app.get("/galeria", response_class=HTMLResponse, tags=["Vistas Web"], include_in_schema=False)
@app.get("/galeria.html", response_class=HTMLResponse, tags=["Vistas Web"], include_in_schema=False)
async def view_galeria(request: Request):
    usuario, redirect = check_web_auth(request)
    if redirect:
        return redirect

    if templates:
        from src.services.juegos import obtener_todos_los_juegos_service
        conteos = obtener_conteos_galeria_db()
        juegos_raw = obtener_todos_los_juegos_service() or []
        juegos = sorted(juegos_raw, key=lambda j: (j.get("nombre") or "").lower())
        return templates.TemplateResponse(
            request=request,
            name="galeria.html",
            context={
                "active_page": "galeria",
                "usuario_actual": usuario,
                "nombre_usuario": usuario.get("nombre") or "Usuario",
                "usuario_iniciales": generar_iniciales(usuario.get("nombre")),
                "usuario_email": usuario.get("email") or "",
                "conteos": conteos,
                "juegos": juegos,
            },
        )
    return HTMLResponse("<h1>Galería</h1><p>Motor de plantillas no disponible.</p>")


@app.get("/api/thumb/video/{filename:path}", include_in_schema=False)
def get_video_thumbnail(filename: str):
    """
    Sirve o genera bajo demanda una miniatura WebP ligera (cacheada en imagenes/thumbs)
    para evitar abrir múltiples decodificadores de video en la galería y modales.
    """
    from src.utils.video_thumbs import obtener_o_generar_miniatura_video
    nombre_seguro = os.path.basename(filename or "")
    thumb_path = obtener_o_generar_miniatura_video(nombre_seguro)
    if thumb_path and thumb_path.exists():
        return FileResponse(
            thumb_path,
            media_type="image/webp",
            headers={"Cache-Control": "public, max-age=2592000, immutable"},
        )
    fallback = IMAGENES_DIR / "retratos" / "default.png"
    if fallback.exists():
        return FileResponse(fallback, media_type="image/png")
    return Response(status_code=404)


# ------------------------------------------------------------------------------
# 5.1 Endpoint API: Galería Multimedia (Personajes, Juegos, Destacados)
# ------------------------------------------------------------------------------
@app.get("/api/media", tags=["Galería"])
def get_galeria_media(
    response: Response,
    category: str = Query(
        "personajes",
        description="Filtro de categoría: 'personajes', 'juegos', 'destacados' o 'todos'",
    ),
    page: int = Query(1, ge=1, description="Número de página"),
    per_page: int = Query(40, ge=1, le=100, description="Cantidad de elementos por lote"),
    q: Optional[str] = Query(None, description="Término de búsqueda opcional"),
    seed: Optional[int] = Query(None, description="Semilla aleatoria para paginación consistente"),
    piel: Optional[str] = Query(None, description="Filtro de tipo de piel"),
    cabello: Optional[str] = Query(None, description="Filtro de color de cabello"),
    cuerpo: Optional[str] = Query(None, description="Filtro de tipo de cuerpo"),
    tamano: Optional[str] = Query(None, description="Filtro de estatura"),
    sex: Optional[str] = Query(None, description="Filtro de contenido sexual (SI/NO)"),
    tam_tetas: Optional[str] = Query(None, description="Filtro de tamaño de tetas"),
    tam_culo: Optional[str] = Query(None, description="Filtro de tamaño de culo"),
    juego_id: Optional[int] = Query(None, description="Filtro por ID de videojuego"),
):
    """
    Retorna la colección paginada de archivos multimedia dividida por:
    - **personajes**: Todos los personajes con sus retratos, nombres y puntajes.
    - **juegos**: Todos los juegos con sus portadas, calificaciones y puntos.
    - **destacados**: Todos los momentos destacados (fotos y videos) de los personajes.
    - **todos**: Colección combinada de todas las categorías.
    """
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    response.headers["Pragma"] = "no-cache"
    return obtener_media_galeria_service(
        category=category,
        page=page,
        per_page=per_page,
        search=q,
        seed=seed,
        piel=piel,
        cabello=cabello,
        cuerpo=cuerpo,
        tamano=tamano,
        sex=sex,
        tam_tetas=tam_tetas,
        tam_culo=tam_culo,
        juego_id=juego_id,
    )


@app.get("/login", response_class=HTMLResponse, tags=["Vistas Web"], include_in_schema=False)
@app.get("/login.html", response_class=HTMLResponse, tags=["Vistas Web"], include_in_schema=False)
async def view_login(
    request: Request,
    next: Optional[str] = Query(None),
    mensaje: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
):
    if templates:
        response = templates.TemplateResponse(
            request=request,
            name="login.html",
            context={
                "next": next or "",
                "mensaje": mensaje,
                "error": error,
            },
        )
        eliminar_cookie_sesion(response)
        return response
    response = HTMLResponse("<h1>Login</h1><p>Motor de plantillas no disponible.</p>")
    eliminar_cookie_sesion(response)
    return response


@app.post("/login", response_class=HTMLResponse, tags=["Vistas Web"], include_in_schema=False)
async def process_login(
    request: Request,
    email: str = Form(...),
    password: str = Form(...),
    remember: Optional[str] = Form(None),
    next: Optional[str] = Form(None),
):
    client_ip = get_client_ip(request)
    clean_email = email.strip().lower()
    identifier = f"{client_ip}:{clean_email}"

    # 1. Verificación de tasa de intentos fallidos (Anti-Brute Force)
    is_blocked, remaining = check_login_rate_limit(identifier)
    if is_blocked:
        minutos = max(1, (remaining + 59) // 60)
        msg_bloqueo = (
            f"Demasiados intentos fallidos. Tu acceso está temporalmente suspendido "
            f"por seguridad. Por favor, intenta de nuevo en {minutos} minuto(s)."
        )
        if templates:
            return templates.TemplateResponse(
                request=request,
                name="login.html",
                context={
                    "error": msg_bloqueo,
                    "email": email,
                    "next": next or "",
                    "remember": bool(remember),
                },
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        return HTMLResponse(f"<h3>{msg_bloqueo}</h3>", status_code=status.HTTP_429_TOO_MANY_REQUESTS)

    # 2. Validación de credenciales del usuario
    try:
        usuario = autenticar_correo_service(clean_email, password)
    except HTTPException:
        bloqueado, remaining_secs = record_failed_login(identifier)
        if bloqueado:
            minutos = max(1, (remaining_secs + 59) // 60)
            error_msg = f"Límite de intentos superado. Bloqueado temporalmente por {minutos} minuto(s)."
            status_code = status.HTTP_429_TOO_MANY_REQUESTS
        else:
            error_msg = "Correo electrónico o contraseña incorrectos."
            status_code = status.HTTP_401_UNAUTHORIZED

        if templates:
            return templates.TemplateResponse(
                request=request,
                name="login.html",
                context={
                    "error": error_msg,
                    "email": email,
                    "next": next or "",
                    "remember": bool(remember),
                },
                status_code=status_code,
            )
        return HTMLResponse(f"<h3>{error_msg}</h3>", status_code=status_code)
    except Exception as e:
        error_msg = f"Error durante la autenticación: {e}"
        if templates:
            return templates.TemplateResponse(
                request=request,
                name="login.html",
                context={
                    "error": error_msg,
                    "email": email,
                    "next": next or "",
                },
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
        return HTMLResponse(f"<h3>{error_msg}</h3>", status_code=status.HTTP_500_INTERNAL_SERVER_ERROR)

    # 3. Autenticación exitosa: resetear intentos y emitir token firmado
    reset_login_attempts(identifier)
    remember_bool = bool(remember and str(remember).lower() in ("on", "true", "1", "yes"))

    token = create_access_token(
        data={
            "sub": str(usuario["id"]),
            "email": usuario.get("email", ""),
            "nombre": usuario.get("nombre", ""),
        },
        remember=remember_bool,
    )

    dest_url = validar_url_redireccion(next, default="/dashboard")
    response = RedirectResponse(url=dest_url, status_code=303)
    fijar_cookie_sesion(response, token=token, remember=remember_bool)
    return response


@app.get("/logout", tags=["Vistas Web"], include_in_schema=False)
@app.post("/logout", tags=["Vistas Web"], include_in_schema=False)
async def logout_view(request: Request):
    """
    Cierra la sesión activa del usuario y revoca la cookie en el navegador.
    """
    response = RedirectResponse(url="/login?mensaje=Has cerrado sesión exitosamente.", status_code=303)
    eliminar_cookie_sesion(response)
    return response

# ------------------------------------------------------------------------------
# 6. Endpoint de Salud / Estado del Servidor
# ------------------------------------------------------------------------------
@app.get("/", tags=["Health"])
def root(request: Request):
    if "text/html" in request.headers.get("accept", ""):
        return RedirectResponse(url="/login", status_code=302)
    return {
        "mensaje": "Bienvenido a la API de Aléha",
        "version": "1.0.0",
        "docs": "/docs",
        "redoc": "/redoc",
        "panel": "/dashboard",
        "modulos": {
            "correos": "/correos",
            "juegos": "/juegos",
            "personajes": "/personajes",
            "destacados": "/destacados",
        },
    }

# ------------------------------------------------------------------------------
# 7. Registro de Routers Modulares
# ------------------------------------------------------------------------------
app.include_router(correo_router)
app.include_router(juego_router)
app.include_router(personaje_router)
app.include_router(destacado_router)
app.include_router(export_router)
app.include_router(favorito_router)

# ------------------------------------------------------------------------------
# 8. Mapeo y Resolución Dinámica de Routers
# ------------------------------------------------------------------------------
ROUTERS_MAP = {
    "correos": correo_router,
    "juegos": juego_router,
    "personajes": personaje_router,
    "destacados": destacado_router,
}


def get_module_router(path: str):
    """
    Determina y retorna el router de FastAPI correspondiente según el path o nombre de módulo.
    Ejemplos:
      - get_module_router('/correos/1') -> correo_router
      - get_module_router('juegos') -> juego_router
    """
    if not path:
        return None
    segmento = path.strip("/").split("/")[0].lower()
    return ROUTERS_MAP.get(segmento, None)


# Alias con nombre original para mantener compatibilidad
Get_module_router = get_module_router

# ------------------------------------------------------------------------------
# 9. Servidor de Ejecución Directa
# ------------------------------------------------------------------------------
if __name__ == "__main__":
    import uvicorn

    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", 8003))
    reload_mode = os.getenv("RELOAD", "False").lower() in ("true", "1", "yes")
    access_log = os.getenv("ACCESS_LOG", "False").lower() in ("true", "1", "yes")

    print(f"[ALEHA] Iniciando servidor en http://0.0.0.0:{port} (reload={reload_mode})")
    if reload_mode:
        uvicorn.run(
            "main:app",
            host=host,
            port=port,
            reload=True,
            reload_dirs=[
                str(BASE_DIR / "src"),
                str(BASE_DIR / "templates"),
                str(BASE_DIR / "static"),
            ],
            reload_excludes=["imagenes", ".venv", "build", "dist", ".git", "__pycache__"],
            access_log=access_log,
        )
    else:
        uvicorn.run(
            app,
            host=host,
            port=port,
            reload=False,
            access_log=access_log,
        )

