from .correo_router import router as correo_router
from .juego_router import router as juego_router
from .personaje_router import router as personaje_router
from .destacado_router import router as destacado_router
from .export_router import router as export_router
from .favorito_router import router as favorito_router

__all__ = [
    "correo_router",
    "juego_router",
    "personaje_router",
    "destacado_router",
    "export_router",
    "favorito_router",
]

