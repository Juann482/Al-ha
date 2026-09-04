from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional

class CorreoBase(BaseModel):
    nombre: str = Field(..., max_length=22, description="Nombre del usuario")
    email: EmailStr = Field(..., max_length=100, description="Correo electrónico")

class CorreoInput(CorreoBase):
    """Modelo para la creación de correos"""
    contraseña: str = Field(..., max_length=255, description="Contraseña del correo")

class CorreoUpdate(BaseModel):
    """Modelo para la actualización de correos"""
    nombre: Optional[str] = Field(None, max_length=22, description="Nombre del usuario")
    email: Optional[EmailStr] = Field(None, max_length=100, description="Correo electrónico")
    contraseña: Optional[str] = Field(None, max_length=255, description="Contraseña del correo")

class CorreoResponse(CorreoBase):
    """Modelo de respuesta para correos"""
    id: int = Field(..., description="ID del correo")

    model_config = ConfigDict(from_attributes=True)

class ListaCorreos(BaseModel):
    """Modelo para la lista de correos"""
    correos: List[CorreoResponse] = Field(..., description="Lista de correos")