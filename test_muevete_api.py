import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import models
from database import get_db
from main import app

# Base de datos aislada en memoria para tests (no toca PostgreSQL real)
TEST_DATABASE_URL = "sqlite://"

engine_test = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine_test)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(autouse=True)
def setup_database():
    models.Base.metadata.create_all(bind=engine_test)
    app.dependency_overrides[get_db] = override_get_db
    yield
    models.Base.metadata.drop_all(bind=engine_test)
    app.dependency_overrides.clear()


@pytest.fixture
def client_auth():
    client = TestClient(app)

    # Registrar usuario admin de prueba y hacer login
    res_reg = client.post(
        "/registro-usuario",
        json={"username": "admin_test", "password": "password123", "rol": "admin"},
    )
    assert res_reg.status_code == 200

    res_login = client.post(
        "/login",
        data={"username": "admin_test", "password": "password123"},
    )
    assert res_login.status_code == 200
    token = res_login.json()["access_token"]

    client.headers.update({"Authorization": f"Bearer {token}"})
    return client


def test_rutas_protegidas_exigen_token():
    client = TestClient(app)
    res = client.get("/clientes")
    assert res.status_code == 401


def test_flujo_estados_y_ciclo_mensual(client_auth):
    # 1. Crear dos socios (uno activo, otro no_abonado)
    c1 = client_auth.post(
        "/clientes",
        json={
            "nombre_apellidos": "Socio Uno",
            "dni": "11111111A",
            "telefono": "600111222",
            "estado": "activo",
        },
    )
    assert c1.status_code == 200
    socio1 = c1.json()

    c2 = client_auth.post(
        "/clientes",
        json={
            "nombre_apellidos": "Socio Dos",
            "dni": "22222222B",
            "telefono": "600333444",
            "estado": "no_abonado",
        },
    )
    assert c2.status_code == 200
    socio2 = c2.json()

    # 2. Dar de baja a Socio Dos -> debe pasar a 'baja' y asignar fecha_baja
    res_baja = client_auth.patch(
        f"/clientes/{socio2['id_cliente']}/estado",
        json={"estado": "baja"},
    )
    assert res_baja.status_code == 200
    assert res_baja.json()["estado"] == "baja"
    assert res_baja.json()["fecha_baja"] is not None

    # 3. Pulsar 'Nuevo Mes' -> solo Socio Uno ('activo') pasa a 'no_abonado'; Socio Dos sigue en 'baja'
    res_ciclo = client_auth.post("/clientes/nuevo-ciclo-mensual")
    assert res_ciclo.status_code == 200
    assert res_ciclo.json()["actualizados"] == 1

    lista = client_auth.get("/clientes").json()
    estados_por_id = {s["id_cliente"]: s["estado"] for s in lista}
    assert estados_por_id[socio1["id_cliente"]] == "no_abonado"
    assert estados_por_id[socio2["id_cliente"]] == "baja"

    # 4. Registrar un ingreso vinculado a Socio Uno -> debe volver a 'activo'
    res_ing = client_auth.post(
        "/ingresos",
        json={
            "id_cliente": socio1["id_cliente"],
            "fecha": "2026-12-01",
            "mes_correspondiente": "2026-12",
            "concepto": "Cuota Mensual",
            "nombre_persona": "Socio Uno",
            "metodo_pago": "tarjeta",
            "cantidad_total": 40.0,
        },
    )
    assert res_ing.status_code == 200

    socio1_actualizado = next(
        s for s in client_auth.get("/clientes").json() if s["id_cliente"] == socio1["id_cliente"]
    )
    assert socio1_actualizado["estado"] == "activo"
    assert socio1_actualizado["fecha_baja"] is None


def test_crear_y_listar_gasto(client_auth):
    res = client_auth.post(
        "/gastos",
        json={
            "fecha": "2026-12-02",
            "mes_correspondiente": "2026-12",
            "descripcion": "Factura luz",
            "cantidad_total": 120.5,
            "metodo_pago": "transferencia",
        },
    )
    assert res.status_code == 200
    assert res.json()["cantidad_total"] == 120.5

    gastos = client_auth.get("/gastos").json()
    assert len(gastos) == 1
    assert gastos[0]["descripcion"] == "Factura luz"