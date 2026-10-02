import os
from contextlib import contextmanager
from dbutils.pooled_db import PooledDB
import pymysql
from dotenv import load_dotenv

load_dotenv()

db_host = os.getenv("DB_HOST", "127.0.0.1")
if db_host.lower() == "localhost":
    db_host = "127.0.0.1"

POOL = PooledDB(
    creator=pymysql,
    maxconnections=15,
    mincached=2, 
    host=db_host,
    port=int(os.getenv("DB_PORT", 3306)),
    user=os.getenv("DB_USER"),
    password=os.getenv("DB_PASSWORD"),
    database=os.getenv("DB_NAME"),
    cursorclass=pymysql.cursors.DictCursor,
    charset="utf8mb4",
    collation="utf8mb4_unicode_ci",
    autocommit=False,
    blocking=True,  # Si el pool se llena, las nuevas peticiones esperan un instante en vez de fallar
    ping=7,  # Verifica que la conexión esté viva antes de usarla
)

@contextmanager
def GET_DB_CONNECTION():

    conexion = POOL.connection()
    try:
        yield conexion
    except Exception as e:
        conexion.rollback()
        print(f"[DB ERROR] Error en conexion a base de datos: {e}")
        raise e
    finally:
        conexion.close() 