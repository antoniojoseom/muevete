# ==============================================================================
# ARCHIVO: database.py
# QUÉ HACE: Configura la conexión a PostgreSQL (engine), crea sesiones de
#           trabajo (SessionLocal), expone la base ORM (Base) y provee get_db()
#           abriendo y cerrando una sesión por cada petición HTTP.
# COMUNICACIÓN: Conecta con PostgreSQL en localhost:5432; da sesiones a main.py
#               y backup_sync.py para operar con las tablas de models.py.
# ==============================================================================

import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

SQLALCHEMY_DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:password123@localhost:5432/muevete_db",
)

engine = create_engine(SQLALCHEMY_DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()