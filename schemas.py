# ==============================================================================
# ARCHIVO: schemas.py
# QUÉ HACE: Define los contratos de datos con Pydantic (Create, Update, Response)
#           para validar lo que entra desde React y controlar lo que devuelve la API.
# COMUNICACIÓN: Actúa como frontera de validación entre las peticiones/respuestas
#               HTTP de main.py y el frontend en React.
# ==============================================================================

from typing import Optional
from pydantic import BaseModel, ConfigDict


# --- CLIENTES ---
class ClienteCreate(BaseModel):
    nombre_apellidos: str
    dni: str
    telefono: Optional[str] = None
    telefono_secundario: Optional[str] = None
    correo: Optional[str] = None
    direccion: Optional[str] = None
    fecha_inscripcion: Optional[str] = None
    fecha_baja: Optional[str] = None
    observaciones: Optional[str] = None
    estado: Optional[str] = "activo"  # 'activo', 'baja_temporal', 'baja_definitiva'


class ClienteUpdate(BaseModel):
    nombre_apellidos: Optional[str] = None
    dni: Optional[str] = None
    telefono: Optional[str] = None
    telefono_secundario: Optional[str] = None
    correo: Optional[str] = None
    direccion: Optional[str] = None
    fecha_inscripcion: Optional[str] = None
    fecha_baja: Optional[str] = None
    observaciones: Optional[str] = None
    estado: Optional[str] = None


class ClienteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_cliente: int
    nombre_apellidos: str
    dni: str
    telefono: Optional[str] = None
    telefono_secundario: Optional[str] = None
    correo: Optional[str] = None
    direccion: Optional[str] = None
    fecha_inscripcion: Optional[str] = None
    fecha_baja: Optional[str] = None
    observaciones: Optional[str] = None
    estado: str


# --- INGRESOS ---
class IngresoCreate(BaseModel):
    id_cliente: Optional[int] = None  # Opcional por si es un ingreso externo/evento
    fecha: str  # "YYYY-MM-DD"
    mes_correspondiente: str  # "YYYY-MM"
    concepto: str  # Ej: "Cuota mensual" o "Inscripción Torneo"
    nombre_persona: str
    metodo_pago: str  # bizum, tarjeta, transferencia, efectivo, bono
    cantidad_total: float


class IngresoUpdate(BaseModel):
    id_cliente: Optional[int] = None
    fecha: Optional[str] = None
    mes_correspondiente: Optional[str] = None
    concepto: Optional[str] = None
    nombre_persona: Optional[str] = None
    metodo_pago: Optional[str] = None
    cantidad_total: Optional[float] = None


class IngresoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_ingreso: int
    id_cliente: Optional[int] = None
    fecha: str
    mes_correspondiente: str
    concepto: str
    nombre_persona: str
    metodo_pago: str
    cantidad_total: float


# --- GASTOS ---
class GastoCreate(BaseModel):
    fecha: str  # "YYYY-MM-DD"
    mes_correspondiente: str  # "YYYY-MM"
    descripcion: str
    cantidad_total: float
    metodo_pago: str  # bizum, tarjeta, transferencia, efectivo


class GastoUpdate(BaseModel):
    fecha: Optional[str] = None
    mes_correspondiente: Optional[str] = None
    descripcion: Optional[str] = None
    cantidad_total: Optional[float] = None
    metodo_pago: Optional[str] = None


class GastoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_gasto: int
    fecha: str
    mes_correspondiente: str
    descripcion: str
    cantidad_total: float
    metodo_pago: str


# --- USUARIOS / ADMINISTRACIÓN ---
class UsuarioCreate(BaseModel):
    username: str
    password: str
    rol: Optional[str] = "admin"


class UsuarioResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_usuario: int
    username: str
    rol: str