from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional

class PersonajeBase(BaseModel):
    cabello: str = Field(..., max_length=50, description="Tipo/color de cabello")
    caracteristica: str = Field(..., max_length=255, description="Características del personaje")
    cuerpo: str = Field(..., max_length=50, description="Tipo de cuerpo")
    imagen: str = Field(default="default.png", max_length=255, description="Nombre o ruta de la imagen del personaje")
    nombre: str = Field(..., max_length=100, description="Nombre del personaje")
    piel: str = Field(..., max_length=50, description="Tono/color de piel")
    puesto: int = Field(..., description="Puesto único del personaje")
    sex: str = Field(..., max_length=20, description="Sexo/género del personaje")
    tamCulo: str = Field(..., max_length=50, description="Tamaño de culo")
    tamTetas: str = Field(..., max_length=50, description="Tamaño de tetas")
    tamano: str = Field(..., max_length=50, description="Tamaño general")
    total: float = Field(..., description="Total / puntaje acumulado")
    valor1: int = Field(..., description="Valor 1")
    valor2: int = Field(..., description="Valor 2")
    valor3: int = Field(..., description="Valor 3")
    juego_id: int = Field(..., description="ID del juego al que pertenece")

class PersonajeInput(PersonajeBase):
    """Modelo para la creación de personajes"""
    id: Optional[int] = Field(None, description="ID del personaje (opcional al crear)")
    puesto: Optional[int] = Field(None, description="Puesto del personaje (se autoasigna si no se pasa)")
    total: Optional[float] = Field(None, description="Total ponderado (se calcula automáticamente si no se pasa)")

class PersonajeUpdate(BaseModel):
    """Modelo para la actualización de personajes"""
    cabello: Optional[str] = Field(None, max_length=50, description="Tipo/color de cabello")
    caracteristica: Optional[str] = Field(None, max_length=255, description="Características del personaje")
    cuerpo: Optional[str] = Field(None, max_length=50, description="Tipo de cuerpo")
    imagen: Optional[str] = Field(None, max_length=255, description="Ruta o URL de la imagen")
    nombre: Optional[str] = Field(None, max_length=100, description="Nombre del personaje")
    piel: Optional[str] = Field(None, max_length=50, description="Tono/color de piel")
    puesto: Optional[int] = Field(None, description="Puesto único del personaje")
    sex: Optional[str] = Field(None, max_length=20, description="Sexo/género del personaje")
    tamCulo: Optional[str] = Field(None, max_length=50, description="Tamaño de culo")
    tamTetas: Optional[str] = Field(None, max_length=50, description="Tamaño de tetas")
    tamano: Optional[str] = Field(None, max_length=50, description="Tamaño general")
    total: Optional[float] = Field(None, description="Total / puntaje acumulado")
    valor1: Optional[int] = Field(None, description="Valor 1")
    valor2: Optional[int] = Field(None, description="Valor 2")
    valor3: Optional[int] = Field(None, description="Valor 3")
    juego_id: Optional[int] = Field(None, description="ID del juego al que pertenece")

class PersonajeResponse(PersonajeBase):
    """Modelo de respuesta para personajes"""
    id: int = Field(..., description="ID del personaje")

    model_config = ConfigDict(from_attributes=True)

class ListaPersonajes(BaseModel):
    """Modelo para la lista de personajes"""
    personajes: List[PersonajeResponse] = Field(..., description="Lista de personajes")