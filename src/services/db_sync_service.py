import csv
import io
import json
from datetime import datetime, date
from pathlib import Path
from typing import Dict, Any, List, Optional
from database import GET_DB_CONNECTION

# Carpeta raíz del proyecto y carpeta /database
BASE_DIR = Path(__file__).resolve().parent.parent.parent
DATABASE_DIR = BASE_DIR / "database"

# Marcador inequívoco para valores NULL en CSV
NULL_MARKER = "\\N"

# Orden recomendado para respetar dependencias de claves foráneas
ORDEN_PRIORIDAD_TABLAS = [
    "usuario",
    "correo",
    "juegos",
    "personaje",
    "destacados",
    "logros_semanales_personajes",
    "ranking_cortes_semanales",
    "historial_ascensos",
    "favoritos",
]

# Tablas técnicas de control que no deben sobrescribirse como datos
TABLAS_EXCLUIDAS = {"alembic_version"}


def _asegurar_carpeta_database() -> Path:
    DATABASE_DIR.mkdir(parents=True, exist_ok=True)
    return DATABASE_DIR


def _obtener_tablas_bd(cur) -> List[str]:
    cur.execute("SHOW TABLES")
    filas = cur.fetchall()
    tablas = []
    for fila in filas:
        if isinstance(fila, dict):
            nombre = str(next(iter(fila.values())))
        else:
            nombre = str(fila[0])
        if nombre not in TABLAS_EXCLUIDAS:
            tablas.append(nombre)
    return tablas


def _ordenar_tablas(tablas: List[str]) -> List[str]:
    prioridad = {nombre: idx for idx, nombre in enumerate(ORDEN_PRIORIDAD_TABLAS)}
    return sorted(tablas, key=lambda t: (prioridad.get(t, 999), t))


def _serializar_valor_csv(val: Any) -> str:
    if val is None:
        return NULL_MARKER
    if isinstance(val, (dict, list)):
        return json.dumps(val, ensure_ascii=False)
    if isinstance(val, (bytes, bytearray)):
        return val.decode("utf-8", errors="replace")
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(val, date):
        return val.strftime("%Y-%m-%d")
    return str(val)


def _es_columna_no_textual(tipo_sql: str) -> bool:
    t = (tipo_sql or "").lower()
    return any(
        pref in t
        for pref in (
            "int",
            "decimal",
            "numeric",
            "float",
            "double",
            "bit",
            "bool",
            "date",
            "time",
            "year",
            "json",
        )
    )


def _deserializar_valor_csv(raw: str, col_info: Dict[str, Any]) -> Any:
    if raw == NULL_MARKER:
        return None
    tipo_sql = (col_info.get("Type") or "").lower()
    permite_null = (col_info.get("Null") or "").upper() == "YES"

    if raw == "" and (_es_columna_no_textual(tipo_sql) or permite_null):
        if _es_columna_no_textual(tipo_sql):
            return None
    if "json" in tipo_sql and raw:
        # Validar que sea JSON válido si viene como texto
        try:
            json.loads(raw)
        except Exception:
            pass
    return raw


def obtener_estado_carpeta_database() -> Dict[str, Any]:
    """
    Lista los archivos CSV existentes en la carpeta /database con su fecha y tamaño.
    """
    _asegurar_carpeta_database()
    archivos = []
    for ruta in sorted(DATABASE_DIR.glob("*.csv"), key=lambda p: p.name.lower()):
        stat = ruta.stat()
        # Contar filas (restando cabecera)
        filas_aprox = 0
        try:
            with ruta.open("r", encoding="utf-8-sig", errors="replace") as f:
                reader = csv.reader(f)
                next(reader, None)  # saltar cabecera
                for row in reader:
                    if any(cell.strip() for cell in row):
                        filas_aprox += 1
        except Exception:
            filas_aprox = 0

        archivos.append({
            "archivo": ruta.name,
            "tabla": ruta.stem,
            "tamano_kb": round(stat.st_size / 1024, 2),
            "registros": filas_aprox,
            "modificado": datetime.fromtimestamp(stat.st_mtime).strftime("%Y-%m-%d %H:%M:%S"),
        })

    return {
        "success": True,
        "carpeta": str(DATABASE_DIR),
        "total_archivos": len(archivos),
        "archivos": archivos,
    }


def sincronizar_bd_a_carpeta() -> Dict[str, Any]:
    """
    Exporta TODAS las tablas de la base de datos MySQL local en archivos CSV
    dentro de la carpeta /database (<tabla>.csv).
    """
    _asegurar_carpeta_database()
    detalles = []
    total_registros = 0

    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cur:
                tablas = _ordenar_tablas(_obtener_tablas_bd(cur))

                for tabla in tablas:
                    cur.execute(f"SHOW COLUMNS FROM `{tabla}`")
                    cols_meta = cur.fetchall()
                    columnas = [c["Field"] for c in cols_meta]

                    if not columnas:
                        continue

                    cols_sql = ", ".join(f"`{c}`" for c in columnas)
                    cur.execute(f"SELECT {cols_sql} FROM `{tabla}`")
                    filas = cur.fetchall()

                    output = io.StringIO()
                    writer = csv.writer(output, quoting=csv.QUOTE_MINIMAL, lineterminator="\n")
                    writer.writerow(columnas)

                    for fila in filas:
                        row_vals = [_serializar_valor_csv(fila.get(c)) for c in columnas]
                        writer.writerow(row_vals)

                    ruta_csv = DATABASE_DIR / f"{tabla}.csv"
                    ruta_csv.write_bytes(output.getvalue().encode("utf-8-sig"))

                    cant = len(filas)
                    total_registros += cant
                    detalles.append({
                        "tabla": tabla,
                        "archivo": ruta_csv.name,
                        "registros": cant,
                    })

        return {
            "success": True,
            "mensaje": f"Se sincronizaron {len(detalles)} tablas ({total_registros} registros) en la carpeta database/.",
            "carpeta": str(DATABASE_DIR),
            "total_tablas": len(detalles),
            "total_registros": total_registros,
            "detalles": detalles,
        }
    except Exception as e:
        return {
            "success": False,
            "mensaje": f"Error al exportar tablas hacia database/: {str(e)}",
            "detalles": detalles,
        }


def aplicar_carpeta_a_bd() -> Dict[str, Any]:
    """
    Lee todos los archivos .csv de la carpeta /database y los aplica en la base de datos
    MySQL local mediante UPSERT (INSERT ... ON DUPLICATE KEY UPDATE).
    """
    if not DATABASE_DIR.exists():
        return {
            "success": False,
            "mensaje": "La carpeta database/ no existe en el proyecto.",
            "detalles": [],
        }

    archivos_csv = list(DATABASE_DIR.glob("*.csv"))
    if not archivos_csv:
        return {
            "success": False,
            "mensaje": "No se encontraron archivos .csv dentro de la carpeta database/.",
            "detalles": [],
        }

    mapa_archivos = {p.stem: p for p in archivos_csv}
    detalles = []
    total_insertados = 0
    total_actualizados = 0
    total_sin_cambios = 0

    try:
        with GET_DB_CONNECTION() as conn:
            with conn.cursor() as cur:
                tablas_bd = set(_obtener_tablas_bd(cur))
                tablas_a_procesar = _ordenar_tablas(
                    [t for t in mapa_archivos.keys() if t in tablas_bd]
                )
                tablas_omitidas = [t for t in mapa_archivos.keys() if t not in tablas_bd]

                cur.execute("SET FOREIGN_KEY_CHECKS = 0")
                try:
                    for tabla in tablas_a_procesar:
                        ruta_csv = mapa_archivos[tabla]
                        cur.execute(f"SHOW COLUMNS FROM `{tabla}`")
                        cols_meta = cur.fetchall()
                        meta_por_col = {c["Field"]: c for c in cols_meta}
                        pks = {c["Field"] for c in cols_meta if (c.get("Key") or "").upper() == "PRI"}

                        contenido = ruta_csv.read_bytes()
                        try:
                            texto = contenido.decode("utf-8-sig")
                        except UnicodeDecodeError:
                            texto = contenido.decode("latin-1", errors="replace")

                        reader = csv.reader(io.StringIO(texto))
                        filas_raw = list(reader)
                        if not filas_raw:
                            continue

                        cabeceras = [c.strip() for c in filas_raw[0]]
                        cols_validas = [
                            (idx, col) for idx, col in enumerate(cabeceras) if col in meta_por_col
                        ]
                        if not cols_validas:
                            continue

                        nombres_cols = [col for _, col in cols_validas]
                        cols_sql = ", ".join(f"`{c}`" for c in nombres_cols)
                        placeholders = ", ".join(["%s"] * len(nombres_cols))

                        cols_update = [c for c in nombres_cols if c not in pks]
                        if cols_update:
                            update_sql = ", ".join(f"`{c}` = VALUES(`{c}`)" for c in cols_update)
                            sql = (
                                f"INSERT INTO `{tabla}` ({cols_sql}) VALUES ({placeholders}) "
                                f"ON DUPLICATE KEY UPDATE {update_sql}"
                            )
                        else:
                            sql = f"INSERT IGNORE INTO `{tabla}` ({cols_sql}) VALUES ({placeholders})"

                        ins = 0
                        act = 0
                        sin_cam = 0

                        for fila in filas_raw[1:]:
                            if not any(cell.strip() for cell in fila):
                                continue
                            valores = []
                            for idx, col in cols_validas:
                                raw_val = fila[idx] if idx < len(fila) else NULL_MARKER
                                valores.append(_deserializar_valor_csv(raw_val, meta_por_col[col]))

                            cur.execute(sql, tuple(valores))
                            if cur.rowcount == 1:
                                ins += 1
                            elif cur.rowcount == 2:
                                act += 1
                            else:
                                sin_cam += 1

                        total_insertados += ins
                        total_actualizados += act
                        total_sin_cambios += sin_cam
                        detalles.append({
                            "tabla": tabla,
                            "archivo": ruta_csv.name,
                            "insertados": ins,
                            "actualizados": act,
                            "sin_cambios": sin_cam,
                        })

                    conn.commit()
                finally:
                    cur.execute("SET FOREIGN_KEY_CHECKS = 1")

        msg_extra = (
            f" (Tablas omitidas por no existir en BD: {', '.join(tablas_omitidas)})"
            if tablas_omitidas
            else ""
        )
        return {
            "success": True,
            "mensaje": (
                f"Datos aplicados desde database/ en {len(detalles)} tablas: "
                f"{total_insertados} insertados, {total_actualizados} actualizados, "
                f"{total_sin_cambios} sin cambios.{msg_extra}"
            ),
            "total_tablas": len(detalles),
            "total_insertados": total_insertados,
            "total_actualizados": total_actualizados,
            "total_sin_cambios": total_sin_cambios,
            "detalles": detalles,
        }
    except Exception as e:
        return {
            "success": False,
            "mensaje": f"Error al aplicar CSVs de database/ a MySQL: {str(e)}",
            "detalles": detalles,
        }
