from typing import Dict, Any, List, Union, Optional
from fastapi import HTTPException, UploadFile
from src.loaders import (
    CREATE_juego_db,
    GET_juego_db,
    GETALL_juegos_db,
    GET_juegos_by_correo_id_db,
    UPDATE_juego_db,
    DELETE_juego_db,
    GET_correo_db,
)
from src.schemas import JuegoInput, JuegoUpdate
from src.transformers.juegos_transformer import transform_juego_input
from src.utils.file_storage import guardar_imagen_juego, eliminar_imagen_juego


def crear_juego_service(datos: Union[JuegoInput, Dict[str, Any]]) -> Dict[str, Any]:
    """
    Servicio para crear un nuevo juego verificando la existencia del correo_id.
    Normaliza el texto y conserva tildes y eñes en la base de datos.
    """
    raw_payload = datos.model_dump() if hasattr(datos, "model_dump") else dict(datos)
    payload = transform_juego_input(raw_payload)

    correo_id = payload.get("correo_id")
    if not correo_id or not GET_correo_db(correo_id):
        raise HTTPException(
            status_code=400,
            detail=f"El correo asociado con id {correo_id} no existe en la base de datos."
        )

    return CREATE_juego_db(payload)


async def crear_juego_con_archivo_service(
    nombre: str,
    puesto: str,
    calificacion: float,
    enlaceAlbum: str,
    enlaceDrive: str,
    correo_id: int,
    vJugados: int,
    archivo: UploadFile,
    estado: Optional[str] = "en proceso",
    calidad: Optional[int] = 80
) -> Dict[str, Any]:
    """
    Guarda físicamente la imagen del juego en 'imagenes/retratos/' y registra el juego en la BD.
    """
    nombre_imagen = await guardar_imagen_juego(archivo)

    return crear_juego_service({
        "nombre": nombre,
        "puesto": puesto,
        "calificacion": calificacion,
        "enlaceAlbum": enlaceAlbum,
        "enlaceDrive": enlaceDrive,
        "correo_id": correo_id,
        "vJugados": vJugados,
        "imagen": nombre_imagen,
        "estado": estado or "en proceso",
        "calidad": int(calidad if calidad is not None else 80),
    })


def obtener_juego_por_id_service(juego_id: int) -> Dict[str, Any]:
    """
    Servicio para consultar un juego por su ID.
    """
    juego = GET_juego_db(juego_id)
    if not juego:
        raise HTTPException(status_code=404, detail=f"Juego con id {juego_id} no encontrado.")
    return juego


def obtener_todos_los_juegos_service() -> List[Dict[str, Any]]:
    """
    Servicio para consultar todos los juegos.
    """
    return GETALL_juegos_db()


def obtener_todos_los_juegos_enriquecidos_service() -> List[Dict[str, Any]]:
    """
    Servicio para consultar todos los juegos con imagen formateada,
    conteo de personajes asociados, correo y puntos procesados para la vista web.
    """
    from src.loaders import GETALL_juegos_con_personajes_db
    from src.utils.normalizer import limpiar_texto
    raw_juegos = GETALL_juegos_con_personajes_db()
    resultado = []
    for j in raw_juegos:
        nombre_imagen = str(j.get("imagen") or "").strip()
        url_imagen = f"/imagenes/retratos/{nombre_imagen}" if nombre_imagen else "/imagenes/retratos/default.png"
        pts = float(j.get("puntos") or 0.0)
        calif = float(j.get("calificacion") or 0.0)
        puesto_str = str(j.get("puesto") or "999").strip()
        try:
            puesto_num = int(puesto_str)
        except ValueError:
            puesto_num = 999

        resultado.append({
            "id": j["id"],
            "nombre": limpiar_texto(j.get("nombre")),
            "puesto": puesto_str,
            "puesto_num": puesto_num,
            "calificacion": round(calif, 1),
            "puntos": round(pts, 2),
            "enlaceAlbum": j.get("enlaceAlbum") or "",
            "enlaceDrive": j.get("enlaceDrive") or "",
            "imagen": nombre_imagen,
            "imagen_url": url_imagen,
            "correo_id": j.get("correo_id"),
            "correo_email": j.get("correo_email") or "",
            "vJugados": int(j.get("vJugados") or 0),
            "total_personajes": int(j.get("total_personajes") or 0),
            "estado": j.get("estado") or "en proceso",
            "calidad": int(j.get("calidad") if j.get("calidad") is not None else 80),
            "fechaRegistro": j.get("fechaRegistro"),
        })
    return resultado


def obtener_juegos_por_correo_service(correo_id: int) -> List[Dict[str, Any]]:
    """
    Servicio para listar los juegos de un usuario específico por su correo_id.
    """
    if not GET_correo_db(correo_id):
        raise HTTPException(status_code=404, detail=f"El correo con id {correo_id} no existe.")

    return GET_juegos_by_correo_id_db(correo_id)


def actualizar_juego_service(juego_id: int, datos: Union[JuegoUpdate, Dict[str, Any]]) -> Dict[str, Any]:
    """
    Servicio para actualizar un juego existente.
    """
    juego_actual = GET_juego_db(juego_id)
    if not juego_actual:
        raise HTTPException(status_code=404, detail=f"Juego con id {juego_id} no encontrado.")

    payload = datos.model_dump(exclude_unset=True) if hasattr(datos, "model_dump") else {
        k: v for k, v in datos.items() if v is not None
    }

    # Si se actualiza el correo_id, validar que el nuevo correo exista
    if "correo_id" in payload and payload["correo_id"]:
        if not GET_correo_db(payload["correo_id"]):
            raise HTTPException(
                status_code=400,
                detail=f"El nuevo correo con id {payload['correo_id']} no existe."
            )

    res = UPDATE_juego_db(juego_id, payload)

    # Si se actualizó la calidad, propagar automáticamente a todos los personajes del juego
    if "calidad" in payload and payload["calidad"] is not None:
        nueva_calidad = int(payload["calidad"])
        from database import GET_DB_CONNECTION
        try:
            with GET_DB_CONNECTION() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        UPDATE personaje
                        SET valor1 = %s,
                            total = ROUND((%s * 0.20) + (valor2 * 0.35) + (valor3 * 0.45), 2)
                        WHERE juego_id = %s
                        """,
                        (nueva_calidad, nueva_calidad, juego_id),
                    )
                    conn.commit()

            from src.loaders.personaje_loader import REORGANIZAR_PUESTOS_DB
            REORGANIZAR_PUESTOS_DB()
            recalcular_puntos_juego_service(juego_id)
            return GET_juego_db(juego_id)
        except Exception as e_prop:
            print(f"⚠️ Error al propagar calidad a personajes del juego {juego_id}: {e_prop}")

    return res


async def actualizar_juego_con_archivo_service(
    juego_id: int,
    datos: Dict[str, Any],
    archivo: Optional[UploadFile] = None
) -> Dict[str, Any]:
    """
    Actualiza los datos de un juego y opcionalmente reemplaza su imagen en 'imagenes/retratos/'.
    """
    juego_actual = GET_juego_db(juego_id)
    if not juego_actual:
        raise HTTPException(status_code=404, detail=f"Juego con id {juego_id} no encontrado.")

    payload = {k: v for k, v in datos.items() if v is not None}

    if archivo is not None and archivo.filename:
        nueva_imagen = await guardar_imagen_juego(archivo)
        eliminar_imagen_juego(juego_actual.get("imagen"))
        payload["imagen"] = nueva_imagen

    return actualizar_juego_service(juego_id, payload)


def eliminar_juego_service(juego_id: int, borrar_imagen_disco: bool = True, cascada: bool = False) -> Dict[str, str]:
    """
    Servicio para eliminar un juego por su ID y su imagen en 'imagenes/retratos/'.
    Si 'cascada' es True, elimina también todos los personajes asociados y sus destacados.
    """
    juego_actual = GET_juego_db(juego_id)
    if not juego_actual:
        raise HTTPException(status_code=404, detail=f"Juego con id {juego_id} no encontrado.")

    from src.loaders import GET_personajes_by_juego_id_db
    personajes_vinculados = GET_personajes_by_juego_id_db(juego_id)

    if personajes_vinculados:
        if not cascada:
            raise HTTPException(
                status_code=400,
                detail=f"No se puede eliminar el juego '{juego_actual.get('nombre')}' porque tiene {len(personajes_vinculados)} personaje(s) asociado(s). Reasigna o elimina los personajes primero, o confirma la eliminación en cascada."
            )
        # Eliminar personajes asociados en cascada
        from src.services.personaje import eliminar_personaje_service
        for p in personajes_vinculados:
            eliminar_personaje_service(p["id"], borrar_imagen_disco=borrar_imagen_disco)

    if borrar_imagen_disco and juego_actual.get("imagen"):
        eliminar_imagen_juego(juego_actual["imagen"])

    DELETE_juego_db(juego_id)
    return {"mensaje": f"Juego con id {juego_id} eliminado exitosamente."}


def recalcular_puntos_juego_service(juego_id: int) -> float:
    """
    Recalcula los puntos del juego promediando los totales de sus personajes,
    sincroniza los puestos de todos los juegos y registra ascensos si el juego subió.
    """
    from src.loaders import GET_personajes_by_juego_id_db, GETALL_juegos_db
    from src.transformers.juegos_transformer import calcular_puntos_juego

    juego_actual = GET_juego_db(juego_id)
    if not juego_actual:
        raise HTTPException(status_code=404, detail=f"Juego con id {juego_id} no encontrado.")

    puntos_ant = float(juego_actual.get("puntos") or 0.0)
    try:
        puesto_ant = int(juego_actual.get("puesto") or 999)
    except (ValueError, TypeError):
        puesto_ant = 999

    personajes = GET_personajes_by_juego_id_db(juego_id)
    nuevos_puntos = calcular_puntos_juego(personajes)

    UPDATE_juego_db(juego_id, {"puntos": nuevos_puntos})

    # Reorganizar puestos de juegos según nuevos puntos
    try:
        todos_juegos = GETALL_juegos_db()
        todos_juegos.sort(key=lambda x: (float(x.get("puntos") or 0.0), -int(x["id"])), reverse=True)
        puesto_nuevo_target = puesto_ant
        for index, j in enumerate(todos_juegos, start=1):
            if int(j["id"]) == juego_id:
                puesto_nuevo_target = index
            if str(j.get("puesto")) != str(index):
                UPDATE_juego_db(j["id"], {"puesto": str(index)})

        # Si el juego subió de puesto en la tabla
        if puesto_nuevo_target < puesto_ant:
            desplazado_juego_obj = next(
                (g for g in todos_juegos if str(g.get("puesto")) == str(puesto_nuevo_target) and int(g["id"]) != juego_id),
                None
            )
            from src.services.ascensos_service import registrar_ascenso
            registrar_ascenso(
                tipo="juego",
                entidad_id=juego_id,
                nombre=juego_actual.get("nombre") or "Videojuego",
                imagen=juego_actual.get("imagen") or "default.png",
                puesto_anterior=puesto_ant,
                puesto_nuevo=puesto_nuevo_target,
                puntaje_anterior=puntos_ant,
                puntaje_nuevo=nuevos_puntos,
                detalles=f"{len(personajes)} personaje(s) promediados",
                desplazado_nombre=desplazado_juego_obj.get("nombre") if desplazado_juego_obj else None,
                desplazado_juego="",
                desplazado_imagen=desplazado_juego_obj.get("imagen") if desplazado_juego_obj else None,
                desplazado_id=desplazado_juego_obj.get("id") if desplazado_juego_obj else None,
            )
    except Exception as e_juego_rank:
        print(f"⚠️ Error al reorganizar o registrar ascenso del juego: {e_juego_rank}")

    return nuevos_puntos
