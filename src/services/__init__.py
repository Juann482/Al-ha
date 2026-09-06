from .correo import (
    crear_correo_service,
    obtener_correo_por_id_service,
    obtener_todos_los_correos_service,
    actualizar_correo_service,
    eliminar_correo_service,
    autenticar_correo_service,
)
from .juegos import (
    crear_juego_service,
    crear_juego_con_archivo_service,
    obtener_juego_por_id_service,
    obtener_todos_los_juegos_service,
    obtener_juegos_por_correo_service,
    actualizar_juego_service,
    actualizar_juego_con_archivo_service,
    eliminar_juego_service,
    recalcular_puntos_juego_service,
)
from .personaje import (
    crear_personaje_service,
    obtener_personaje_por_id_service,
    obtener_personaje_por_puesto_service,
    obtener_todos_los_personajes_service,
    obtener_personajes_por_juego_service,
    actualizar_personaje_service,
    eliminar_personaje_service,
    reorganizar_puestos_personajes_service,
    obtener_metricas_puestos_personajes_service,
)
from .destacado import (
    crear_destacado_service,
    crear_destacado_con_archivo_service,
    obtener_destacado_por_id_service,
    obtener_todos_los_destacados_service,
    obtener_destacados_por_personaje_service,
    actualizar_destacado_service,
    actualizar_destacado_con_archivo_service,
    eliminar_destacado_service,
)

__all__ = [
    # Correo
    "crear_correo_service",
    "obtener_correo_por_id_service",
    "obtener_todos_los_correos_service",
    "actualizar_correo_service",
    "eliminar_correo_service",
    "autenticar_correo_service",
    # Juegos
    "crear_juego_service",
    "crear_juego_con_archivo_service",
    "obtener_juego_por_id_service",
    "obtener_todos_los_juegos_service",
    "obtener_juegos_por_correo_service",
    "actualizar_juego_service",
    "actualizar_juego_con_archivo_service",
    "eliminar_juego_service",
    "recalcular_puntos_juego_service",
    # Personaje
    "crear_personaje_service",
    "obtener_personaje_por_id_service",
    "obtener_personaje_por_puesto_service",
    "obtener_todos_los_personajes_service",
    "obtener_personajes_por_juego_service",
    "actualizar_personaje_service",
    "eliminar_personaje_service",
    "reorganizar_puestos_personajes_service",
    "obtener_metricas_puestos_personajes_service",
    # Destacado
    "crear_destacado_service",
    "crear_destacado_con_archivo_service",
    "obtener_destacado_por_id_service",
    "obtener_todos_los_destacados_service",
    "obtener_destacados_por_personaje_service",
    "actualizar_destacado_service",
    "actualizar_destacado_con_archivo_service",
    "eliminar_destacado_service",
]
