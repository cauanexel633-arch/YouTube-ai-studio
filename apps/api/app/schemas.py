from pydantic import BaseModel, Field
from uuid import UUID

class ProjectCreate(BaseModel):
    name: str=Field(min_length=2,max_length=160); description: str|None=None
    target_age: str="all_children"; language: str="pt-BR"; style: str="2d_cartoon"

class EpisodeCreate(BaseModel):
    project_id: UUID; title: str=Field(min_length=2,max_length=200); premise: str=Field(min_length=20)
    target_minutes: int=Field(default=25,ge=20,le=30); made_for_kids: bool=True

class CharacterCreate(BaseModel):
    project_id: UUID; name: str=Field(min_length=1,max_length=120); description: str=""
    rig_json: dict=Field(default_factory=dict); rights_status: str="needs_verification"

class SpeechRequest(BaseModel):
    text: str=Field(min_length=1,max_length=10000)

class ReviewCreate(BaseModel):
    checks: dict[str,bool]
    rights_evidence: list[str]=Field(default_factory=list)
    reviewer: str=Field(min_length=2,max_length=160)

class PublishRequest(BaseModel):
    confirm_publish: bool=False
