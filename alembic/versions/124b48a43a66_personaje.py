"""personaje

Revision ID: 124b48a43a66
Revises: 89be084ff916
Create Date: 2026-09-02 21:27:48.937921

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '124b48a43a66'
down_revision: Union[str, Sequence[str], None] = '89be084ff916'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'personaje',
        sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('cabello', sa.String(50), nullable=False),
        sa.Column('caracteristica', sa.String(255), nullable=False),
        sa.Column('cuerpo', sa.String(50), nullable=False),
        sa.Column('imagen', sa.String(255), nullable=False),
        sa.Column('nombre', sa.String(100), nullable=False),
        sa.Column('piel', sa.String(50), nullable=False),
        sa.Column('puesto', sa.Integer(), unique=True, nullable=False),
        sa.Column('sex', sa.String(20), nullable=False),
        sa.Column('tamCulo', sa.String(50), nullable=False),
        sa.Column('tamTetas', sa.String(50), nullable=False),
        sa.Column('tamano', sa.String(50), nullable=False),
        sa.Column('total', sa.Float(), nullable=False),
        sa.Column('valor1', sa.Integer(), nullable=False),
        sa.Column('valor2', sa.Integer(), nullable=False),
        sa.Column('valor3', sa.Integer(), nullable=False),
        sa.Column('juego_id', sa.Integer(), sa.ForeignKey('juegos.id'), nullable=False),
        mysql_engine='InnoDB',
        mysql_charset='utf8mb4',
        mysql_collate='utf8mb4_unicode_ci'
    )


def downgrade() -> None:
    op.drop_table('personaje')
