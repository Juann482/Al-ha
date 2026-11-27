from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
from datetime import datetime

class JuegoBase(BaseModel):
    nombre: str = Field(..., max_length=50, description="Nombre del juego")
    puesto: str = Field(..., max_length=50, description="Puesto del juego")
    calificacion: float = Field(..., description="Calificación del juego")
    enlaceAlbum: str = Field(..., max_length=200, description="Enlace del álbum")
    enlaceDrive: str = Field(..., max_length=200, description="Enlace del drive")
    imagen: str = Field(..., max_length=200, description="Imagen del juego")
    correo_id: int = Field(..., description="ID del correo asociado")
    vJugados: int = Field(..., description="Número de veces jugado")
    puntos: float = Field(default=0.0, description="Puntos del juego")
    estado: Optional[str] = Field(default="en proceso", max_length=50, description="Estado del juego (en proceso, finalizado, olvidado)")
    calidad: Optional[int] = Field(default=80, ge=0, le=100, description="Calidad gráfica compartida con los personajes (0-100)")

class JuegoInput(JuegoBase):
    """Modelo para la creación de juegos"""
    id: Optional[int] = Field(None, description="ID del juego (opcional al crear)")

class JuegoUpdate(BaseModel):
    """Modelo para la actualización de juegos"""
    nombre: Optional[str] = Field(None, max_length=50, description="Nombre del juego")
    puesto: Optional[str] = Field(None, max_length=50, description="Puesto del juego")
    calificacion: Optional[float] = Field(None, description="Calificación del juego")
    enlaceAlbum: Optional[str] = Field(None, max_length=200, description="Enlace del álbum")
    enlaceDrive: Optional[str] = Field(None, max_length=200, description="Enlace del drive")
    imagen: Optional[str] = Field(None, max_length=200, description="Imagen del juego")
    correo_id: Optional[int] = Field(None, description="ID del correo asociado")
    vJugados: Optional[int] = Field(None, description="Número de veces jugado")
    puntos: Optional[float] = Field(None, description="Puntos del juego")
    estado: Optional[str] = Field(None, max_length=50, description="Estado del juego (en proceso, finalizado, olvidado)")
    calidad: Optional[int] = Field(None, ge=0, le=100, description="Calidad gráfica del juego (0-100)")

class JuegoResponse(JuegoBase):
    """Modelo de respuesta para juegos"""
    id: int = Field(..., description="ID del juego")
    fechaRegistro: Optional[datetime] = Field(None, description="Fecha de registro del juego")

    model_config = ConfigDict(from_attributes=True)

class ListaJuegos(BaseModel):
    """Modelo para la lista de juegos"""
    juegos: List[JuegoResponse] = Field(..., description="Lista de juegos")
