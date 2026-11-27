# ==============================================================================
# ARCHIVO: backup_sync.py
# QUÉ HACE: Genera el volcado SQL (pg_dump) y un Excel consolidado de 3 hojas
#           (Socios, Ingresos, Gastos) con totales en la carpeta de Google Drive.
# COMUNICACIÓN: Se ejecuta en segundo plano desde main.py tras cambios o backup
#               manual; lee BD vía SessionLocal + models.py y exporta vía Docker.
# ==============================================================================

import os
from datetime import datetime
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment

from database import SessionLocal
import models

BACKUP_DIR = os.getenv("BACKUP_DIR", r"G:\Mi unidad\Backups_Muevete_Test")
CONTAINER_NAME = os.getenv("POSTGRES_CONTAINER", "muevete_postgres")
DB_USER = os.getenv("POSTGRES_USER", "postgres")
DB_NAME = os.getenv("POSTGRES_DB", "muevete_db")


def _generar_sql(ruta_final: str) -> bool:
    ruta_tmp = f"{ruta_final}.tmp"
    comando = f'docker exec {CONTAINER_NAME} pg_dump -U {DB_USER} {DB_NAME} > "{ruta_tmp}"'
    exit_code = os.system(comando)

    if exit_code != 0 or not os.path.exists(ruta_tmp) or os.path.getsize(ruta_tmp) == 0:
        if os.path.exists(ruta_tmp):
            os.remove(ruta_tmp)
        print("❌ Error al generar el volcado .sql desde Docker.")
        return False

    if os.path.exists(ruta_final):
        os.remove(ruta_final)
    os.replace(ruta_tmp, ruta_final)
    return True


def _estilizar_cabecera(ws, num_columnas: int, color_hex: str = "1E293B"):
    fill = PatternFill(start_color=color_hex, end_color=color_hex, fill_type="solid")
    font = Font(color="FFFFFF", bold=True)
    for col in range(1, num_columnas + 1):
        celda = ws.cell(row=1, column=col)
        celda.fill = fill
        celda.font = font
        celda.alignment = Alignment(horizontal="left", vertical="center")
    ws.freeze_panes = "A2"


def _ajustar_anchos(ws):
    for col in ws.columns:
        max_len = 0
        col_letter = col[0].column_letter
        for cell in col:
            val = "" if cell.value is None else str(cell.value)
            if len(val) > max_len:
                max_len = len(val)
        ws.column_dimensions[col_letter].width = min(max(max_len + 4, 14), 45)


def _generar_excel_consolidado(ruta_final: str) -> bool:
    ruta_tmp = f"{ruta_final}.tmp"
    db = SessionLocal()
    try:
        socios = db.query(models.ClienteModel).all()
        ingresos = db.query(models.IngresoModel).all()
        gastos = db.query(models.GastoModel).all()

        wb = Workbook()

        # --- PESTAÑA 1: SOCIOS ---
        ws_socios = wb.active
        ws_socios.title = "Socios"
        cols_socios = [
            "ID", "Nombre y Apellidos", "DNI", "Teléfono", "2º Teléfono",
            "Correo", "Dirección", "Fecha Inscripción", "Fecha Baja",
            "Estado", "Observaciones"
        ]
        ws_socios.append(cols_socios)
        _estilizar_cabecera(ws_socios, len(cols_socios), "1E3A8A")

        for s in socios:
            ws_socios.append([
                s.id_cliente,
                s.nombre_apellidos,
                s.dni,
                s.telefono or "",
                s.telefono_secundario or "",
                s.correo or "",
                s.direccion or "",
                str(s.fecha_inscripcion) if s.fecha_inscripcion else "",
                str(s.fecha_baja) if s.fecha_baja else "",
                s.estado or "",
                s.observaciones or "",
            ])

        total_socios = len(socios)
        activos = sum(1 for s in socios if s.estado == "activo")
        baja_temp = sum(1 for s in socios if s.estado == "baja_temporal")
        baja_def = sum(1 for s in socios if s.estado == "baja_definitiva")

        ws_socios.append([])
        resumen_socios = [
            ("RESUMEN DE SOCIOS", ""),
            ("Total Socios", total_socios),
            ("Socios Activos", activos),
            ("Baja Temporal", baja_temp),
            ("Baja Definitiva", baja_def),
        ]
        negrita = Font(bold=True)
        for etiqueta, valor in resumen_socios:
            ws_socios.append([etiqueta, valor])
            ultima_fila = ws_socios.max_row
            ws_socios.cell(row=ultima_fila, column=1).font = negrita
            ws_socios.cell(row=ultima_fila, column=2).font = negrita

        _ajustar_anchos(ws_socios)

        # --- PESTAÑA 2: INGRESOS ---
        ws_ing = wb.create_sheet(title="Ingresos")
        cols_ing = [
            "ID Ingreso", "Fecha", "Mes Correspondiente",
            "Persona / Socio", "Concepto", "Método de Pago", "Cantidad (€)"
        ]
        ws_ing.append(cols_ing)
        _estilizar_cabecera(ws_ing, len(cols_ing), "065F46")

        suma_ingresos = 0.0
        for i in ingresos:
            monto = float(i.cantidad_total or 0.0)
            suma_ingresos += monto
            ws_ing.append([
                i.id_ingreso,
                str(i.fecha) if i.fecha else "",
                i.mes_correspondiente or "",
                i.nombre_persona or "",
                i.concepto or "",
                i.metodo_pago or "",
                round(monto, 2),
            ])

        ws_ing.append([])
        fila_tot_ing = ws_ing.max_row + 1
        ws_ing.cell(row=fila_tot_ing, column=6, value="SUMATORIO TOTAL (€):").font = negrita
        celda_tot_ing = ws_ing.cell(row=fila_tot_ing, column=7, value=round(suma_ingresos, 2))
        celda_tot_ing.font = negrita
        celda_tot_ing.number_format = "#,##0.00"

        _ajustar_anchos(ws_ing)

        # --- PESTAÑA 3: GASTOS ---
        ws_gas = wb.create_sheet(title="Gastos")
        cols_gas = [
            "ID Gasto", "Fecha", "Mes Correspondiente",
            "Descripción", "Método de Pago", "Cantidad (€)"
        ]
        ws_gas.append(cols_gas)
        _estilizar_cabecera(ws_gas, len(cols_gas), "881337")

        suma_gastos = 0.0
        for g in gastos:
            monto = float(g.cantidad_total or 0.0)
            suma_gastos += monto
            ws_gas.append([
                g.id_gasto,
                str(g.fecha) if g.fecha else "",
                g.mes_correspondiente or "",
                g.descripcion or "",
                g.metodo_pago or "",
                round(monto, 2),
            ])

        ws_gas.append([])
        fila_tot_gas = ws_gas.max_row + 1
        ws_gas.cell(row=fila_tot_gas, column=5, value="SUMATORIO TOTAL (€):").font = negrita
        celda_tot_gas = ws_gas.cell(row=fila_tot_gas, column=6, value=round(suma_gastos, 2))
        celda_tot_gas.font = negrita
        celda_tot_gas.number_format = "#,##0.00"

        _ajustar_anchos(ws_gas)

        wb.save(ruta_tmp)

        if os.path.exists(ruta_final):
            os.remove(ruta_final)
        os.replace(ruta_tmp, ruta_final)
        return True

    except Exception as exc:
        if os.path.exists(ruta_tmp):
            os.remove(ruta_tmp)
        print(f"❌ Error al generar el libro Excel: {exc}")
        return False
    finally:
        db.close()


def programar_respaldo_tras_cambio(forzar: bool = False):
    """
    Se llama en segundo plano tras un cambio en la BD para actualizar
    el respaldo .sql y el informe .xlsx en la carpeta sincronizada de Drive.
    """
    try:
        os.makedirs(BACKUP_DIR, exist_ok=True)
        sql_path = os.path.join(BACKUP_DIR, "backup_muevete_actual.sql")
        xlsx_path = os.path.join(BACKUP_DIR, "informe_muevete_actual.xlsx")

        ok_sql = _generar_sql(sql_path)
        ok_xlsx = _generar_excel_consolidado(xlsx_path)

        if ok_sql and ok_xlsx:
            hora = datetime.now().strftime("%H:%M:%S")
            print(f"✅ Respaldo actualizado ({hora}) en Drive: .sql y .xlsx listos para sincronizar.")
    except Exception as exc:
        print(f"❌ Error en el proceso de respaldo: {exc}")