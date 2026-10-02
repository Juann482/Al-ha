import csv
import io
import zipfile
from datetime import datetime
from database import GET_DB_CONNECTION


def generar_csv_desde_filas(columnas: list, filas: list) -> str:
    """
    Genera un string CSV con cabeceras y filas formateadas.
    """
    output = io.StringIO()
    writer = csv.writer(output, quoting=csv.QUOTE_MINIMAL)
    writer.writerow(columnas)
    for fila in filas:
        writer.writerow(fila)
    return output.getvalue()


def exportar_csv_personajes() -> str:
    """
    Exporta todos los registros de la tabla 'personaje' con su videojuego y logros semanales.
    """
    columnas = [
        "ID",
        "Puesto",
        "Nombre",
        "Videojuego",
        "Puntos Totales",
        "Valor 1",
        "Valor 2",
        "Valor 3",
        "Sexo",
        "Cuerpo",
        "Piel",
        "Cabello",
        "Tam_Culo",
        "Tam_Tetas",
        "Tamano",
        "Caracteristica",
        "Top 1 Semanas",
        "Top 2 Semanas",
        "Top 3 Semanas",
        "Top 4 Semanas",
        "Top 5 Semanas",
        "Top 10 Semanas",
        "Top 50 Semanas",
        "Top 100 Semanas",
        "Semanas Consecutivas",
        "Imagen"
    ]
    query = """
        SELECT 
            p.id,
            p.puesto,
            p.nombre,
            COALESCE(j.nombre, 'Sin Juego') AS juego_nombre,
            p.total,
            p.valor1,
            p.valor2,
            p.valor3,
            p.sex,
            p.cuerpo,
            p.piel,
            p.cabello,
            p.tamCulo,
            p.tamTetas,
            p.tamano,
            p.caracteristica,
            COALESCE(l.semanas_top1, 0) AS semanas_top1,
            COALESCE(l.semanas_top2, 0) AS semanas_top2,
            COALESCE(l.semanas_top3, 0) AS semanas_top3,
            COALESCE(l.semanas_top4, 0) AS semanas_top4,
            COALESCE(l.semanas_top5, 0) AS semanas_top5,
            COALESCE(l.semanas_top10, 0) AS semanas_top10,
            COALESCE(l.semanas_top50, 0) AS semanas_top50,
            COALESCE(l.semanas_top100, 0) AS semanas_top100,
            COALESCE(l.semanas_consecutivas, 0) AS semanas_consecutivas,
            p.imagen
        FROM personaje p
        LEFT JOIN juegos j ON p.juego_id = j.id
        LEFT JOIN logros_semanales_personajes l ON p.id = l.personaje_id
        ORDER BY p.puesto ASC, p.total DESC
    """
    with GET_DB_CONNECTION() as conn:
        with conn.cursor() as cur:
            cur.execute(query)
            filas_dict = cur.fetchall()

    filas = []
    for r in filas_dict:
        filas.append([
            r["id"],
            r["puesto"],
            r["nombre"],
            r["juego_nombre"],
            r["total"],
            r["valor1"],
            r["valor2"],
            r["valor3"],
            r["sex"],
            r["cuerpo"],
            r["piel"],
            r["cabello"],
            r["tamCulo"],
            r["tamTetas"],
            r["tamano"],
            r["caracteristica"],
            r["semanas_top1"],
            r["semanas_top2"],
            r["semanas_top3"],
            r["semanas_top4"],
            r["semanas_top5"],
            r["semanas_top10"],
            r["semanas_top50"],
            r["semanas_top100"],
            r["semanas_consecutivas"],
            r["imagen"] or ""
        ])

    return generar_csv_desde_filas(columnas, filas)


def exportar_csv_juegos() -> str:
    """
    Exporta todos los registros de la tabla 'juegos' junto con la cantidad de personajes vinculados.
    """
    columnas = [
        "ID",
        "Puesto",
        "Nombre",
        "Calificación",
        "Puntos Ponderados",
        "Total Personajes",
        "Veces Jugado",
        "Estado",
        "Correo ID",
        "Enlace Album",
        "Enlace Drive",
        "Imagen Portada",
        "Fecha Registro"
    ]
    query = """
        SELECT 
            j.id,
            j.puesto,
            j.nombre,
            j.calificacion,
            j.puntos,
            (SELECT COUNT(*) FROM personaje p WHERE p.juego_id = j.id) AS total_personajes,
            j.vJugados,
            j.estado,
            j.correo_id,
            j.enlaceAlbum,
            j.enlaceDrive,
            j.imagen,
            j.fechaRegistro
        FROM juegos j
        ORDER BY j.puesto ASC, j.puntos DESC
    """
    with GET_DB_CONNECTION() as conn:
        with conn.cursor() as cur:
            cur.execute(query)
            filas_dict = cur.fetchall()

    filas = []
    for r in filas_dict:
        filas.append([
            r["id"],
            r["puesto"],
            r["nombre"],
            r["calificacion"],
            r["puntos"],
            r["total_personajes"],
            r["vJugados"],
            r["estado"],
            r["correo_id"],
            r["enlaceAlbum"] or "",
            r["enlaceDrive"] or "",
            r["imagen"] or "",
            str(r["fechaRegistro"]) if r["fechaRegistro"] else ""
        ])

    return generar_csv_desde_filas(columnas, filas)


def exportar_csv_destacados() -> str:
    """
    Exporta todos los registros de la tabla 'destacados' junto con el nombre del personaje y su juego.
    """
    columnas = [
        "ID",
        "Categoría",
        "Tipo",
        "Archivo/URL",
        "Personaje ID",
        "Nombre Personaje",
        "Videojuego"
    ]
    query = """
        SELECT 
            d.id,
            d.categoria,
            d.tipo,
            d.imagen,
            d.personaje_id,
            COALESCE(p.nombre, 'Sin Personaje') AS personaje_nombre,
            COALESCE(j.nombre, 'Sin Juego') AS juego_nombre
        FROM destacados d
        LEFT JOIN personaje p ON d.personaje_id = p.id
        LEFT JOIN juegos j ON p.juego_id = j.id
        ORDER BY d.id DESC
    """
    with GET_DB_CONNECTION() as conn:
        with conn.cursor() as cur:
            cur.execute(query)
            filas_dict = cur.fetchall()

    filas = []
    for r in filas_dict:
        filas.append([
            r["id"],
            r["categoria"],
            r["tipo"],
            r["imagen"],
            r["personaje_id"],
            r["personaje_nombre"],
            r["juego_nombre"]
        ])

    return generar_csv_desde_filas(columnas, filas)


def exportar_csv_correos() -> str:
    """
    Exporta los registros de la tabla 'correo' (ID, Nombre, Email).
    """
    columnas = [
        "ID",
        "Nombre",
        "Email"
    ]
    query = "SELECT id, nombre, email FROM correo ORDER BY id ASC"
    with GET_DB_CONNECTION() as conn:
        with conn.cursor() as cur:
            cur.execute(query)
            filas_dict = cur.fetchall()

    filas = []
    for r in filas_dict:
        filas.append([
            r["id"],
            r["nombre"],
            r["email"]
        ])

    return generar_csv_desde_filas(columnas, filas)


def exportar_zip_completo() -> bytes:
    """
    Genera un archivo ZIP en memoria conteniendo los 4 CSVs exportados con codificación UTF-8 con BOM.
    """
    zip_buffer = io.BytesIO()
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")

    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
        # Añadir personajes.csv
        csv_personajes = exportar_csv_personajes().encode("utf-8-sig")
        zip_file.writestr(f"personajes_{timestamp}.csv", csv_personajes)

        # Añadir juegos.csv
        csv_juegos = exportar_csv_juegos().encode("utf-8-sig")
        zip_file.writestr(f"juegos_{timestamp}.csv", csv_juegos)

        # Añadir destacados.csv
        csv_destacados = exportar_csv_destacados().encode("utf-8-sig")
        zip_file.writestr(f"destacados_{timestamp}.csv", csv_destacados)

        # Añadir correos.csv
        csv_correos = exportar_csv_correos().encode("utf-8-sig")
        zip_file.writestr(f"correos_{timestamp}.csv", csv_correos)

    return zip_buffer.getvalue()
