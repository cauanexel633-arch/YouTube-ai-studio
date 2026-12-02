from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from .config import settings
from .db import get_db
from .models import Project, Episode, Job
from .schemas import ProjectCreate, EpisodeCreate
from .ai import generate_script
from .youtube import router as youtube_router

app=FastAPI(title="YouTube AI Studio API",version="0.1.0")
app.add_middleware(CORSMiddleware,allow_origins=settings.origins,allow_credentials=True,allow_methods=["*"],allow_headers=["*"])
app.include_router(youtube_router)

@app.get("/health")
async def health(): return {"status":"ok","service":"youtube-ai-studio-api"}

@app.post("/api/projects",status_code=201)
async def create_project(data:ProjectCreate,db:AsyncSession=Depends(get_db)):
    item=Project(**data.model_dump()); db.add(item); await db.commit(); await db.refresh(item)
    return {"id":str(item.id),"name":item.name,"style":item.style}

@app.get("/api/projects")
async def list_projects(db:AsyncSession=Depends(get_db)):
    rows=(await db.execute(select(Project).order_by(Project.created_at.desc()))).scalars().all()
    return [{"id":str(p.id),"name":p.name,"style":p.style,"target_age":p.target_age} for p in rows]

@app.post("/api/episodes",status_code=201)
async def create_episode(data:EpisodeCreate,db:AsyncSession=Depends(get_db)):
    if not await db.get(Project,data.project_id): raise HTTPException(404,"Projeto não encontrado")
    episode=Episode(**data.model_dump()); db.add(episode); await db.commit(); await db.refresh(episode)
    return {"id":str(episode.id),"status":episode.status}

@app.post("/api/episodes/{episode_id}/generate-script")
async def create_script(episode_id:str,age_band:str="all_children",db:AsyncSession=Depends(get_db)):
    episode=await db.get(Episode,episode_id)
    if not episode: raise HTTPException(404,"Episódio não encontrado")
    script=await generate_script(episode.title,episode.premise,episode.target_minutes,age_band)
    episode.script=script; episode.status="script_ready"; await db.commit()
    return {"episode_id":str(episode.id),"status":episode.status,"script":script}

@app.get("/api/jobs")
async def list_jobs(db:AsyncSession=Depends(get_db)):
    from .models import Job
    rows=(await db.execute(select(Job).order_by(Job.created_at.desc()).limit(50))).scalars().all()
    return [{"id":str(j.id),"kind":j.kind,"status":j.status.value,"attempts":j.attempts,"error":j.error} for j in rows]
