# ==============================================================================
# ARCHIVO: main.py
# QUÉ HACE: Servidor FastAPI principal: configura CORS, autenticación JWT/bcrypt,
#           endpoints CRUD (socios, ingresos, gastos) y disparadores de backup.
# COMUNICACIÓN: Recibe peticiones HTTP desde React (muevete-frontend), valida con
#               schemas.py, opera con models.py/get_db() y lanza backup_sync.py.
# ==============================================================================

import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import List

from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

import models
import schemas
from backup_sync import programar_respaldo_tras_cambio
from database import engine, get_db
from dotenv import load_dotenv

load_dotenv()

# --- CONFIGURACIÓN DE SEGURIDAD (JWT & BCRYPT) ---
# Carga SECRET_KEY desde el entorno (.env); si no está definida, genera una clave
# aleatoria al arrancar el servidor (lo que invalidaría tokens previos al reiniciar).
SECRET_KEY = os.getenv("SECRET_KEY") or secrets.token_urlsafe(32)
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verificar_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def crear_token_acceso(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> models.UsuarioModel:
    credenciales_invalidas = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Sesión no válida o caducada. Inicie sesión de nuevo.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str | None = payload.get("sub")
        if not username:
            raise credenciales_invalidas
    except JWTError:
        raise credenciales_invalidas

    user = db.query(models.UsuarioModel).filter(models.UsuarioModel.username == username).first()
    if not user:
        raise credenciales_invalidas
    return user


# --- CREAR TABLAS E INSTANCIAR FASTAPI ---
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="MUÉVETE API Pro", version="3.0")

# Configuración de CORS para permitir peticiones desde el Frontend
allowed_origins_env = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
allow_origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def raiz():
    return {"mensaje": "¡Bienvenido al backend profesional de MUÉVETE Pro v3.0!"}


# --- RUTAS PÚBLICAS DE AUTENTICACIÓN ---

@app.post("/registro-usuario")
def registrar_usuario(usuario: schemas.UsuarioCreate, db: Session = Depends(get_db)):
    existe = db.query(models.UsuarioModel).filter(models.UsuarioModel.username == usuario.username).first()
    if existe:
        raise HTTPException(status_code=400, detail="El nombre de usuario ya está registrado.")

    nuevo_usuario = models.UsuarioModel(
        username=usuario.username,
        hashed_password=hash_password(usuario.password),
        rol=usuario.rol or "admin",
    )
    db.add(nuevo_usuario)
    db.commit()
    return {"mensaje": f"Usuario '{usuario.username}' creado con éxito."}


@app.post("/login")
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.UsuarioModel).filter(models.UsuarioModel.username == form_data.username).first()
    if not user or not verificar_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Credenciales incorrectas (usuario o contraseña inválidos).")

    access_token = crear_token_acceso(data={"sub": user.username})
    return {"access_token": access_token, "token_type": "bearer"}


# --- RUTAS DE CLIENTES / SOCIOS (CRUD COMPLETO) ---

@app.get("/clientes", response_model=List[schemas.ClienteResponse])
def listar_clientes(
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    return db.query(models.ClienteModel).all()


@app.post("/clientes", response_model=schemas.ClienteResponse)
def crear_cliente(
    cliente: schemas.ClienteCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    dni_existente = db.query(models.ClienteModel).filter(models.ClienteModel.dni == cliente.dni).first()
    if dni_existente:
        raise HTTPException(status_code=400, detail="Ya existe un socio registrado con este DNI.")

    nuevo_cliente = models.ClienteModel(
        nombre_apellidos=cliente.nombre_apellidos,
        dni=cliente.dni,
        telefono=cliente.telefono,
        telefono_secundario=cliente.telefono_secundario,
        correo=cliente.correo,
        direccion=cliente.direccion,
        fecha_inscripcion=cliente.fecha_inscripcion,
        fecha_baja=cliente.fecha_baja,
        observaciones=cliente.observaciones,
        estado=cliente.estado or "activo",
    )
    db.add(nuevo_cliente)
    db.commit()
    db.refresh(nuevo_cliente)
    background_tasks.add_task(programar_respaldo_tras_cambio)
    return nuevo_cliente


@app.post("/clientes/nuevo-ciclo-mensual")
def iniciar_ciclo_mensual(
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    actualizados = (
        db.query(models.ClienteModel)
        .filter(models.ClienteModel.estado == "activo")
        .update({"estado": "no_abonado"}, synchronize_session=False)
    )
    db.commit()
    background_tasks.add_task(programar_respaldo_tras_cambio)
    return {
        "mensaje": f"Ciclo mensual iniciado: {actualizados} socios pasaron a no abonado.",
        "actualizados": actualizados,
    }


@app.put("/clientes/{id_cliente}", response_model=schemas.ClienteResponse)
def editar_cliente(
    id_cliente: int,
    datos: schemas.ClienteUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    cliente = db.query(models.ClienteModel).filter(models.ClienteModel.id_cliente == id_cliente).first()
    if not cliente:
        raise HTTPException(status_code=404, detail="Cliente no encontrado.")

    if datos.dni and datos.dni != cliente.dni:
        dni_existente = db.query(models.ClienteModel).filter(models.ClienteModel.dni == datos.dni).first()
        if dni_existente:
            raise HTTPException(status_code=400, detail="Ya existe otro socio registrado con este DNI.")
        cliente.dni = datos.dni

    for campo, valor in datos.model_dump(exclude_unset=True).items():
        setattr(cliente, campo, valor)

    db.commit()
    db.refresh(cliente)
    background_tasks.add_task(programar_respaldo_tras_cambio)
    return cliente


@app.patch("/clientes/{id_cliente}/estado", response_model=schemas.ClienteResponse)
def cambiar_estado_cliente(
    id_cliente: int,
    payload: schemas.ActualizarEstadoCliente,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    cliente = (
        db.query(models.ClienteModel)
        .filter(models.ClienteModel.id_cliente == id_cliente)
        .first()
    )
    if not cliente:
        raise HTTPException(status_code=404, detail="Cliente no encontrado.")

    cliente.estado = payload.estado

    if payload.estado == "baja":
        if not cliente.fecha_baja:
            cliente.fecha_baja = datetime.now().strftime("%Y-%m-%d")
    else:
        cliente.fecha_baja = None

    db.commit()
    db.refresh(cliente)
    background_tasks.add_task(programar_respaldo_tras_cambio)
    return cliente


@app.delete("/clientes/{id_cliente}")
def eliminar_cliente(
    id_cliente: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    cliente = db.query(models.ClienteModel).filter(models.ClienteModel.id_cliente == id_cliente).first()
    if not cliente:
        raise HTTPException(status_code=404, detail="Socio no encontrado.")

    if cliente.ingresos and len(cliente.ingresos) > 0:
        raise HTTPException(
            status_code=400,
            detail=(
                f"El cliente '{cliente.nombre_apellidos}' tiene ingresos registrados y no se puede "
                "eliminar por motivos contables. Cambie su estado a 'baja'."
            ),
        )

    db.delete(cliente)
    db.commit()
    background_tasks.add_task(programar_respaldo_tras_cambio)
    return {"mensaje": f"Socio con ID {id_cliente} eliminado correctamente."}


# --- RUTAS DE INGRESOS ---

@app.get("/ingresos", response_model=List[schemas.IngresoResponse])
def listar_ingresos(
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    return db.query(models.IngresoModel).all()


@app.post("/ingresos", response_model=schemas.IngresoResponse)
def registrar_ingreso(
    ingreso: schemas.IngresoCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    if ingreso.id_cliente:
        cliente = db.query(models.ClienteModel).filter(models.ClienteModel.id_cliente == ingreso.id_cliente).first()
        if not cliente:
            raise HTTPException(status_code=404, detail="El cliente indicado no existe.")
        cliente.estado = "activo"
        cliente.fecha_baja = None

    nuevo_ingreso = models.IngresoModel(
        id_cliente=ingreso.id_cliente,
        fecha=ingreso.fecha,
        mes_correspondiente=ingreso.mes_correspondiente,
        concepto=ingreso.concepto,
        nombre_persona=ingreso.nombre_persona,
        metodo_pago=ingreso.metodo_pago,
        cantidad_total=ingreso.cantidad_total,
    )
    db.add(nuevo_ingreso)
    db.commit()
    db.refresh(nuevo_ingreso)
    background_tasks.add_task(programar_respaldo_tras_cambio)
    return nuevo_ingreso


@app.put("/ingresos/{id_ingreso}", response_model=schemas.IngresoResponse)
def editar_ingreso(
    id_ingreso: int,
    datos: schemas.IngresoUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    ingreso = db.query(models.IngresoModel).filter(models.IngresoModel.id_ingreso == id_ingreso).first()
    if not ingreso:
        raise HTTPException(status_code=404, detail="Ingreso no encontrado.")

    for campo, valor in datos.model_dump(exclude_unset=True).items():
        setattr(ingreso, campo, valor)

    db.commit()
    db.refresh(ingreso)
    background_tasks.add_task(programar_respaldo_tras_cambio)
    return ingreso


@app.delete("/ingresos/{id_ingreso}")
def eliminar_ingreso(
    id_ingreso: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    ingreso = db.query(models.IngresoModel).filter(models.IngresoModel.id_ingreso == id_ingreso).first()
    if not ingreso:
        raise HTTPException(status_code=404, detail="Ingreso no encontrado.")

    db.delete(ingreso)
    db.commit()
    background_tasks.add_task(programar_respaldo_tras_cambio)
    return {"mensaje": f"Ingreso con ID {id_ingreso} eliminado correctamente."}


# --- RUTAS DE GASTOS ---

@app.get("/gastos", response_model=List[schemas.GastoResponse])
def listar_gastos(
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    return db.query(models.GastoModel).all()


@app.post("/gastos", response_model=schemas.GastoResponse)
def registrar_gasto(
    gasto: schemas.GastoCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    nuevo_gasto = models.GastoModel(
        fecha=gasto.fecha,
        mes_correspondiente=gasto.mes_correspondiente,
        descripcion=gasto.descripcion,
        cantidad_total=gasto.cantidad_total,
        metodo_pago=gasto.metodo_pago,
    )
    db.add(nuevo_gasto)
    db.commit()
    db.refresh(nuevo_gasto)
    background_tasks.add_task(programar_respaldo_tras_cambio)
    return nuevo_gasto


@app.put("/gastos/{id_gasto}", response_model=schemas.GastoResponse)
def editar_gasto(
    id_gasto: int,
    datos: schemas.GastoUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    gasto = db.query(models.GastoModel).filter(models.GastoModel.id_gasto == id_gasto).first()
    if not gasto:
        raise HTTPException(status_code=404, detail="Gasto no encontrado.")

    for campo, valor in datos.model_dump(exclude_unset=True).items():
        setattr(gasto, campo, valor)

    db.commit()
    db.refresh(gasto)
    background_tasks.add_task(programar_respaldo_tras_cambio)
    return gasto


@app.delete("/gastos/{id_gasto}")
def eliminar_gasto(
    id_gasto: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    gasto = db.query(models.GastoModel).filter(models.GastoModel.id_gasto == id_gasto).first()
    if not gasto:
        raise HTTPException(status_code=404, detail="Gasto no encontrado.")

    db.delete(gasto)
    db.commit()
    background_tasks.add_task(programar_respaldo_tras_cambio)
    return {"mensaje": f"Gasto con ID {id_gasto} eliminado correctamente."}


# --- RUTAS DE RESPALDO Y SINCRONIZACIÓN ---

@app.post("/backup/forzar")
def forzar_backup(
    background_tasks: BackgroundTasks,
    current_user: models.UsuarioModel = Depends(get_current_user),
):
    background_tasks.add_task(programar_respaldo_tras_cambio, forzar=True)
    return {"mensaje": "Copia de seguridad forzada iniciada en segundo plano."}