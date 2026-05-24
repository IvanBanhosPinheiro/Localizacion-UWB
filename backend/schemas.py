from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

# --- Usuario ---
class UsuarioBase(BaseModel):
    username: str
    nombre_completo: Optional[str] = None
    rol: str
    activo: Optional[bool] = True

class UsuarioCreate(UsuarioBase):
    password: str

class UsuarioResponse(UsuarioBase):
    id: int
    class Config:
        from_attributes = True

# --- Taller ---
class TallerBase(BaseModel):
    nombre: str
    svg_plano: Optional[str] = None

class TallerCreate(TallerBase):
    pass

class TallerResponse(TallerBase):
    id: int
    creado_en: Optional[datetime] = None
    class Config:
        from_attributes = True

# --- Zona ---
class ZonaBase(BaseModel):
    nombre: str
    tipo: str # entrada, lavado, espera, salida, elevador, otros
    color_hex: Optional[str] = "#333333"
    taller_id: int

class ZonaCreate(ZonaBase):
    pass

class ZonaResponse(ZonaBase):
    id: int
    class Config:
        from_attributes = True

# --- Anchor ---
class AnchorBase(BaseModel):
    nombre: Optional[str] = None
    mac: str
    x: Optional[int] = None
    y: Optional[int] = None
    z_coordenada: Optional[int] = 300
    canal_rf: Optional[str] = "5"
    zona_id: Optional[int] = None
    taller_id: Optional[int] = None
    activo: Optional[bool] = True

class AnchorCreate(AnchorBase):
    pass

class AnchorResponse(AnchorBase):
    id: int
    class Config:
        from_attributes = True

# --- Tag ---
class TagBase(BaseModel):
    codigo: str
    mac: str
    estado: str # libre, asignado, en_prueba, fuera_de_servicio
    bateria: Optional[int] = 100
    sleep_interval: Optional[int] = 900
    observaciones: Optional[str] = None

class TagCreate(TagBase):
    pass

class TagConfigUpdate(BaseModel):
    sleep_interval: int

class TagResponse(TagBase):
    id: int
    ultima_comunicacion: Optional[datetime] = None
    class Config:
        from_attributes = True

# --- Vehiculo ---
class VehiculoBase(BaseModel):
    matricula: Optional[str] = None
    bastidor: Optional[str] = None
    referencia: Optional[str] = None
    tag_id: Optional[int] = None
    estado: Optional[str] = "activo"

class VehiculoCreate(VehiculoBase):
    pass

class VehiculoResponse(VehiculoBase):
    id: int
    class Config:
        from_attributes = True

# --- Posicion ---
class PosicionBase(BaseModel):
    tag_id: int
    x: int
    y: int
    zona_id: Optional[int] = None

class PosicionCreate(PosicionBase):
    pass

class PosicionResponse(PosicionBase):
    id: int
    timestamp: Optional[datetime] = None
    class Config:
        from_attributes = True

# --- Alerta ---
class AlertaBase(BaseModel):
    tag_id: Optional[int] = None
    vehiculo_id: Optional[int] = None
    tipo: str
    descripcion: Optional[str] = None
    leido: Optional[bool] = False

class AlertaCreate(AlertaBase):
    pass

class AlertaResponse(AlertaBase):
    id: int
    timestamp: Optional[datetime] = None
    class Config:
        from_attributes = True

# --- Plano ---
class PlanoBase(BaseModel):
    nombre: str
    zona_id: int
    svg: str

class PlanoCreate(PlanoBase):
    pass

class PlanoResponse(PlanoBase):
    id: int
    creado: Optional[datetime] = None
    class Config:
        from_attributes = True

# --- Medicion (Reportes del Anchor) ---
class ReporteMedicion(BaseModel):
    anchor_mac: str = Field(..., description="Dirección MAC o código del Anchor")
    tag_mac: str = Field(..., description="Dirección MAC o código del Tag")
    distancia_m: float = Field(..., description="Distancia medida en metros")
