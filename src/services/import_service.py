import csv
import io
import zipfile
from typing import Dict, Any, List, Optional
from database import GET_DB_CONNECTION


def parsear_csv_a_diccionarios(contenido_bytes: bytes) -> List[Dict[str, str]]:
    """
    Decodifica bytes de CSV soportando UTF-8 con BOM o sin BOM, o Latin-1 de respaldo.
    Detecta automáticamente delimitador de comas o punto y coma (Excel).
    Retorna una lista de diccionarios con cabeceras normalizadas en minúsculas.
    """
    try:
        texto = contenido_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        try:
            texto = contenido_bytes.decode("latin-1")
        except UnicodeDecodeError:
            texto = contenido_bytes.decode("utf-8", errors="replace")

    # Detectar delimitador
    primera_linea = texto.splitlines()[0] if texto.splitlines() else ""
    delimitador = ";" if ";" in primera_linea and "," not in primera_linea else ","

    reader = csv.reader(io.StringIO(texto), delimiter=delimitador)
    filas = list(reader)
    if not filas or len(filas) < 2:
        return []

    cabeceras_originales = [c.strip() for c in filas[0]]
    # Mapa de cabecera normalizada -> clave estándar
    mapa_cabeceras = {}
    for c in cabeceras_originales:
        clave_norm = c.lower().replace(" ", "_").replace(".", "").replace("/", "_")
        mapa_cabeceras[c] = clave_norm

    resultado = []
    for fila in filas[1:]:
        if not any(campo.strip() for campo in fila):
            continue
        fila_dict = {}
        for idx, val in enumerate(fila):
            if idx < len(cabeceras_originales):
                cab = cabeceras_originales[idx]
                clave = mapa_cabeceras.get(cab, cab)
                fila_dict[clave] = val.strip()
        resultado.append(fila_dict)

    return resultado


def importar_correos_desde_filas(filas: List[Dict[str, str]]) -> Dict[str, int]:
    """
    Importa o actualiza correos (UPSERT).
    """
    insertados = 0
    actualizados = 0
    query = """
        INSERT INTO correo (id, nombre, email, `contraseña`)
        VALUES (%s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
            nombre = VALUES(nombre),
            email = VALUES(email),
            `contraseña` = VALUES(`contraseña`)
    """
    with GET_DB_CONNECTION() as conn:
        with conn.cursor() as cur:
            for f in filas:
                c_id = int(f["id"]) if f.get("id") and f["id"].isdigit() else None
                nombre = f.get("nombre") or "Cuenta"
                email = f.get("email") or f.get("correo") or "correo@ejemplo.com"
                contra = f.get("contraseña") or f.get("contrasena") or f.get("password") or "123456"

                if c_id:
                    cur.execute(query, (c_id, nombre, email, contra))
                    if cur.rowcount == 1:
                        insertados += 1
                    elif cur.rowcount == 2:
                        actualizados += 1
                else:
                    cur.execute(
                        "INSERT INTO correo (nombre, email, `contraseña`) VALUES (%s, %s, %s)",
                        (nombre, email, contra)
                    )
                    insertados += 1
        conn.commit()

    return {"insertados": insertados, "actualizados": actualizados}


def importar_juegos_desde_filas(filas: List[Dict[str, str]]) -> Dict[str, int]:
    """
    Importa o actualiza videojuegos (UPSERT).
    """
    insertados = 0
    actualizados = 0
    query = """
        INSERT INTO juegos (
            id, puesto, calificacion, nombre, enlaceAlbum, enlaceDrive,
            imagen, correo_id, vJugados, puntos, estado
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
            puesto = VALUES(puesto),
            calificacion = VALUES(calificacion),
            nombre = VALUES(nombre),
            enlaceAlbum = VALUES(enlaceAlbum),
            enlaceDrive = VALUES(enlaceDrive),
            imagen = VALUES(imagen),
            correo_id = VALUES(correo_id),
            vJugados = VALUES(vJugados),
            puntos = VALUES(puntos),
            estado = VALUES(estado)
    """
    with GET_DB_CONNECTION() as conn:
        with conn.cursor() as cur:
            # Obtener ID de un correo válido por defecto si correo_id es inválido
            cur.execute("SELECT id FROM correo LIMIT 1")
            primer_correo = cur.fetchone()
            correo_default_id = primer_correo["id"] if primer_correo else 1

            for f in filas:
                j_id = int(f["id"]) if f.get("id") and f["id"].isdigit() else None
                puesto = str(f.get("puesto") or "999")
                calif = float(f.get("calificación") or f.get("calificacion") or 0.0)
                nombre = f.get("nombre") or "Juego sin nombre"
                album = f.get("enlace_album") or f.get("enlacealbum") or ""
                drive = f.get("enlace_drive") or f.get("enlacedrive") or ""
                imagen = f.get("imagen_portada") or f.get("imagen") or "default.png"
                correo_id_val = int(f["correo_id"]) if f.get("correo_id") and f["correo_id"].isdigit() else correo_default_id
                v_jugados = int(f.get("veces_jugado") or f.get("vjugados") or 1)
                puntos = float(f.get("puntos_ponderados") or f.get("puntos") or 0.0)
                estado = f.get("estado") or "Jugado"

                if j_id:
                    cur.execute(query, (
                        j_id, puesto, calif, nombre, album, drive,
                        imagen, correo_id_val, v_jugados, puntos, estado
                    ))
                    if cur.rowcount == 1:
                        insertados += 1
                    elif cur.rowcount == 2:
                        actualizados += 1
                else:
                    cur.execute("""
                        INSERT INTO juegos (
                            puesto, calificacion, nombre, enlaceAlbum, enlaceDrive,
                            imagen, correo_id, vJugados, puntos, estado
                        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """, (
                        puesto, calif, nombre, album, drive,
                        imagen, correo_id_val, v_jugados, puntos, estado
                    ))
                    insertados += 1
        conn.commit()

    return {"insertados": insertados, "actualizados": actualizados}


def importar_personajes_desde_filas(filas: List[Dict[str, str]]) -> Dict[str, int]:
    """
    Importa o actualiza personajes y sus registros de logros semanales (UPSERT).
    """
    insertados = 0
    actualizados = 0

    query_personaje = """
        INSERT INTO personaje (
            id, cabello, caracteristica, cuerpo, imagen, nombre, piel,
            puesto, sex, `tamCulo`, `tamTetas`, tamano, total, valor1, valor2, valor3, juego_id
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
            cabello = VALUES(cabello),
            caracteristica = VALUES(caracteristica),
            cuerpo = VALUES(cuerpo),
            imagen = VALUES(imagen),
            nombre = VALUES(nombre),
            piel = VALUES(piel),
            puesto = VALUES(puesto),
            sex = VALUES(sex),
            `tamCulo` = VALUES(`tamCulo`),
            `tamTetas` = VALUES(`tamTetas`),
            tamano = VALUES(tamano),
            total = VALUES(total),
            valor1 = VALUES(valor1),
            valor2 = VALUES(valor2),
            valor3 = VALUES(valor3),
            juego_id = VALUES(juego_id)
    """

    query_logros = """
        INSERT INTO logros_semanales_personajes (
            personaje_id, puesto_actual, categoria, semanas_consecutivas,
            semanas_top1, semanas_top2, semanas_top3, semanas_top4, semanas_top5,
            semanas_top10, semanas_top50, semanas_top100
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
            puesto_actual = VALUES(puesto_actual),
            semanas_consecutivas = VALUES(semanas_consecutivas),
            semanas_top1 = VALUES(semanas_top1),
            semanas_top2 = VALUES(semanas_top2),
            semanas_top3 = VALUES(semanas_top3),
            semanas_top4 = VALUES(semanas_top4),
            semanas_top5 = VALUES(semanas_top5),
            semanas_top10 = VALUES(semanas_top10),
            semanas_top50 = VALUES(semanas_top50),
            semanas_top100 = VALUES(semanas_top100)
    """

    with GET_DB_CONNECTION() as conn:
        with conn.cursor() as cur:
            # Precargar mapa de juegos nombre -> id
            cur.execute("SELECT id, LOWER(TRIM(nombre)) as nom FROM juegos")
            juegos_map = {r["nom"]: r["id"] for r in cur.fetchall()}
            juego_default_id = next(iter(juegos_map.values()), 1)

            for f in filas:
                p_id = int(f["id"]) if f.get("id") and f["id"].isdigit() else None
                nombre = f.get("nombre") or "Personaje"
                puesto = int(f["puesto"]) if f.get("puesto") and f["puesto"].isdigit() else 999

                # Resolver juego_id
                vj_nom = (f.get("videojuego") or f.get("juego") or "").strip().lower()
                juego_id = int(f["juego_id"]) if f.get("juego_id") and f["juego_id"].isdigit() else juegos_map.get(vj_nom, juego_default_id)

                v1 = int(f.get("valor_1") or f.get("valor1") or 0)
                v2 = int(f.get("valor_2") or f.get("valor2") or 0)
                v3 = int(f.get("valor_3") or f.get("valor3") or 0)

                total = float(f.get("puntos_totales") or f.get("total") or 0.0)
                if total == 0.0 and (v1 or v2 or v3):
                    total = round((v1 * 0.20) + (v2 * 0.35) + (v3 * 0.45), 2)

                cabello = f.get("cabello") or "-"
                cuerpo = f.get("cuerpo") or "-"
                piel = f.get("piel") or "-"
                sex = f.get("sexo") or f.get("sex") or "-"
                tam_culo = f.get("tam_culo") or f.get("tamculo") or "-"
                tam_tetas = f.get("tam_tetas") or f.get("tamtetas") or "-"
                tamano = f.get("tamano") or f.get("tamaño") or "-"
                desc = f.get("caracteristica") or ""
                imagen = f.get("imagen") or "default.png"

                if p_id:
                    cur.execute("SELECT id, imagen, puesto, nombre FROM personaje WHERE id = %s", (p_id,))
                    existente = cur.fetchone()
                    if existente:
                        # Preservar imagen existente si la del archivo viene vacía o por defecto
                        img_final = f.get("imagen") if f.get("imagen") and f.get("imagen") != "default.png" else existente["imagen"]
                        nombre_final = nombre if nombre != "Personaje" else existente["nombre"]
                        
                        cur.execute("""
                            UPDATE personaje SET
                                cabello = %s, caracteristica = %s, cuerpo = %s, imagen = %s,
                                nombre = %s, piel = %s, puesto = %s, sex = %s,
                                `tamCulo` = %s, `tamTetas` = %s, tamano = %s, total = %s,
                                valor1 = %s, valor2 = %s, valor3 = %s, juego_id = %s
                            WHERE id = %s
                        """, (
                            cabello, desc, cuerpo, img_final,
                            nombre_final, piel, puesto, sex,
                            tam_culo, tam_tetas, tamano, total,
                            v1, v2, v3, juego_id, p_id
                        ))
                        actualizados += 1
                    else:
                        cur.execute("""
                            INSERT INTO personaje (
                                id, cabello, caracteristica, cuerpo, imagen, nombre, piel,
                                puesto, sex, `tamCulo`, `tamTetas`, tamano, total, valor1, valor2, valor3, juego_id
                            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                        """, (
                            p_id, cabello, desc, cuerpo, imagen, nombre, piel,
                            puesto, sex, tam_culo, tam_tetas, tamano, total, v1, v2, v3, juego_id
                        ))
                        insertados += 1
                else:
                    cur.execute("""
                        INSERT INTO personaje (
                            cabello, caracteristica, cuerpo, imagen, nombre, piel,
                            puesto, sex, `tamCulo`, `tamTetas`, tamano, total, valor1, valor2, valor3, juego_id
                        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """, (
                        cabello, desc, cuerpo, imagen, nombre, piel,
                        puesto, sex, tam_culo, tam_tetas, tamano, total, v1, v2, v3, juego_id
                    ))
                    p_id = cur.lastrowid
                    insertados += 1

                # Logros semanales (si el CSV contiene estas columnas)
                if p_id and any(k in f for k in ["top_1_semanas", "semanas_consecutivas", "top_10_semanas"]):
                    s_top1 = int(f.get("top_1_semanas") or 0)
                    s_top2 = int(f.get("top_2_semanas") or 0)
                    s_top3 = int(f.get("top_3_semanas") or 0)
                    s_top4 = int(f.get("top_4_semanas") or 0)
                    s_top5 = int(f.get("top_5_semanas") or 0)
                    s_top10 = int(f.get("top_10_semanas") or 0)
                    s_top50 = int(f.get("top_50_semanas") or 0)
                    s_top100 = int(f.get("top_100_semanas") or 0)
                    s_consec = int(f.get("semanas_consecutivas") or 1)
                    
                    cat = "oro" if puesto == 1 else "plata" if puesto == 2 else "bronce" if puesto == 3 else "top10" if puesto <= 10 else "top50" if puesto <= 50 else "top100" if puesto <= 100 else "fuera"
                    
                    cur.execute(query_logros, (
                        p_id, puesto, cat, s_consec,
                        s_top1, s_top2, s_top3, s_top4, s_top5,
                        s_top10, s_top50, s_top100
                    ))

        conn.commit()

    return {"insertados": insertados, "actualizados": actualizados}


def importar_destacados_desde_filas(filas: List[Dict[str, str]]) -> Dict[str, int]:
    """
    Importa o actualiza destacados (UPSERT).
    """
    insertados = 0
    actualizados = 0

    query = """
        INSERT INTO destacados (id, categoria, imagen, tipo, personaje_id)
        VALUES (%s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
            categoria = VALUES(categoria),
            imagen = VALUES(imagen),
            tipo = VALUES(tipo),
            personaje_id = VALUES(personaje_id)
    """

    with GET_DB_CONNECTION() as conn:
        with conn.cursor() as cur:
            # Precargar mapa de personajes nombre -> id
            cur.execute("SELECT id, LOWER(TRIM(nombre)) as nom FROM personaje")
            chars_map = {r["nom"]: r["id"] for r in cur.fetchall()}
            char_default_id = next(iter(chars_map.values()), 1)

            for f in filas:
                d_id = int(f["id"]) if f.get("id") and f["id"].isdigit() else None
                cat = f.get("categoría") or f.get("categoria") or "sin categoria"
                tipo = (f.get("tipo") or "imagen").lower()
                imagen = f.get("archivo_url") or f.get("archivo") or f.get("imagen") or "default.png"

                # Resolver personaje_id
                char_id = int(f["personaje_id"]) if f.get("personaje_id") and f["personaje_id"].isdigit() else None
                if not char_id:
                    p_nom = (f.get("nombre_personaje") or f.get("personaje") or "").strip().lower()
                    char_id = chars_map.get(p_nom, char_default_id)

                if d_id:
                    cur.execute(query, (d_id, cat, imagen, tipo, char_id))
                    if cur.rowcount == 1:
                        insertados += 1
                    elif cur.rowcount == 2:
                        actualizados += 1
                else:
                    cur.execute("""
                        INSERT INTO destacados (categoria, imagen, tipo, personaje_id)
                        VALUES (%s, %s, %s, %s)
                    """, (cat, imagen, tipo, char_id))
                    insertados += 1
        conn.commit()

    return {"insertados": insertados, "actualizados": actualizados}


def detectar_tipo_csv_desde_cabeceras(filas_dict: List[Dict[str, str]], filename: str) -> str:
    """
    Determina si un CSV es de personajes, juegos, destacados o correos.
    """
    fn = filename.lower()
    if "personaje" in fn:
        return "personajes"
    if "juego" in fn:
        return "juegos"
    if "destacado" in fn:
        return "destacados"
    if "correo" in fn or "email" in fn:
        return "correos"

    if not filas_dict:
        return "desconocido"

    claves = set(filas_dict[0].keys())
    if any(k in claves for k in ["tam_culo", "tam_tetas", "top_1_semanas", "cabello"]):
        return "personajes"
    if any(k in claves for k in ["calificación", "calificacion", "veces_jugado", "puntos_ponderados"]):
        return "juegos"
    if any(k in claves for k in ["categoría", "categoria", "archivo_url", "nombre_personaje"]):
        return "destacados"
    if any(k in claves for k in ["email", "correo", "contraseña", "contrasena"]):
        return "correos"

    return "desconocido"


def procesar_importacion_archivo(contenido_bytes: bytes, filename: str) -> Dict[str, Any]:
    """
    Procesa un archivo ZIP o CSV y lo importa a la base de datos MySQL con UPSERT inteligente.
    """
    detalles = []
    total_insertados = 0
    total_actualizados = 0

    if filename.lower().endswith(".zip"):
        try:
            with zipfile.ZipFile(io.BytesIO(contenido_bytes), "r") as z:
                nombres = z.namelist()
                
                # Orden de importación estricto para claves foráneas:
                # 1. Correos -> 2. Juegos -> 3. Personajes -> 4. Destacados
                orden_archivos = [
                    ("correos", [n for n in nombres if "correo" in n.lower()]),
                    ("juegos", [n for n in nombres if "juego" in n.lower()]),
                    ("personajes", [n for n in nombres if "personaje" in n.lower()]),
                    ("destacados", [n for n in nombres if "destacado" in n.lower()])
                ]

                for entidad, lista_nombres in orden_archivos:
                    if not lista_nombres:
                        continue
                    nombre_archivo_zip = lista_nombres[0]
                    csv_bytes = z.read(nombre_archivo_zip)
                    filas = parsear_csv_a_diccionarios(csv_bytes)
                    if not filas:
                        continue

                    if entidad == "correos":
                        res = importar_correos_desde_filas(filas)
                    elif entidad == "juegos":
                        res = importar_juegos_desde_filas(filas)
                    elif entidad == "personajes":
                        res = importar_personajes_desde_filas(filas)
                    elif entidad == "destacados":
                        res = importar_destacados_desde_filas(filas)

                    total_insertados += res["insertados"]
                    total_actualizados += res["actualizados"]
                    detalles.append({
                        "entidad": entidad.capitalize(),
                        "archivo": nombre_archivo_zip,
                        "insertados": res["insertados"],
                        "actualizados": res["actualizados"]
                    })

        except Exception as e:
            return {
                "success": False,
                "mensaje": f"Error al procesar el archivo ZIP: {str(e)}",
                "detalles": detalles
            }

    elif filename.lower().endswith(".csv"):
        filas = parsear_csv_a_diccionarios(contenido_bytes)
        if not filas:
            return {
                "success": False,
                "mensaje": "El archivo CSV está vacío o no contiene filas válidas.",
                "detalles": []
            }

        tipo = detectar_tipo_csv_desde_cabeceras(filas, filename)
        if tipo == "personajes":
            res = importar_personajes_desde_filas(filas)
        elif tipo == "juegos":
            res = importar_juegos_desde_filas(filas)
        elif tipo == "destacados":
            res = importar_destacados_desde_filas(filas)
        elif tipo == "correos":
            res = importar_correos_desde_filas(filas)
        else:
            return {
                "success": False,
                "mensaje": "No se pudo identificar la tabla correspondiente para este CSV. Asegúrate de usar un archivo exportado de Nimbus/Aléha.",
                "detalles": []
            }

        total_insertados += res["insertados"]
        total_actualizados += res["actualizados"]
        detalles.append({
            "entidad": tipo.capitalize(),
            "archivo": filename,
            "insertados": res["insertados"],
            "actualizados": res["actualizados"]
        })

    else:
        return {
            "success": False,
            "mensaje": "Formato de archivo no soportado. Debe ser un archivo .CSV o .ZIP.",
            "detalles": []
        }

    return {
        "success": True,
        "mensaje": f"Importación completada: {total_insertados} insertados, {total_actualizados} actualizados.",
        "total_insertados": total_insertados,
        "total_actualizados": total_actualizados,
        "detalles": detalles
    }
