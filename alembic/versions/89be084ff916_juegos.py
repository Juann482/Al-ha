"""juegos

Revision ID: 89be084ff916
Revises: 
Create Date: 2026-09-02 20:48:57.466720

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '89be084ff916'
down_revision: Union[str, Sequence[str], None] = 'c18cf1c82a2f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'juegos', 
        sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('puesto', sa.String(50), nullable=False),
        sa.Column('calificacion', sa.Float, nullable=False),
        sa.Column('nombre', sa.String(50), nullable=False),
        sa.Column('enlaceAlbum', sa.VARCHAR(200), nullable=False),
        sa.Column('enlaceDrive', sa.VARCHAR(200), nullable=False),
        sa.Column('imagen', sa.VARCHAR(200), nullable=False),
        sa.Column('correo_id', sa.Integer(), sa.ForeignKey('correo.id'), nullable=False),
        sa.Column('vJugados', sa.Integer(), nullable=False),
        sa.Column('fechaRegistro', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        mysql_engine='InnoDB',
        mysql_charset='utf8mb4',
        mysql_collate='utf8mb4_unicode_ci'
    )

def downgrade() -> None:
    op.drop_table('juegos')
