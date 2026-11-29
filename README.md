# MUÉVETE Pro

Aplicación web de gestión operativa y económica para centro deportivo / gimnasio (**socios, ingresos, gastos y estadísticas**), compuesta por un backend en **FastAPI**, un frontend en **React + Vite + Tailwind CSS** y una base de datos **PostgreSQL** desplegada en **Docker**.

## Arquitectura y stack tecnológico

- **Backend:** Python, FastAPI, SQLAlchemy, Pydantic, `python-dotenv`, autenticación basada en **JWT** (`python-jose` / `passlib` / `bcrypt`) y tareas en segundo plano para respaldos.
- **Frontend:** React, Vite, Tailwind CSS, gestión de sesión con `sessionStorage`, notificaciones *toast* y manejo centralizado de errores `401 Unauthorized` en la capa de API (`api.js`).
- **Base de datos:** PostgreSQL (`muevete_db`) ejecutándose en contenedor Docker (`muevete_postgres`) con persistencia mediante volumen.
- **Respaldos e informes:** exportación/respaldo SQL mediante `pg_dump` y generación de informe Excel (`.xlsx`) sincronizado con ruta de Google Drive (`backup_sync.py`).

## Lógica de negocio y estados de socios

- **Tres estados de socio:** `activo`, `no_abonado` y `baja`.
- **Ciclo mensual:** permite pasar automáticamente a los socios en estado `activo` a `no_abonado` al iniciar un nuevo ciclo mensual, conservando los socios en `baja`.
- **Alta y reactivación:** registrar un ingreso vinculado a un socio actualiza su estado a `activo` y limpia `fecha_baja`; pasar a `baja` registra la `fecha_baja` si no estaba informada y bloquea el borrado físico de socios con historial de ingresos.

## Seguridad y configuración de entorno

- Autenticación mediante **JWT** validado en el backend (`SECRET_KEY`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES` cargados desde `.env` mediante `python-dotenv`).
- Sesión en frontend almacenada en `sessionStorage` (se limpia al cerrar la pestaña/ventana) y redirige al login ante respuestas `401`.
- Variables sensibles gestionadas en `.env` (excluido de Git mediante `.gitignore`) con plantilla de referencia en `.env.example`.
- Recomendación de despliegue local: enlazar el puerto de PostgreSQL a `127.0.0.1:5432:5432` en `docker-compose.yml` para no exponer la base de datos en la red local.

## Puesta en marcha en local

### 1. Variables de entorno y base de datos (Docker)
```bash
copy .env.example .env
# Edita .env con tu contraseña de PostgreSQL y una SECRET_KEY aleatoria segura
docker compose up -d
docker ps
2. Backend (FastAPI)
Bash
python -m venv venv
# Windows (CMD): venv\Scripts\activate
# Windows (PowerShell): .\venv\Scripts\Activate.ps1
pip install -r requirements.txt
# Opcional: poblar datos iniciales de prueba
python seed.py
uvicorn main:app --reload --port 8000
3. Frontend (React + Vite)
Bash
cd muevete-frontend
npm install
npm run dev
4. Pruebas automatizadas
Bash
# Desde la carpeta muevete-pro con el entorno activo
pytest -v
Respaldo y recuperación ante desastres (DRP)
Copia de seguridad: respaldo lógico en .sql (pg_dump) y copia en .xlsx en la carpeta configurada de Google Drive.

Restauración desde .sql en UTF-8 (PowerShell):

PowerShell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

docker exec -i muevete_postgres psql -U postgres -d muevete_db -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
Get-Content -Path "RUTA_A_TU_BACKUP\backup_muevete_actual.sql" -Encoding UTF8 -Raw | docker exec -i -e PGCLIENTENCODING=UTF8 muevete_postgres psql -U postgres -d muevete_db -v ON_ERROR_STOP=1
Estructura y archivos principales
main.py (Backend · FastAPI): punto de entrada de la API REST. Carga variables de entorno (.env), define los endpoints (autenticación, socios, ciclo mensual, ingresos, gastos y backups), aplica validación JWT, configura CORS y lanza tareas de respaldo.

models.py (Backend · SQLAlchemy): define los modelos ORM (UsuarioModel, ClienteModel, IngresoModel, GastoModel) y relaciones en base de datos.

schemas.py (Backend · Pydantic): valida las entradas y serializa las respuestas de la API, incluyendo los estados de socio y actualizaciones parciales.

database.py (Backend · Conexión): configura el motor de SQLAlchemy a partir de DATABASE_URL y expone get_db().

backup_sync.py (Backend · Respaldos): genera los respaldos .sql y .xlsx y gestiona su sincronización hacia la ruta configurada de Google Drive.

seed.py (Backend · Datos iniciales): script para inicializar la base de datos con registros de prueba acordes al esquema de estados actual.

test_muevete_api.py (Backend · Tests): suite de pruebas con pytest y TestClient (usando base de datos aislada en memoria para no alterar PostgreSQL) que verifica autenticación, estados, ciclo mensual y CRUD.

docker-compose.yml (Infraestructura · Docker): declara el servicio de PostgreSQL (muevete_postgres), la base de datos (muevete_db), variables de entorno, mapeo de puertos y volumen persistente.

muevete-frontend/src/api.js (Frontend · Capa de red): centraliza las peticiones HTTP, adjunta el token JWT desde sessionStorage y gestiona respuestas 401 Unauthorized.

muevete-frontend/src/App.jsx (Frontend · React): interfaz principal con panel de estados de socios, gestión de movimientos económicos, estadísticas y notificaciones toast.

Estado actual
CRUD completo de socios, ingresos y gastos, flujo de estados (activo, no_abonado, baja), ciclo mensual, panel de estadísticas, respaldos .sql/.xlsx y suite de tests pytest operativa.

Validación de restauración completa desde .sql preservando codificación UTF-8 (tildes y ñ).
