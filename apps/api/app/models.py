import enum, uuid
from datetime import datetime, timezone
from sqlalchemy import String, Text, DateTime, ForeignKey, Enum, JSON, Boolean, Integer, Uuid
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

class Base(DeclarativeBase): pass
class JobStatus(str, enum.Enum):
    queued="queued"; running="running"; succeeded="succeeded"; failed="failed"

class Project(Base):
    __tablename__="projects"
    id: Mapped[uuid.UUID]=mapped_column(Uuid(as_uuid=True),primary_key=True,default=uuid.uuid4)
    name: Mapped[str]=mapped_column(String(160)); description: Mapped[str|None]=mapped_column(Text,nullable=True)
    target_age: Mapped[str]=mapped_column(String(40),default="all_children"); language: Mapped[str]=mapped_column(String(12),default="pt-BR")
    style: Mapped[str]=mapped_column(String(80),default="2d_cartoon")
    created_at: Mapped[datetime]=mapped_column(DateTime(timezone=True),default=lambda:datetime.now(timezone.utc))

class Episode(Base):
    __tablename__="episodes"
    id: Mapped[uuid.UUID]=mapped_column(Uuid(as_uuid=True),primary_key=True,default=uuid.uuid4)
    project_id: Mapped[uuid.UUID]=mapped_column(ForeignKey("projects.id",ondelete="CASCADE"))
    title: Mapped[str]=mapped_column(String(200)); premise: Mapped[str]=mapped_column(Text)
    target_minutes: Mapped[int]=mapped_column(Integer,default=25); status: Mapped[str]=mapped_column(String(32),default="draft")
    made_for_kids: Mapped[bool]=mapped_column(Boolean,default=True); script: Mapped[dict|None]=mapped_column(JSON,nullable=True)
    created_at: Mapped[datetime]=mapped_column(DateTime(timezone=True),default=lambda:datetime.now(timezone.utc))

class Asset(Base):
    __tablename__="assets"
    id: Mapped[uuid.UUID]=mapped_column(Uuid(as_uuid=True),primary_key=True,default=uuid.uuid4)
    project_id: Mapped[uuid.UUID]=mapped_column(ForeignKey("projects.id",ondelete="CASCADE"))
    kind: Mapped[str]=mapped_column(String(40)); name: Mapped[str]=mapped_column(String(160)); storage_uri: Mapped[str]=mapped_column(Text)
    metadata_json: Mapped[dict]=mapped_column(JSON,default=dict)

class Character(Base):
    __tablename__="characters"
    id: Mapped[uuid.UUID]=mapped_column(Uuid(as_uuid=True),primary_key=True,default=uuid.uuid4)
    project_id: Mapped[uuid.UUID]=mapped_column(ForeignKey("projects.id",ondelete="CASCADE"))
    name: Mapped[str]=mapped_column(String(120)); description: Mapped[str]=mapped_column(Text,default="")
    rig_json: Mapped[dict]=mapped_column(JSON,default=dict); artwork_uri: Mapped[str|None]=mapped_column(Text,nullable=True)
    rights_status: Mapped[str]=mapped_column(String(40),default="needs_verification")
    created_at: Mapped[datetime]=mapped_column(DateTime(timezone=True),default=lambda:datetime.now(timezone.utc))

class EpisodeReview(Base):
    __tablename__="episode_reviews"
    id: Mapped[uuid.UUID]=mapped_column(Uuid(as_uuid=True),primary_key=True,default=uuid.uuid4)
    episode_id: Mapped[uuid.UUID]=mapped_column(ForeignKey("episodes.id",ondelete="CASCADE"),unique=True)
    passed: Mapped[bool]=mapped_column(Boolean,default=False); checks: Mapped[dict]=mapped_column(JSON,default=dict)
    missing: Mapped[list]=mapped_column(JSON,default=list); rights_evidence: Mapped[list]=mapped_column(JSON,default=list)
    reviewer: Mapped[str]=mapped_column(String(160)); approved_at: Mapped[datetime|None]=mapped_column(DateTime(timezone=True),nullable=True)
    created_at: Mapped[datetime]=mapped_column(DateTime(timezone=True),default=lambda:datetime.now(timezone.utc))

class Job(Base):
    __tablename__="jobs"
    id: Mapped[uuid.UUID]=mapped_column(Uuid(as_uuid=True),primary_key=True,default=uuid.uuid4)
    episode_id: Mapped[uuid.UUID|None]=mapped_column(ForeignKey("episodes.id",ondelete="SET NULL"),nullable=True)
    kind: Mapped[str]=mapped_column(String(60)); status: Mapped[JobStatus]=mapped_column(Enum(JobStatus,name="job_status"),default=JobStatus.queued)
    payload: Mapped[dict]=mapped_column(JSON,default=dict); attempts: Mapped[int]=mapped_column(Integer,default=0); error: Mapped[str|None]=mapped_column(Text,nullable=True)
    created_at: Mapped[datetime]=mapped_column(DateTime(timezone=True),default=lambda:datetime.now(timezone.utc))

class YouTubeChannel(Base):
    __tablename__="youtube_channels"
    id: Mapped[uuid.UUID]=mapped_column(Uuid(as_uuid=True),primary_key=True,default=uuid.uuid4)
    channel_title: Mapped[str]=mapped_column(String(200)); channel_id: Mapped[str]=mapped_column(String(100),unique=True)
    encrypted_refresh_token: Mapped[str|None]=mapped_column(Text,nullable=True)
    connected_at: Mapped[datetime]=mapped_column(DateTime(timezone=True),default=lambda:datetime.now(timezone.utc))
