import random
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from database import SessionLocal, engine
import models
from passlib.context import CryptContext  # <-- Añadido para hacer el hash directamente

# Definir contexto de encriptación local para evitar depender de auth.py
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def get_password_hash(password: str):
    return pwd_context.hash(password)

def run_seed():
    # Creamos las tablas en la base de datos si no existen
    models.Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    print("🌱 Iniciando la siembra de datos de prueba (Seed Pro)...")

    # 1. Crear usuario administrador por defecto si no existe
    admin_user = db.query(models.UsuarioModel).filter(models.UsuarioModel.username == "admin").first()
    if not admin_user:
        hashed_password = get_password_hash("admin123")
        admin_user = models.UsuarioModel(username="admin", hashed_password=hashed_password)
        db.add(admin_user)
        db.commit()
        print("👤 Usuario admin creado (Usuario: admin / Contraseña: admin123)")

    
    # Limpiar datos financieros y socios previos de prueba (opcional, comentado por seguridad, descomenta si quieres limpiar)
    db.query(models.IngresoModel).delete()
    db.query(models.GastoModel).delete()
    db.query(models.ClienteModel).delete()
    db.commit()

    # 2. Generar Socios (Clientes) distribuidos en los últimos 2 años
    nombres = [
        "Alejandro Pérez", "Lucía Gómez", "Carlos Ruiz", "María Carmen López",
        "David Sánchez", "Ana Belén Torres", "Javier Fernández", "Elena Romero",
        "Sergio Moreno", "Laura Jiménez", "Pablo Alonso", "Sofía Navarro",
        "Daniel Gil", "Carmen Molina", "Adrián Ortíz", "Paula Delgado",
        "Álvaro Castro", "Claudia Rubio", "Mario Medina", "Irene Cortés"
    ]

    estados_posibles = ["activo", "activo", "activo", "baja_temporal", "baja_definitiva"]
    
    clientes_creados = []
    fecha_inicio_base = datetime.now() - timedelta(days=730) # Hace 2 años

    for i, nombre in enumerate(nombres):
        dias_offset = random.randint(0, 650)
        fecha_alta = (fecha_inicio_base + timedelta(days=dias_offset)).strftime("%Y-%m-%d")
        
        estado = random.choice(estados_posibles)
        fecha_baja = None
        if estado != "activo":
            dias_baja_offset = dias_offset + random.randint(30, 150)
            if dias_baja_offset < 730:
                fecha_baja = (fecha_inicio_base + timedelta(days=dias_baja_offset)).strftime("%Y-%m-%d")
            else:
                estado = "activo" # Si la baja se pasa de hoy, lo dejamos activo

        cliente = models.ClienteModel(
            nombre_apellidos=nombre,
            dni=f"{random.randint(10000000, 99999999)}X",
            telefono=f"6{random.randint(10000000, 99999999)}",
            telefono_secundario=f"9{random.randint(10000000, 99999999)}" if random.random() > 0.5 else None,
            correo=f"{nombre.lower().replace(' ', '')}@email.com",
            direccion=f"Calle Falsa {random.randint(1, 100)}, Sevilla",
            fecha_inscripcion=fecha_alta,
            fecha_baja=fecha_baja,
            observaciones="Socio registrado mediante seed automático.",
            estado=estado
        )
        db.add(cliente)
        db.commit()
        db.refresh(cliente)
        clientes_creados.append(cliente)

    print(f"✅ Se han creado {len(clientes_creados)} socios.")

    # 3. Generar Ingresos y Gastos diarios durante los últimos 2 años (730 días)
    conceptos_ingreso = ["Cuota Mensual", "Inscripción Torneo", "Clase Particular", "Bono 10 Sesiones", "Venta Merchandising"]
    metodos_pago = ["tarjeta", "efectivo", "transferencia", "bizum"]
    conceptos_gasto = ["Alquiler local", "Factura de luz", "Compra material deportivo", "Limpieza extraordinaria", "Mantenimiento máquinas", "Gestoría"]

    print("📊 Generando transacciones financieras (Ingresos y Gastos)...")
    
    current_date = fecha_inicio_base
    hoy = datetime.now()

    while current_date <= hoy:
        fecha_str = current_date.strftime("%Y-%m-%d")
        mes_str = current_date.strftime("%Y-%m")

        # Generar de 1 a 3 ingresos aleatorios por día
        num_ingresos = random.choices([0, 1, 2, 3], weights=[20, 40, 30, 10])[0]
        for _ in range(num_ingresos):
            cli = random.choice(clientes_creados)
            ingreso = models.IngresoModel(
                id_cliente=cli.id_cliente,
                fecha=fecha_str,
                mes_correspondiente=mes_str,
                concepto=random.choice(conceptos_ingreso),
                nombre_persona=cli.nombre_apellidos,
                metodo_pago=random.choice(metodos_pago),
                cantidad_total=round(random.uniform(20.0, 150.0), 2)
            )
            db.add(ingreso)

        # Generar gastos esporádicos (no todos los días hay gastos)
        if random.random() < 0.25:  # 25% de probabilidad de que haya gasto un día dado
            gasto = models.GastoModel(
                fecha=fecha_str,
                mes_correspondiente=mes_str,
                descripcion=random.choice(conceptos_gasto),
                cantidad_total=round(random.uniform(50.0, 1200.0), 2),
                metodo_pago=random.choice(["transferencia", "tarjeta"])
            )
            db.add(gasto)

        current_date += timedelta(days=1)

    db.commit()
    print("🎉 ¡Seed completado con éxito! Ya puedes abrir tu panel de Estadísticas y ver todas las gráficas repletas de datos.")
    db.close()

if __name__ == "__main__":
    run_seed()