from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional

class DestacadoBase(BaseModel):
    categoria: str = Field(..., max_length=50, description="Categoría del elemento destacado")
    imagen: str = Field(..., max_length=255, description="Ruta o URL de la imagen")
    tipo: str = Field(..., max_length=50, description="Tipo de elemento destacado")
    personaje_id: int = Field(..., description="ID del personaje asociado")

class DestacadoInput(DestacadoBase):
    """Modelo para la creación de elementos destacados"""
    id: Optional[int] = Field(None, description="ID del destacado (opcional al crear)")

class DestacadoUpdate(BaseModel):
    """Modelo para la actualización de elementos destacados"""
    categoria: Optional[str] = Field(None, max_length=50, description="Categoría del elemento destacado")
    imagen: Optional[str] = Field(None, max_length=255, description="Ruta o URL de la imagen")
    tipo: Optional[str] = Field(None, max_length=50, description="Tipo de elemento destacado")
    personaje_id: Optional[int] = Field(None, description="ID del personaje asociado")

class DestacadoResponse(DestacadoBase):
    """Modelo de respuesta para elementos destacados"""
    id: int = Field(..., description="ID del destacado")

    model_config = ConfigDict(from_attributes=True)

class ListaDestacados(BaseModel):
    """Modelo para la lista de elementos destacados"""
    destacados: List[DestacadoResponse] = Field(..., description="Lista de destacados")
