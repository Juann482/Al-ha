import os
import time
import hmac
from typing import Optional, Dict, Tuple, Any
from datetime import datetime, timedelta, timezone
import bcrypt
import jwt

# ------------------------------------------------------------------------------
import secrets

# ------------------------------------------------------------------------------
# 1. Configuración de Clave Secreta y Constantes de Sesión
# ------------------------------------------------------------------------------
# Clave criptográfica base
_BASE_SECRET_KEY = os.getenv(
    "SECRET_KEY",
    "aleha_security_super_secret_jwt_key_2026_x89a42f7c001899e4b7891234567890abcdef"
)
# Salt efímero generado dinámicamente en cada arranque del servidor.
# Esto garantiza que al reiniciar o volver a ejecutar el proyecto, cualquier sesión previa
# quede automáticamente invalidada e inaccesible para terceros con acceso a la PC.
_INSTANCE_SALT = secrets.token_hex(16)
SECRET_KEY = f"{_BASE_SECRET_KEY}:{_INSTANCE_SALT}"

ALGORITHM = "HS256"
SESSION_COOKIE_NAME = "aleha_session"
DEFAULT_EXPIRE_MINUTES = 60 * 8         # 8 horas de sesión activa
REMEMBER_EXPIRE_MINUTES = 60 * 8        # Sesión estricta por ejecución

# Hash constante precalculado para mitigar ataques de temporización (timing attacks)
# cuando se consulta por un correo no registrado en la base de datos
_DUMMY_BCRYPT_HASH = bcrypt.hashpw(b"dummy_timing_protection_probe", bcrypt.gensalt(rounds=12)).decode("utf-8")


# ------------------------------------------------------------------------------
# 2. Hashing, Verificación y Migración Transparente de Contraseñas
# ------------------------------------------------------------------------------
def is_bcrypt_hash(hash_str: str) -> bool:
    """
    Comprueba si una cadena posee el formato estándar de un hash bcrypt ($2a$, $2b$, $2y$).
    """
    if not hash_str or not isinstance(hash_str, str):
        return False
    return hash_str.startswith(("$2b$", "$2a$", "$2y$")) and len(hash_str) >= 59


def hash_password(password: str) -> str:
    """
    Genera un hash seguro y robusto usando bcrypt con factor de costo 12.
    """
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verifica la contraseña recibida contra el valor almacenado.
    - Si es bcrypt, valida mediante bcrypt.checkpw.
    - Si proviene de datos legados en texto plano, valida en tiempo constante (hmac.compare_digest).
    """
    if not plain_password or not hashed_password:
        return False

    try:
        if is_bcrypt_hash(hashed_password):
            return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
        else:
            # Compatibilidad segura para contraseñas legadas
            return hmac.compare_digest(plain_password, hashed_password)
    except Exception:
        return False


def needs_rehash(hashed_password: str) -> bool:
    """
    Determina si la contraseña almacenada requiere ser re-hasheada con bcrypt
    (por ejemplo, si estaba en texto plano o en un formato anterior).
    """
    return not is_bcrypt_hash(hashed_password)


def dummy_verify() -> None:
    """
    Simula una verificación bcrypt en tiempo similar a una petición normal
    para evitar que atacantes descubran qué correos existen en el sistema (user enumeration).
    """
    try:
        bcrypt.checkpw(b"dummy_timing_protection_probe", _DUMMY_BCRYPT_HASH.encode("utf-8"))
    except Exception:
        pass


# ------------------------------------------------------------------------------
# 3. Generación y Validación de Tokens JWT de Sesión
# ------------------------------------------------------------------------------
def create_access_token(
    data: Dict[str, Any],
    expires_delta: Optional[timedelta] = None,
    remember: bool = False
) -> str:
    """
    Crea un token JWT firmado criptográficamente que contiene la identidad del usuario
    y fecha de caducidad.
    """
    to_encode = data.copy()
    now_utc = datetime.now(timezone.utc)

    if expires_delta:
        expire = now_utc + expires_delta
    elif remember:
        expire = now_utc + timedelta(minutes=REMEMBER_EXPIRE_MINUTES)
    else:
        expire = now_utc + timedelta(minutes=DEFAULT_EXPIRE_MINUTES)

    to_encode.update({
        "exp": expire,
        "iat": now_utc,
    })

    if "sub" in to_encode:
        to_encode["sub"] = str(to_encode["sub"])

    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    """
    Valida la firma y tiempo de expiración del token JWT.
    Retorna el payload decodificado o None si es inválido o ha expirado.
    """
    if not token or not isinstance(token, str):
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError):
        return None
    except Exception:
        return None


# ------------------------------------------------------------------------------
# 4. Protección contra Ataques de Fuerza Bruta (Rate Limiting en Memoria)
# ------------------------------------------------------------------------------
_LOGIN_ATTEMPTS: Dict[str, Dict[str, Any]] = {}
MAX_LOGIN_ATTEMPTS = 5
LOCKOUT_TIME_SECONDS = 300  # 5 minutos de bloqueo tras superar el límite


def _cleanup_old_attempts() -> None:
    """Elimina registros antiguos para mantener el uso de memoria bajo control."""
    now = time.time()
    stale_keys = [
        k for k, v in _LOGIN_ATTEMPTS.items()
        if now - v.get("last_attempt", 0) > 3600 and now >= v.get("lockout_until", 0)
    ]
    for k in stale_keys:
        _LOGIN_ATTEMPTS.pop(k, None)


def check_login_rate_limit(identifier: str) -> Tuple[bool, int]:
    """
    Consulta si un identificador (IP o IP+correo) se encuentra temporalmente bloqueado.
    Retorna: (is_blocked: bool, remaining_seconds: int)
    """
    _cleanup_old_attempts()
    now = time.time()
    record = _LOGIN_ATTEMPTS.get(identifier)
    if not record:
        return False, 0

    lockout_until = record.get("lockout_until", 0)
    if now < lockout_until:
        return True, int(lockout_until - now)

    # Si ya transcurrió el tiempo de bloqueo, limpiar el registro
    if lockout_until > 0 and now >= lockout_until:
        record["attempts"] = 0
        record["lockout_until"] = 0

    return False, 0


def record_failed_login(identifier: str) -> Tuple[bool, int]:
    """
    Registra un intento de acceso no exitoso e impone bloqueo temporal si se excede el umbral.
    Retorna: (is_blocked: bool, remaining_seconds: int)
    """
    _cleanup_old_attempts()
    now = time.time()
    record = _LOGIN_ATTEMPTS.setdefault(
        identifier,
        {"attempts": 0, "lockout_until": 0, "last_attempt": now}
    )
    record["last_attempt"] = now
    record["attempts"] += 1

    if record["attempts"] >= MAX_LOGIN_ATTEMPTS:
        record["lockout_until"] = now + LOCKOUT_TIME_SECONDS
        return True, LOCKOUT_TIME_SECONDS

    return False, 0


def reset_login_attempts(identifier: str) -> None:
    """
    Limpia los intentos fallidos una vez que el usuario se autentica con éxito.
    """
    _LOGIN_ATTEMPTS.pop(identifier, None)
