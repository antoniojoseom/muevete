# MUÉVETE Pro

Aplicación web de gestión operativa y económica para centro deportivo / gimnasio (**socios, ingresos, gastos y estadísticas**), compuesta por un backend en **FastAPI**, un frontend en **React + Vite + Tailwind CSS** y una base de datos **PostgreSQL** desplegada en **Docker**.

## Arquitectura y stack tecnológico

- **Backend:** Python, FastAPI, SQLAlchemy, Pydantic, autenticación basada en **JWT** y gestión de sesiones.
- **Frontend:** React, Vite, Tailwind CSS, gestión de sesión con `sessionStorage` y manejo centralizado de errores `401 Unauthorized` en la capa de API (`api.js`).
- **Base de datos:** PostgreSQL (`muevete_db`) ejecutándose en contenedor Docker (`muevete_postgres`) con persistencia mediante volumen.
- **Respaldos e informes:** exportación/respaldo SQL mediante `pg_dump` y generación de informe Excel (`.xlsx`) sincronizado con ruta de Google Drive.

## Seguridad y gestión de sesiones

- Autenticación mediante **JWT** validado en el backend.
- Sesión en frontend almacenada en `sessionStorage` (se limpia al cerrar la pestaña/ventana) y redirige al login ante respuestas `401`.
- Configuración de sesión preparada para exigir reautenticación al expirar el token o reiniciar el backend.
- Recomendación de despliegue local: enlazar el puerto de PostgreSQL a `127.0.0.1:5432:5432` en `docker-compose.yml` para no exponer la base de datos en la red local.

## Puesta en marcha en local

### 1. Base de datos (Docker)
```bash
docker compose up -d
docker ps
2. Backend (FastAPI)
Bash
python -m venv venv
# Windows (CMD): venv\Scripts\activate
# Windows (PowerShell): .\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
3. Frontend (React + Vite)
Bash
cd muevete-frontend
npm install
npm run dev
Respaldo y recuperación ante desastres (DRP)
Copia de seguridad: respaldo lógico en .sql (pg_dump) y copia en .xlsx en la carpeta configurada de Google Drive.

Restauración desde .sql en UTF-8 (PowerShell):

PowerShell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

docker exec -i muevete_postgres psql -U postgres -d muevete_db -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
Get-Content -Path "RUTA_A_TU_BACKUP\backup_muevete_actual.sql" -Encoding UTF8 -Raw | docker exec -i -e PGCLIENTENCODING=UTF8 muevete_postgres psql -U postgres -d muevete_db -v ON_ERROR_STOP=1
Estado actual (Beta)
CRUD operativo de socios, ingresos y gastos, junto con panel de estadísticas.

Validación de restauración completa desde .sql preservando codificación UTF-8 (tildes y ñ).

Próximas iteraciones previstas: desglose estadístico de baja temporal vs. baja definitiva y automatización/regla mensual del día 1.


---

### 2. Explicación de cada archivo principal del proyecto

* **`main.py` (Backend · FastAPI):** punto de entrada de la API REST. Define los *endpoints* (login/autenticación, gestión de socios, ingresos, gastos, estadísticas y backups), aplica la validación JWT en rutas protegidas, configura CORS y arranca/conecta con la base de datos.
* **`models.py` (Backend · SQLAlchemy):** define los modelos ORM de la base de datos (tablas, columnas, tipos de datos, claves primarias/foráneas y relaciones) que mapean las entidades del dominio (`clientes`, `ingresos`, `gastos`, usuarios, etc.).
* **`schemas.py` (Backend · Pydantic):** define los esquemas de entrada y salida de datos para validar peticiones y serializar respuestas (qué campos se aceptan al crear/editar y qué devuelve la API).
* **`docker-compose.yml` (Infraestructura · Docker):** declara el servicio de PostgreSQL (`muevete_postgres`), la base de datos (`muevete_db`), variables de entorno, el mapeo de puertos (`5432:5432` o `127.0.0.1:5432:5432`) y el volumen persistente para los datos.
* **`muevete-frontend/src/api.js` (Frontend · Capa de red):** centraliza las llamadas HTTP al backend, adjunta el token JWT desde `sessionStorage` y intercepta respuestas `401 Unauthorized` para limpiar la sesión y forzar un nuevo login.
* **`muevete-frontend/src/App.jsx` (Frontend · React):** componente principal de la interfaz; coordina las vistas/pestañas (socios, movimientos económicos, estadísticas), el estado de la aplicación y la comunicación con `api.js`.
* **Archivos de respaldo (`backup_muevete_actual.sql` e `informe_muevete_actual.xlsx` en Drive):** el `.sql` contiene el volcado estructural y de datos de PostgreSQL para recuperación total; el `.xlsx` ofrece una vista tabular legible para revisión o control externo.

---
