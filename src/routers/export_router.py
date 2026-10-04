from datetime import datetime
from fastapi import APIRouter, Response, HTTPException, status, UploadFile, File
from fastapi.responses import StreamingResponse
import io

from src.services.export_service import (
    exportar_csv_personajes,
    exportar_csv_juegos,
    exportar_csv_destacados,
    exportar_csv_correos,
    exportar_zip_completo,
)
from src.services.import_service import procesar_importacion_archivo

router = APIRouter(prefix="/exportar", tags=["Exportación"])


@router.get("/csv/{entidad}")
def descargar_csv_entidad(entidad: str):
    """
    Descarga el CSV con todos los registros de la entidad solicitada:
    'personajes', 'juegos', 'destacados', 'correos' o 'todo' (archivo ZIP con todos los CSVs).
    """
    entidad_normalizada = entidad.lower().strip()
    fecha_str = datetime.now().strftime("%Y%m%d_%H%M%S")

    if entidad_normalizada in ["personajes", "personaje"]:
        contenido = exportar_csv_personajes()
        filename = f"personajes_{fecha_str}.csv"
        # Codificamos con utf-8-sig para compatibilidad nativa con Microsoft Excel
        return Response(
            content=contenido.encode("utf-8-sig"),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )

    elif entidad_normalizada in ["juegos", "juego", "videojuegos"]:
        contenido = exportar_csv_juegos()
        filename = f"juegos_{fecha_str}.csv"
        return Response(
            content=contenido.encode("utf-8-sig"),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )

    elif entidad_normalizada in ["destacados", "destacado", "momentos"]:
        contenido = exportar_csv_destacados()
        filename = f"destacados_{fecha_str}.csv"
        return Response(
            content=contenido.encode("utf-8-sig"),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )

    elif entidad_normalizada in ["correos", "correo", "emails"]:
        contenido = exportar_csv_correos()
        filename = f"correos_{fecha_str}.csv"
        return Response(
            content=contenido.encode("utf-8-sig"),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )

    elif entidad_normalizada in ["todo", "zip", "completo", "database"]:
        zip_bytes = exportar_zip_completo()
        filename = f"aleha_backup_csv_{fecha_str}.zip"
        return Response(
            content=zip_bytes,
            media_type="application/zip",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )

    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Entidad no reconocida '{entidad}'. Opciones válidas: 'personajes', 'juegos', 'destacados', 'correos', 'todo'."
        )


@router.post("/importar", status_code=status.HTTP_200_OK)
async def importar_base_datos(archivo: UploadFile = File(...)):
    """
    Importa o actualiza registros desde un archivo .CSV o .ZIP mediante UPSERT inteligente en MySQL.
    """
    if not archivo or not archivo.filename:
        raise HTTPException(status_code=400, detail="No se proporcionó ningún archivo para importar.")

    ext = archivo.filename.lower()
    if not (ext.endswith(".csv") or ext.endswith(".zip")):
        raise HTTPException(status_code=400, detail="Solo se permiten archivos en formato .CSV o .ZIP.")

    contenido = await archivo.read()
    resultado = procesar_importacion_archivo(contenido, archivo.filename)
    if not resultado.get("success"):
        raise HTTPException(status_code=400, detail=resultado.get("mensaje", "Error en la importación."))

    return resultado
