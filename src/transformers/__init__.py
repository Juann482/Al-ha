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
]
