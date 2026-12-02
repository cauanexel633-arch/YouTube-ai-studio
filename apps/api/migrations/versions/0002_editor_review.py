"""Add reusable characters and explicit episode approval records."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import Uuid
revision="0002_editor_review"; down_revision="0001_initial"; branch_labels=None; depends_on=None

def upgrade():
    op.create_table("characters",
        sa.Column("id",Uuid(as_uuid=True),primary_key=True),
        sa.Column("project_id",Uuid(as_uuid=True),sa.ForeignKey("projects.id",ondelete="CASCADE"),nullable=False),
        sa.Column("name",sa.String(120),nullable=False),sa.Column("description",sa.Text(),nullable=False),
        sa.Column("rig_json",sa.JSON(),nullable=False),sa.Column("artwork_uri",sa.Text()),
        sa.Column("rights_status",sa.String(40),nullable=False),sa.Column("created_at",sa.DateTime(timezone=True),nullable=False))
    op.create_table("episode_reviews",
        sa.Column("id",Uuid(as_uuid=True),primary_key=True),
        sa.Column("episode_id",Uuid(as_uuid=True),sa.ForeignKey("episodes.id",ondelete="CASCADE"),nullable=False,unique=True),
        sa.Column("passed",sa.Boolean(),nullable=False),sa.Column("checks",sa.JSON(),nullable=False),
        sa.Column("missing",sa.JSON(),nullable=False),sa.Column("rights_evidence",sa.JSON(),nullable=False),
        sa.Column("reviewer",sa.String(160),nullable=False),sa.Column("approved_at",sa.DateTime(timezone=True)),
        sa.Column("created_at",sa.DateTime(timezone=True),nullable=False))

def downgrade():
    op.drop_table("episode_reviews")
    op.drop_table("characters")
