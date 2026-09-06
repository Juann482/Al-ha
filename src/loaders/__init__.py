from .correo_loader import (
    CREATE_correo_db,
    GET_correo_db,
    GET_correo_by_id_db,
    GET_correo_by_email_db,
    GETALL_correos_db,
    GET_all_correos_db,
    UPDATE_correo_db,
    DELETE_correo_db,
)
from .juego_loader import (
    CREATE_juego_db,
    GET_juego_db,
    GETALL_juegos_db,
    GETALL_juegos_con_personajes_db,
    GET_juegos_by_correo_id_db,
    UPDATE_juego_db,
    DELETE_juego_db,
)
from .destacado_loader import (
    CREATE_destacado_db,
    GET_destacado_db,
    GETALL_destacados_db,
    GET_destacados_by_personaje_id_db,
    UPDATE_destacado_db,
    DELETE_destacado_db,
)
from .personaje_loader import (
    CREATE_personaje_db,
    GET_personaje_db,
    GET_personaje_by_puesto_db,
    GETALL_personajes_db,
    GET_personajes_by_juego_id_db,
    UPDATE_personaje_db,
    DELETE_personaje_db,
    REORGANIZAR_PUESTOS_DB,
)

__all__ = [
    # Correo
    "CREATE_correo_db",
    "GET_correo_db",
    "GET_correo_by_id_db",
    "GET_correo_by_email_db",
    "GETALL_correos_db",
    "GET_all_correos_db",
    "UPDATE_correo_db",
    "DELETE_correo_db",
    # Juego
    "CREATE_juego_db",
    "GET_juego_db",
    "GETALL_juegos_db",
    "GETALL_juegos_con_personajes_db",
    "GET_juegos_by_correo_id_db",
    "UPDATE_juego_db",
    "DELETE_juego_db",
    # Destacado
    "CREATE_destacado_db",
    "GET_destacado_db",
    "GETALL_destacados_db",
    "GET_destacados_by_personaje_id_db",
    "UPDATE_destacado_db",
    "DELETE_destacado_db",
    # Personaje
    "CREATE_personaje_db",
    "GET_personaje_db",
    "GET_personaje_by_puesto_db",
    "GETALL_personajes_db",
    "GET_personajes_by_juego_id_db",
    "UPDATE_personaje_db",
    "DELETE_personaje_db",
    "REORGANIZAR_PUESTOS_DB",
]
