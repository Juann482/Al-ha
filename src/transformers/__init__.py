from .correo_transformer import (
    transform_correo,
    transform_correos,
    transform_correo_input,
)
from .destacados_transformer import (
    generar_nombre_imagen_destacado,
    transform_destacado,
    transform_destacados,
    transform_destacado_input,
)
from .personaje_transformer import (
    calcular_total_personaje,
    asignar_puestos_personajes,
    generar_nombre_imagen_personaje,
    transform_personaje,
    transform_personajes,
    transform_personaje_input,
    IMAGEN_DEFAULT_PERSONAJE,
    PESO_VALOR1,
    PESO_VALOR2,
    PESO_VALOR3,
)
from .juegos_transformer import (
    calcular_puntos_juego,
    generar_nombre_imagen_juego,
    transform_juego,
    transform_juegos,
    transform_juego_input,
)

__all__ = [
    # Correo
    "transform_correo",
    "transform_correos",
    "transform_correo_input",
    # Destacados
    "generar_nombre_imagen_destacado",
    "transform_destacado",
    "transform_destacados",
    "transform_destacado_input",
    # Personaje
    "calcular_total_personaje",
    "asignar_puestos_personajes",
    "generar_nombre_imagen_personaje",
    "transform_personaje",
    "transform_personajes",
    "transform_personaje_input",
    "IMAGEN_DEFAULT_PERSONAJE",
    "PESO_VALOR1",
    "PESO_VALOR2",
    "PESO_VALOR3",
    # Juegos
    "calcular_puntos_juego",
    "generar_nombre_imagen_juego",
    "transform_juego",
    "transform_juegos",
    "transform_juego_input",
]
