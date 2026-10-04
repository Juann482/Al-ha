import os
import sys
import time
import subprocess
from pathlib import Path

# Extensiones de video compatibles para procesar
EXTENSIONES_ENTRADA = {
    ".ogv", ".ogg", ".webm", ".avi", ".mkv", ".mov", ".wmv", ".flv", ".mp4", ".m4v"
}

# Perfiles de Calidad y Compresión optimizados
PERFILES_CALIDAD = {
    "1": {
        "clave": "equilibrado",
        "nombre": "Equilibrado (Recomendado)",
        "desc": "Excelente calidad visual idéntica con compresión optimizada",
        "crf_mp4": "22",
        "crf_webm": "30",
        "preset": "medium"
    },
    "2": {
        "clave": "maxima",
        "nombre": "Máxima Calidad (Sin pérdida perceptible)",
        "desc": "Prioriza nitidez y detalle al 100% (archivos de mayor tamaño)",
        "crf_mp4": "18",
        "crf_webm": "24",
        "preset": "slow"
    },
    "3": {
        "clave": "ultraligero",
        "nombre": "Ultraligero (Máximo Ahorro de Espacio)",
        "desc": "Máxima compresión para enviar por web o reducir drásticamente el peso",
        "crf_mp4": "28",
        "crf_webm": "38",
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
        print("Instálalo manualmente con este comando en tu terminal:")
        print("    pip install imageio-ffmpeg\n")
        try:
            input("Presiona Enter para salir...")
        except Exception:
            pass
        sys.exit(1)


def formatear_tamano(bytes_cant):
    for unidad in ['B', 'KB', 'MB', 'GB']:
        if bytes_cant < 1024.0:
            return f"{bytes_cant:.2f} {unidad}"
        bytes_cant /= 1024.0
    return f"{bytes_cant:.2f} TB"


def tiene_audio(ffmpeg_exe, ruta_video):
    """Detecta si el archivo de video contiene al menos una pista de audio."""
    res = subprocess.run([ffmpeg_exe, "-i", str(ruta_video)], capture_output=True, text=True, errors="ignore")
    return "Audio:" in res.stderr


def generar_filtros_audio(velocidad: float) -> str:
    """
    Genera la cadena de filtros 'atempo' para FFmpeg.
    El filtro atempo acepta rangos de 0.5 a 2.0; si es mayor o menor, se encadenan filtros.
    """
    filtros = []
    temp = velocidad
    while temp > 2.0:
        filtros.append("atempo=2.0")
        temp /= 2.0
    while temp < 0.5:
        filtros.append("atempo=0.5")
        temp /= 0.5
    filtros.append(f"atempo={temp:.4f}")
    return ",".join(filtros)


def convertir_video(ffmpeg_exe, ruta_origen, formato_destino="mp4", velocidad=1.0, perfil=None, eliminar_original=False):
    ruta_origen = Path(ruta_origen).resolve()
    if perfil is None:
        perfil = PERFILES_CALIDAD["1"]

    # Si se cambia la velocidad, añadimos sufijo identificador (ej. _1.5x)
    if velocidad != 1.0:
        sufijo_vel = f"_{velocidad:g}x"
        ruta_destino = ruta_origen.with_name(f"{ruta_origen.stem}{sufijo_vel}.{formato_destino.lower()}")
    else:
        ruta_destino = ruta_origen.with_suffix(f".{formato_destino.lower()}")

    if ruta_origen == ruta_destino and velocidad == 1.0:
        print(f"  [OMITIDO] '{ruta_origen.name}' ya tiene formato .{formato_destino} y velocidad 1.0x")
        return False, 0, 0

    tam_original = ruta_origen.stat().st_size
    con_audio = tiene_audio(ffmpeg_exe, ruta_origen)

    # Armado del comando FFmpeg
    comando = [
        ffmpeg_exe, "-y",
        "-i", str(ruta_origen),
    ]

    # Filtro de video para velocidad (setpts)
    if velocidad != 1.0:
        factor_pts = 1.0 / velocidad
        comando.extend(["-filter:v", f"setpts={factor_pts:.6f}*PTS"])

    if formato_destino.lower() == "mp4":
        crf_val = perfil.get("crf_mp4", "22")
        preset_val = perfil.get("preset", "medium")
        comando.extend([
            "-c:v", "libx264",
            "-preset", preset_val,
            "-crf", crf_val,
            "-pix_fmt", "yuv420p",
        ])
        if con_audio:
            if velocidad != 1.0:
                filtro_audio = generar_filtros_audio(velocidad)
                comando.extend(["-filter:a", filtro_audio])
            comando.extend(["-c:a", "aac", "-b:a", "128k"])
        else:
            comando.append("-an")

        comando.extend(["-movflags", "+faststart", str(ruta_destino)])

    elif formato_destino.lower() == "webm":
        crf_val = perfil.get("crf_webm", "30")
        comando.extend([
            "-c:v", "libvpx-vp9",
            "-crf", crf_val,
            "-b:v", "0",
        ])
        if con_audio:
            if velocidad != 1.0:
                filtro_audio = generar_filtros_audio(velocidad)
                comando.extend(["-filter:a", filtro_audio])
            comando.extend(["-c:a", "libopus"])
        else:
            comando.append("-an")

        comando.append(str(ruta_destino))
    else:
        print(f"  [ERROR] Formato destino no soportado: {formato_destino}")
        return False, 0, 0

    proceso = subprocess.run(comando, capture_output=True, text=True)

    if proceso.returncode == 0 and ruta_destino.exists():
        tam_nuevo = ruta_destino.stat().st_size
        ahorro = (1 - (tam_nuevo / tam_original)) * 100 if tam_original > 0 else 0
        if ahorro > 0:
            ahorro_txt = f"-{ahorro:.1f}% más liviano"
        elif ahorro < 0:
            ahorro_txt = f"+{abs(ahorro):.1f}% de peso"
        else:
            ahorro_txt = "mismo peso"

        vel_txt = f" | {velocidad:g}x" if velocidad != 1.0 else ""
        print(f"  [OK] {ruta_origen.name} -> {ruta_destino.name} ({perfil['nombre']}{vel_txt})")
        print(f"       {formatear_tamano(tam_original)} -> {formatear_tamano(tam_nuevo)} ({ahorro_txt})")

        if eliminar_original and ruta_origen != ruta_destino:
            try:
                ruta_origen.unlink()
                print("       (Archivo original eliminado)")
            except Exception as e:
                print(f"       [AVISO] No se pudo borrar el original: {e}")

        return True, tam_original, tam_nuevo
    else:
        print(f"  [FALLO] No se pudo procesar '{ruta_origen.name}'")
        return False, 0, 0


def main():
    ffmpeg_exe = obtener_ejecutable_ffmpeg()
    primer_ciclo = True
    arg_inicial = sys.argv[1].strip('"').strip("'") if len(sys.argv) > 1 else None

    while True:
        print("=" * 70)
        print("   CONVERTIDOR UNIVERSAL DE VIDEOS • CONTROL DE VELOCIDAD & CALIDAD")
        print("          (MP4 / WebM  •  Cámara Rápida/Lenta  •  Perfiles CRF)")
        print("=" * 70)

        # 1. Solicitar ruta de entrada
        if primer_ciclo and arg_inicial:
            entrada = arg_inicial
        else:
            entrada = input("\nArrastra aquí un archivo o carpeta (o presiona Enter para usar la carpeta actual): ").strip('"').strip("'")
            if not entrada:
                entrada = os.getcwd()

        primer_ciclo = False

        ruta = Path(entrada).resolve()
        if not ruta.exists():
            print(f"[ERROR] La ruta no existe: {ruta}")
            opc_error = input("\n¿Deseas intentar con otra ruta? [S] Continuar / [N] Salir: ").strip().lower()
            if opc_error in ("n", "no", "salir", "exit"):
                break
            continue

        # 2. Elegir formato destino
        formato = input("\n1. ¿A qué formato deseas convertir? [1] MP4 (predeterminado) / [2] WebM: ").strip()
        formato_destino = "webm" if formato == "2" else "mp4"

        # 3. Elegir perfil de calidad / compresión
        print("\n2. ¿Qué perfil de calidad y compresión deseas?")
        for k, p in PERFILES_CALIDAD.items():
            marcador = " [Predeterminado]" if k == "1" else ""
            print(f"  [{k}] {p['nombre']}{marcador}")
            print(f"      {p['desc']}")
        cal_opt = input("Selecciona calidad [1-3] o presiona Enter para Equilibrado: ").strip()
        perfil = PERFILES_CALIDAD.get(cal_opt, PERFILES_CALIDAD["1"])

        # 4. Elegir velocidad de reproducción
        print("\n3. ¿Deseas cambiar la velocidad de reproducción?")
        print("  [1] Normal 1.0x (sin cambios) [Predeterminado]")
        print("  [2] Cámara rápida: 1.25x (+25% más rápido)")
        print("  [3] Cámara rápida: 1.5x  (+50% más rápido)")
        print("  [4] Cámara rápida: 2.0x  (doble de rápido)")
        print("  [5] Cámara lenta:  0.75x (25% más lento)")
        print("  [6] Cámara lenta:  0.5x  (mitad de velocidad)")
        print("  [7] Personalizada (escribir número exacto)")
        vel_opt = input("Selecciona una opción [1-7] o presiona Enter para 1.0x: ").strip()

        velocidad = 1.0
        if vel_opt == "2":
            velocidad = 1.25
        elif vel_opt == "3":
            velocidad = 1.5
        elif vel_opt == "4":
            velocidad = 2.0
        elif vel_opt == "5":
            velocidad = 0.75
        elif vel_opt == "6":
            velocidad = 0.5
        elif vel_opt == "7":
            val_custom = input("Escribe el multiplicador de velocidad (ej: 1.75, 0.8, 3.0): ").strip().replace(",", ".")
            try:
                velocidad = float(val_custom)
            except ValueError:
                print("  [AVISO] Valor no válido, usando 1.0x normal.")
                velocidad = 1.0
        elif vel_opt:
            try:
                velocidad = float(vel_opt.replace(",", "."))
            except ValueError:
                velocidad = 1.0

        if velocidad <= 0:
            velocidad = 1.0

        # 5. Preguntar si desea eliminar los archivos originales
        del_opt = input("\n4. ¿Deseas eliminar los archivos originales tras procesarlos? (s/N): ").strip().lower()
        eliminar_original = del_opt in ("s", "si", "yes", "y")

        # 6. Encontrar archivos
        if ruta.is_file():
            archivos = [ruta] if ruta.suffix.lower() in EXTENSIONES_ENTRADA else []
        else:
            if velocidad != 1.0:
                sufijo_evitar = f"_{velocidad:g}x"
                archivos = [
                    p for p in ruta.rglob("*")
                    if p.is_file() and p.suffix.lower() in EXTENSIONES_ENTRADA and not p.stem.endswith(sufijo_evitar)
                ]
            else:
                archivos = [
                    p for p in ruta.rglob("*")
                    if p.is_file() and p.suffix.lower() in EXTENSIONES_ENTRADA and p.suffix.lower() != f".{formato_destino}"
                ]

        if not archivos:
            print(f"\nNo se encontraron videos para procesar en: {ruta}")
            opc_vacio = input("\n¿Deseas probar con otra carpeta o video? [S] Continuar / [N] Salir: ").strip().lower()
            if opc_vacio in ("n", "no", "salir", "exit"):
                break
            continue

        print("\n" + "-" * 70)
        print(f"Iniciando procesamiento de {len(archivos)} video(s)...")
        print(f"Formato: .{formato_destino.upper()} | Calidad: {perfil['nombre']} | Velocidad: {velocidad:g}x")
        print("-" * 70 + "\n")

        inicio_tiempo = time.time()
        exitos = 0
        total_bytes_orig = 0
        total_bytes_nuevo = 0

        for idx, video in enumerate(archivos, start=1):
            print(f"[{idx}/{len(archivos)}] Procesando: {video.name}")
            ok, orig_sz, nuevo_sz = convertir_video(ffmpeg_exe, video, formato_destino, velocidad, perfil, eliminar_original)
            if ok:
                exitos += 1
                total_bytes_orig += orig_sz
                total_bytes_nuevo += nuevo_sz

        tiempo_transcurrido = time.time() - inicio_tiempo

        print("\n" + "=" * 70)
        print("                     RESUMEN FINAL")
        print("=" * 70)
        print(f"Videos procesados exitosamente: {exitos} de {len(archivos)}")
        print(f"Tiempo total: {tiempo_transcurrido:.1f} segundos")
        if total_bytes_orig > 0:
            ahorro_global = (1 - (total_bytes_nuevo / total_bytes_orig)) * 100
            ahorro_txt = f"{ahorro_global:.1f}%" if ahorro_global > 0 else f"+{abs(ahorro_global):.1f}%"
            print(f"Tamaño inicial: {formatear_tamano(total_bytes_orig)}")
            print(f"Tamaño final:   {formatear_tamano(total_bytes_nuevo)} (Balance: {ahorro_txt})")
        print("=" * 70)

        # Menú de Continuar o Salir
        print("\n¿Qué deseas hacer ahora?")
        print("  [1] Continuar (procesar otros videos o carpeta)")
        print("  [2] Salir")
        opc_fin = input("Selecciona [1] para Continuar o presiona Enter para Salir: ").strip()
        if opc_fin != "1" and opc_fin.lower() not in ("c", "continuar", "s", "si"):
            print("\n¡Sesión finalizada con éxito!")
            break
        print("\n" + ("#" * 70) + "\n")


if __name__ == "__main__":
    try:
        main()
    except (KeyboardInterrupt, EOFError):
        print("\n\nOperación cancelada por el usuario.")
