# ==============================================================================
# ARCHIVO: models.py
# QUÉ HACE: Define las tablas y columnas de la base de datos en Python (ORM)
#           heredando de Base (usuarios, socios/clientes, ingresos y gastos).
# COMUNICACIÓN: Usa Base de database.py; es consultado y modificado por
#               main.py y leído por backup_sync.py para generar el Excel.
# ==============================================================================

from sqlalchemy import Column, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from database import Base


class ClienteModel(Base):
    __tablename__ = "clientes"

    id_cliente = Column(Integer, primary_key=True, index=True, autoincrement=True)
    nombre_apellidos = Column(String, nullable=False)
    dni = Column(String, unique=True, index=True, nullable=False)
    telefono = Column(String)
    telefono_secundario = Column(String)
    correo = Column(String)
    direccion = Column(String)
    fecha_inscripcion = Column(String)  # Formato: "YYYY-MM-DD"
    fecha_baja = Column(String, nullable=True)  # Formato: "YYYY-MM-DD"
    observaciones = Column(Text, nullable=True)
    estado = Column(String, default="activo")  # activo, baja_temporal, baja_definitiva

    ingresos = relationship("IngresoModel", back_populates="cliente")


class IngresoModel(Base):
    __tablename__ = "ingresos"

    id_ingreso = Column(Integer, primary_key=True, index=True, autoincrement=True)
    # Puede ser null por si el ingreso viene de un evento externo sin un socio fijo
    id_cliente = Column(Integer, ForeignKey("clientes.id_cliente"), nullable=True)

    fecha = Column(String, nullable=False)  # Formato: "YYYY-MM-DD"
    mes_correspondiente = Column(String, nullable=False)  # Formato: "YYYY-MM"
    concepto = Column(String, nullable=False)  # Ej: "Cuota mensual" o "Entrada Torneo Pádel"

    # Guardado directamente para mostrarlo fácil si es ingreso puntual o de socio
    nombre_persona = Column(String, nullable=False)

    metodo_pago = Column(String, nullable=False)  # bizum, tarjeta, transferencia, efectivo, bono
    cantidad_total = Column(Float, nullable=False)

    cliente = relationship("ClienteModel", back_populates="ingresos")


class GastoModel(Base):
    __tablename__ = "gastos"

    id_gasto = Column(Integer, primary_key=True, index=True, autoincrement=True)
    fecha = Column(String, nullable=False)  # Formato: "YYYY-MM-DD"
    mes_correspondiente = Column(String, nullable=False)  # Formato: "YYYY-MM"
    descripcion = Column(String, nullable=False)
    cantidad_total = Column(Float, nullable=False)
    metodo_pago = Column(String, nullable=False)  # bizum, tarjeta, transferencia, efectivo


class UsuarioModel(Base):
    __tablename__ = "usuarios"

    id_usuario = Column(Integer, primary_key=True, index=True, autoincrement=True)
    username = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    rol = Column(String, default="admin")