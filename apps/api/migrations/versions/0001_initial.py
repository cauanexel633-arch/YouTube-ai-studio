"""Initial studio schema."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
revision="0001_initial"; down_revision=None; branch_labels=None; depends_on=None
def upgrade():
    job_status=sa.Enum("queued","running","succeeded","failed",name="job_status")
    job_status.create(op.get_bind(),checkfirst=True)
    op.create_table("projects",sa.Column("id",postgresql.UUID(as_uuid=True),primary_key=True),sa.Column("name",sa.String(160),nullable=False),sa.Column("description",sa.Text()),sa.Column("target_age",sa.String(40),nullable=False),sa.Column("language",sa.String(12),nullable=False),sa.Column("style",sa.String(80),nullable=False),sa.Column("created_at",sa.DateTime(timezone=True),nullable=False))
    op.create_table("episodes",sa.Column("id",postgresql.UUID(as_uuid=True),primary_key=True),sa.Column("project_id",postgresql.UUID(as_uuid=True),sa.ForeignKey("projects.id",ondelete="CASCADE"),nullable=False),sa.Column("title",sa.String(200),nullable=False),sa.Column("premise",sa.Text(),nullable=False),sa.Column("target_minutes",sa.Integer(),nullable=False),sa.Column("status",sa.String(32),nullable=False),sa.Column("made_for_kids",sa.Boolean(),nullable=False),sa.Column("script",sa.JSON()),sa.Column("created_at",sa.DateTime(timezone=True),nullable=False))
    op.create_table("assets",sa.Column("id",postgresql.UUID(as_uuid=True),primary_key=True),sa.Column("project_id",postgresql.UUID(as_uuid=True),sa.ForeignKey("projects.id",ondelete="CASCADE"),nullable=False),sa.Column("kind",sa.String(40),nullable=False),sa.Column("name",sa.String(160),nullable=False),sa.Column("storage_uri",sa.Text(),nullable=False),sa.Column("metadata_json",sa.JSON(),nullable=False))
    op.create_table("jobs",sa.Column("id",postgresql.UUID(as_uuid=True),primary_key=True),sa.Column("episode_id",postgresql.UUID(as_uuid=True),sa.ForeignKey("episodes.id",ondelete="SET NULL")),sa.Column("kind",sa.String(60),nullable=False),sa.Column("status",job_status,nullable=False),sa.Column("payload",sa.JSON(),nullable=False),sa.Column("attempts",sa.Integer(),nullable=False),sa.Column("error",sa.Text()),sa.Column("created_at",sa.DateTime(timezone=True),nullable=False))
    op.create_table("youtube_channels",sa.Column("id",postgresql.UUID(as_uuid=True),primary_key=True),sa.Column("channel_title",sa.String(200),nullable=False),sa.Column("channel_id",sa.String(100),nullable=False,unique=True),sa.Column("encrypted_refresh_token",sa.Text()),sa.Column("connected_at",sa.DateTime(timezone=True),nullable=False))
def downgrade():
    for table in ["youtube_channels","jobs","assets","episodes","projects"]: op.drop_table(table)
    sa.Enum(name="job_status").drop(op.get_bind(),checkfirst=True)
