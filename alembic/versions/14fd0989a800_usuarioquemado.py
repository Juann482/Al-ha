"""usuarioQuemado

Revision ID: 14fd0989a800
Revises: 0e18b814d3f1
Create Date: 2026-09-03 21:20:24.379548

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.sql import table, column


# revision identifiers, used by Alembic.
revision: str = '14fd0989a800'
down_revision: Union[str, Sequence[str], None] = '0e18b814d3f1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Hash bcrypt generado para la contraseña '20022704'
PASSWORD_HASH = "$2b$12$RFml6WI1HqdaO3x4RYHtnOaBVH9rSYev7G4LRdvO1Q/NyIOZueuZm"


def upgrade() -> None:
    # 1. Insertar en la tabla 'usuario'
    usuario_table = table(
        'usuario',
        column('nombre', sa.String),
        column('email', sa.String),
        column('password', sa.String)
    )

    op.bulk_insert(
        usuario_table,
        [
            {
                'nombre': 'anonimo',
                'email': 'priv@gmail.com',
                'password': PASSWORD_HASH,
            }
        ]
    )

    # 2. Insertar también en la tabla 'correo' (para soportar la FK juegos.correo_id)
    correo_table = table(
        'correo',
        column('nombre', sa.String),
        column('email', sa.String),
        column('contraseña', sa.String)
    )

    op.bulk_insert(
        correo_table,
        [
            {
                'nombre': 'anonimo',
                'email': 'priv@gmail.com',
                'contraseña': PASSWORD_HASH,
            }
        ]
    )


def downgrade() -> None:
    op.execute("DELETE FROM usuario WHERE email = 'priv@gmail.com'")
    op.execute("DELETE FROM correo WHERE email = 'priv@gmail.com'")
