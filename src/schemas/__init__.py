from .correo_schema import CorreoBase, CorreoInput, CorreoUpdate, CorreoResponse, ListaCorreos
from .juego_schema import JuegoBase, JuegoInput, JuegoUpdate, JuegoResponse, ListaJuegos
from .personaje_schema import PersonajeBase, PersonajeInput, PersonajeUpdate, PersonajeResponse, ListaPersonajes
from .destacado_schema import DestacadoBase, DestacadoInput, DestacadoUpdate, DestacadoResponse, ListaDestacados

__all__ = [
    "CorreoBase", "CorreoInput", "CorreoUpdate", "CorreoResponse", "ListaCorreos",
    "JuegoBase", "JuegoInput", "JuegoUpdate", "JuegoResponse", "ListaJuegos",
    "PersonajeBase", "PersonajeInput", "PersonajeUpdate", "PersonajeResponse", "ListaPersonajes",
    "DestacadoBase", "DestacadoInput", "DestacadoUpdate", "DestacadoResponse", "ListaDestacados",
]
