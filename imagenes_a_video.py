import os
import sys
import re
import tempfile
import subprocess
from pathlib import Path
from typing import List, Dict

# Extensiones de imagen soportadas
EXTENSIONES_IMAGEN = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tiff"}

# Perfiles de Calidad H.264 / VP9
PERFILES_CALIDAD = {
    "1": {
        "clave": "equilibrado",
        "nombre": "Equilibrado (Recomendado)",
        "desc": "Excelente nitidez con compresión optimizada",
        "crf_mp4": "20",
        "crf_webm": "28",
        "preset": "medium"
    },
    "2": {
        "clave": "maxima",
        "nombre": "Máxima Calidad (Sin pérdida perceptible)",
        "desc": "Prioriza calidad al 100% idéntica a las imágenes originales",
        "crf_mp4": "16",
        "crf_webm": "22",
        "preset": "slow"
    },
    "3": {
        "clave": "ligero",
        "nombre": "Ultraligero (Ahorro de espacio)",
        "desc": "Mayor compresión para web o envíos rápidos",
        "crf_mp4": "26",
        "crf_webm": "35",
        "preset": "faster"
    }
}


def obtener_ejecutable_ffmpeg():
    """Busca ffmpeg a través de imageio-ffmpeg o en el PATH del sistema."""
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        pass

    import shutil
    ffmpeg_sys = shutil.which("ffmpeg")
    if ffmpeg_sys:
        return ffmpeg_sys

    print("\n[INFO] FFmpeg no encontrado. Instalando imageio-ffmpeg automáticamente...")
    try:
        subprocess.check_call([sys.executable, "-m", "pip", "install", "imageio-ffmpeg"])
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as e:
        print(f"\n[ERROR] No se pudo instalar imageio-ffmpeg automáticamente: {e}")
        print("Instálalo manualmente ejecutando: pip install imageio-ffmpeg\n")
        try:
            input("Presiona Enter para salir...")
        except Exception:
            pass
        sys.exit(1)


def clave_orden_natural(ruta_archivo: Path):
    """
    Permite ordenar nombres como 'a_00', 'a_01', 'a_10' o 'frame_1', 'frame_2', 'frame_10'
    de forma numérica natural correcta.
    """
    nombre = ruta_archivo.stem.lower()
    return [int(texto) if texto.isdigit() else texto for texto in re.split(r'(\d+)', nombre)]


def obtener_prefijo_secuencia(nombre: str) -> str:
    """Extrae el prefijo textual antes de los números finales (ej: 'a_00' -> 'a_', 'frame01' -> 'frame')."""
    m = re.match(r'^(.*?)(\d+)$', nombre)
    if m:
        return m.group(1)
    return ""


def agrupar_imagenes_por_secuencia(archivos: List[Path]) -> Dict[str, List[Path]]:
    """
    Agrupa los archivos de imagen por prefijo común si existen varias secuencias
    en una misma carpeta (por ejemplo: 'a_00', 'a_01' y 'b_00', 'b_01').
    """
    grupos: Dict[str, List[Path]] = {}
    for arch in archivos:
        prefijo = obtener_prefijo_secuencia(arch.stem)
        grupos.setdefault(prefijo, []).append(arch)

    for pref in grupos:
        grupos[pref].sort(key=clave_orden_natural)
    return grupos


def formatear_tamano(bytes_cant):
    for unidad in ['B', 'KB', 'MB', 'GB']:
        if bytes_cant < 1024.0:
            return f"{bytes_cant:.2f} {unidad}"
        bytes_cant /= 1024.0
    return f"{bytes_cant:.2f} TB"


def crear_video_desde_secuencia(
    ffmpeg_exe: str,
    imagenes: List[Path],
    ruta_salida: Path,
    fps: float,
    formato_destino: str = "mp4",
    perfil: dict = None,
    hacer_boomerang: bool = False
) -> bool:
    """
    Genera un video a partir de una lista ordenada de imágenes usando FFmpeg concat demuxer.
    """
    if not imagenes:
        return False

    if perfil is None:
        perfil = PERFILES_CALIDAD["1"]

    lista_final = list(imagenes)
    if hacer_boomerang and len(imagenes) > 2:
        # Añade la secuencia en reversa (sin duplicar el primer y último frame)
        lista_final += imagenes[-2:0:-1]

    duracion_frame = 1.0 / max(fps, 0.1)

    # Crear archivo de texto para concat demuxer
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", suffix=".txt", delete=False) as tf:
        ruta_txt = tf.name
        for img in lista_final:
            ruta_posix = img.resolve().as_posix()
            tf.write(f"file '{ruta_posix}'\n")
            tf.write(f"duration {duracion_frame:.6f}\n")
        # El concat demuxer requiere repetir el último frame para que tenga duración
        ultimo_posix = lista_final[-1].resolve().as_posix()
        tf.write(f"file '{ultimo_posix}'\n")

    comando = [
        ffmpeg_exe, "-y",
        "-f", "concat",
        "-safe", "0",
        "-i", ruta_txt,
        # Filtro para asegurar dimensiones pares (ancho y alto pares requeridos por H.264/yuv420p)
        "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2"
    ]

    if formato_destino.lower() == "mp4":
        crf_val = perfil.get("crf_mp4", "20")
        preset_val = perfil.get("preset", "medium")
        comando.extend([
            "-c:v", "libx264",
            "-preset", preset_val,
            "-crf", crf_val,
            "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            str(ruta_salida)
        ])
    else:  # webm
        crf_val = perfil.get("crf_webm", "28")
        comando.extend([
            "-c:v", "libvpx-vp9",
            "-crf", crf_val,
            "-b:v", "0",
            "-pix_fmt", "yuva420p",
            str(ruta_salida)
        ])

    try:
        proceso = subprocess.run(comando, capture_output=True, text=True)
        if proceso.returncode == 0 and ruta_salida.exists():
            return True
        else:
            print(f"[FFMPEG ERROR] {proceso.stderr[:400]}")
            return False
    finally:
        try:
            if os.path.exists(ruta_txt):
                os.remove(ruta_txt)
        except Exception:
            pass


def procesar_carpeta(
    ffmpeg_exe: str,
    carpeta: Path,
    modo_tiempo: str,
    valor_tiempo: float,
    formato_destino: str,
    perfil: dict,
    hacer_boomerang: bool,
    eliminar_imagenes: bool
):
    archivos = [p for p in carpeta.iterdir() if p.is_file() and p.suffix.lower() in EXTENSIONES_IMAGEN]
    if not archivos:
        return 0, 0

    grupos = agrupar_imagenes_por_secuencia(archivos)
    videos_creados = 0

    for prefijo, lista_imgs in grupos.items():
        if len(lista_imgs) < 2:
            continue

        total_imgs = len(lista_imgs)
        # Calcular FPS y duración según el modo elegido
        if modo_tiempo == "auto_fps":
            # Fluidez perfecta uniforme (por defecto 24 FPS estándar)
            fps_calculado = max(valor_tiempo, 1.0)
            duracion_deseada = total_imgs / fps_calculado
        elif modo_tiempo == "auto_rango_2_3s":
            # Duración adaptativa según cantidad de imágenes para rondar entre 2 y 3 segundos
            if total_imgs <= 32:
                # Ej: 30 imgs -> 1.5 s (20 fps)
                duracion_deseada = max(1.2, total_imgs / 20.0)
            elif total_imgs <= 52:
                # Ej: 48 imgs -> 2.0 s (24 fps)
                duracion_deseada = 2.0
            elif total_imgs <= 72:
                # Ej: 60 imgs -> 2.5 s, 72 imgs -> 3.0 s
                duracion_deseada = min(3.0, total_imgs / 24.0)
            else:
                # Más de 72 imgs -> a 24 fps
                duracion_deseada = total_imgs / 24.0
            fps_calculado = total_imgs / duracion_deseada
        elif modo_tiempo == "duracion":
            duracion_deseada = max(valor_tiempo, 0.1)
            fps_calculado = total_imgs / duracion_deseada
        else:  # fps manual
            fps_calculado = max(valor_tiempo, 1.0)
            duracion_deseada = total_imgs / fps_calculado

        # Nombre del video de salida
        nombre_base = prefijo.rstrip("_ -") if prefijo.strip("_ -") else carpeta.name
        if not nombre_base or nombre_base == ".":
            nombre_base = "video_secuencia"

        ruta_video = carpeta / f"{nombre_base}.{formato_destino}"
        contador = 1
        while ruta_video.exists():
            ruta_video = carpeta / f"{nombre_base}_{contador}.{formato_destino}"
            contador += 1

        print(f"\n  ▶ Procesando secuencia: {len(lista_imgs)} imágenes ({lista_imgs[0].name} ... {lista_imgs[-1].name})")
        print(f"    Duración estimada: {duracion_deseada:.2f} s  |  Velocidad: {fps_calculado:.2f} FPS")

        ok = crear_video_desde_secuencia(
            ffmpeg_exe=ffmpeg_exe,
            imagenes=lista_imgs,
            ruta_salida=ruta_video,
            fps=fps_calculado,
            formato_destino=formato_destino,
            perfil=perfil,
            hacer_boomerang=hacer_boomerang
        )

        if ok:
            tam_v = ruta_video.stat().st_size
            print(f"    ✔ Video generado con éxito: {ruta_video.name} ({formatear_tamano(tam_v)})")
            videos_creados += 1

            if eliminar_imagenes:
                eliminadas = 0
                for img in lista_imgs:
                    try:
                        img.unlink()
                        eliminadas += 1
                    except Exception:
                        pass
                print(f"    (Se eliminaron {eliminadas} imágenes originales)")
        else:
            print(f"    ✖ Error al generar video para la secuencia '{prefijo}'")

    return videos_creados, len(archivos)


def main():
    ffmpeg_exe = obtener_ejecutable_ffmpeg()
    primer_ciclo = True
    arg_inicial = sys.argv[1].strip('"').strip("'") if len(sys.argv) > 1 else None

    while True:
        print("=" * 72)
        print("     CONVERTIDOR DE SECUENCIAS DE IMÁGENES A VIDEO • ALÉHA")
        print("          (Orden Natural  •  FPS / Duración  •  MP4 / WebM)")
        print("=" * 72)

        if primer_ciclo and arg_inicial:
            entrada = arg_inicial
        else:
            entrada = input("\nArrastra aquí la carpeta con las imágenes (o presiona Enter para usar la carpeta actual): ").strip('"').strip("'")
            if not entrada:
                entrada = os.getcwd()

        primer_ciclo = False

        ruta = Path(entrada).resolve()
        if not ruta.exists():
            print(f"[ERROR] La ruta no existe: {ruta}")
            opc = input("\n¿Intentar con otra ruta? [S] Sí / [N] Salir: ").strip().lower()
            if opc in ("n", "no", "salir", "exit"):
                break
            continue

        if ruta.is_file():
            carpeta_trabajo = ruta.parent
        else:
            carpeta_trabajo = ruta

        # Verificar si hay imágenes directamente o en subcarpetas
        imgs_directas = [p for p in carpeta_trabajo.iterdir() if p.is_file() and p.suffix.lower() in EXTENSIONES_IMAGEN]
        subcarpetas = [d for d in carpeta_trabajo.iterdir() if d.is_dir() and not d.name.startswith(".")]

        carpetas_a_procesar: List[Path] = []
        if imgs_directas:
            carpetas_a_procesar.append(carpeta_trabajo)
        elif subcarpetas:
            sub_con_imgs = [d for d in subcarpetas if any(p.suffix.lower() in EXTENSIONES_IMAGEN for p in d.iterdir() if p.is_file())]
            if sub_con_imgs:
                print(f"\nSe encontraron {len(sub_con_imgs)} subcarpetas con secuencias de imágenes.")
                opc_sub = input("¿Deseas procesar todas las subcarpetas automáticamente? [S] Sí / [N] No: ").strip().lower()
                if opc_sub not in ("n", "no"):
                    carpetas_a_procesar.extend(sub_con_imgs)
                else:
                    carpetas_a_procesar.append(carpeta_trabajo)

        if not carpetas_a_procesar:
            print(f"\n[AVISO] No se encontraron imágenes ({', '.join(EXTENSIONES_IMAGEN)}) en: {carpeta_trabajo}")
            opc = input("\n¿Intentar con otra carpeta? [S] Sí / [N] Salir: ").strip().lower()
            if opc in ("n", "no", "salir", "exit"):
                break
            continue

        # 1. Configuración de Tiempo (Automático según cantidad o Manual)
        print("\n1. ¿Cómo deseas calcular la velocidad y duración de cada video?")
        print("  [1] Automático según cantidad a 24 FPS (48 imgs = 2.0 s) [Predeterminado]")
        print("      • 24 imgs = 1.0 s  |  30 imgs = 1.25 s  |  48 imgs = 2.0 s  |  72 imgs = 3.0 s")
        print("      (Fluidez cinematográfica clásica; 48 imágenes duran exactamente 2.0 segundos)")
        print("  [2] Automático a 30 FPS rápido (Video estándar, 48 imágenes = 1.6 s)")
        print("  [3] Fijar duración exacta manual (ej: obligar a que todos duren un tiempo específico)")
        print("  [4] Fijar FPS manual personalizado (ej: 60 fps, 20 fps, 15 fps)")
        opc_modo = input("Selecciona [1-4] o presiona Enter para Automático (48 imgs = 2.0 s): ").strip()

        if opc_modo == "2":
            modo_tiempo = "auto_fps"
            valor_tiempo = 30.0
            print("  -> Modo: 30 FPS rápido (48 imágenes = 1.60 s)")
        elif opc_modo == "3":
            modo_tiempo = "duracion"
            dur_str = input("Ingresa la duración fija en segundos (ej: 2.0, 2.5) [Enter = 2.0 s]: ").strip().replace(",", ".")
            try:
                valor_tiempo = float(dur_str) if dur_str else 2.0
            except ValueError:
                valor_tiempo = 2.0
            print(f"  -> Duración fija manual: {valor_tiempo:.2f} segundos")
        elif opc_modo == "4":
            modo_tiempo = "fps"
            fps_str = input("Ingresa los FPS manuales (ej: 60, 24) [Enter = 24 FPS]: ").strip().replace(",", ".")
            try:
                valor_tiempo = float(fps_str) if fps_str else 24.0
            except ValueError:
                valor_tiempo = 24.0
            print(f"  -> FPS manual: {valor_tiempo:.1f} FPS")
        else:  # Opción 1 o Enter directo
            modo_tiempo = "auto_fps"
            valor_tiempo = 24.0
            print("  -> Modo: Automático 24 FPS (48 imágenes = 2.00 s / 24 imágenes = 1.00 s)")

        # 2. Formato de salida
        formato = input("\n2. ¿Formato de video deseado? [1] MP4 (Recomendado) / [2] WebM: ").strip()
        formato_destino = "webm" if formato == "2" else "mp4"

        # 3. Perfil de Calidad
        print("\n3. ¿Qué perfil de calidad deseas?")
        for k, p in PERFILES_CALIDAD.items():
            marcador = " [Predeterminado]" if k == "1" else ""
            print(f"  [{k}] {p['nombre']}{marcador} - {p['desc']}")
        cal_opt = input("Selecciona [1-3] o presiona Enter para Equilibrado: ").strip()
        perfil = PERFILES_CALIDAD.get(cal_opt, PERFILES_CALIDAD["1"])

        # 4. Efecto Boomerang / Ping-pong opcional
        boom_opt = input("\n4. ¿Crear animación en bucle tipo 'Boomerang' (ida y vuelta)? (s/N): ").strip().lower()
        hacer_boomerang = boom_opt in ("s", "si", "yes", "y")

        # 5. Eliminar imágenes originales
        del_opt = input("\n5. ¿Deseas eliminar las imágenes originales tras crear el video? (s/N): ").strip().lower()
        eliminar_original = del_opt in ("s", "si", "yes", "y")

        # Procesar
        print("\n" + "-" * 72)
        total_vids = 0
        for c in carpetas_a_procesar:
            vids, _ = procesar_carpeta(
                ffmpeg_exe=ffmpeg_exe,
                carpeta=c,
                modo_tiempo=modo_tiempo,
                valor_tiempo=valor_tiempo,
                formato_destino=formato_destino,
                perfil=perfil,
                hacer_boomerang=hacer_boomerang,
                eliminar_imagenes=eliminar_original
            )
            total_vids += vids

        print("-" * 72)
        print(f"\n✨ ¡Proceso completado! Total de videos generados: {total_vids}\n")

        otro = input("¿Deseas convertir otra carpeta de imágenes? [S] Sí / [N] Salir: ").strip().lower()
        if otro in ("n", "no", "salir", "exit"):
            break


if __name__ == "__main__":
    main()
