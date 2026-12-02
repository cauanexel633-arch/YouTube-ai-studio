import tempfile, os, shutil
from pathlib import Path
from uuid import UUID
from datetime import datetime, timezone
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form, Header
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from .config import settings
from .db import get_db
from .models import Project, Episode, Job, Asset, Character, EpisodeReview, YouTubeChannel
from .schemas import ProjectCreate, EpisodeCreate, CharacterCreate, SpeechRequest, ReviewCreate, PublishRequest
from .ai import generate_script
from .youtube import router as youtube_router
from .services.quality import evaluate_review
from .services.storage import store_file, sha256_file
from .providers.tts import synthesize_piper
from .providers.render import render_preview
from .providers.comfyui import queue_workflow

app=FastAPI(title="YouTube AI Studio API",version="0.2.0")
app.add_middleware(CORSMiddleware,allow_origins=settings.origins,allow_credentials=True,allow_methods=["*"],allow_headers=["*"])
app.include_router(youtube_router)

@app.get("/health")
async def health(): return {"status":"ok","service":"youtube-ai-studio-api","database_mode":"sqlite" if settings.database_url.startswith("sqlite") else "neon_postgres"}

@app.get("/api/studio/capabilities")
async def capabilities():
    return {"script_ai":bool(settings.openrouter_api_key),"comfyui":bool(settings.comfyui_url),"tts":bool(settings.piper_model and shutil.which(settings.piper_binary)),"render":bool(shutil.which(settings.godot_binary) and shutil.which(settings.ffmpeg_binary)),"youtube":bool(settings.google_client_id and settings.google_client_secret),"storage":"s3" if settings.s3_bucket else "local","publication_requires_review":True}

@app.post("/api/projects",status_code=201)
async def create_project(data:ProjectCreate,db:AsyncSession=Depends(get_db)):
    item=Project(**data.model_dump()); db.add(item); await db.commit(); await db.refresh(item)
    return {"id":str(item.id),"name":item.name,"style":item.style}

@app.get("/api/projects")
async def list_projects(db:AsyncSession=Depends(get_db)):
    rows=(await db.execute(select(Project).order_by(Project.created_at.desc()))).scalars().all()
    return [{"id":str(p.id),"name":p.name,"style":p.style,"target_age":p.target_age} for p in rows]

@app.post("/api/characters",status_code=201)
async def create_character(data:CharacterCreate,db:AsyncSession=Depends(get_db)):
    if not await db.get(Project,data.project_id): raise HTTPException(404,"Projeto não encontrado")
    item=Character(**data.model_dump()); db.add(item); await db.commit(); await db.refresh(item)
    return {"id":str(item.id),"name":item.name,"rights_status":item.rights_status}

@app.get("/api/projects/{project_id}/characters")
async def list_characters(project_id:UUID,db:AsyncSession=Depends(get_db)):
    rows=(await db.execute(select(Character).where(Character.project_id==project_id))).scalars().all()
    return [{"id":str(c.id),"name":c.name,"description":c.description,"rig":c.rig_json,"rights_status":c.rights_status} for c in rows]

@app.post("/api/episodes",status_code=201)
async def create_episode(data:EpisodeCreate,db:AsyncSession=Depends(get_db)):
    if not await db.get(Project,data.project_id): raise HTTPException(404,"Projeto não encontrado")
    episode=Episode(**data.model_dump()); db.add(episode); await db.commit(); await db.refresh(episode)
    return {"id":str(episode.id),"status":episode.status}

@app.post("/api/episodes/{episode_id}/generate-script")
async def create_script(episode_id:UUID,age_band:str="all_children",db:AsyncSession=Depends(get_db)):
    episode=await db.get(Episode,episode_id)
    if not episode: raise HTTPException(404,"Episódio não encontrado")
    script=await generate_script(episode.title,episode.premise,episode.target_minutes,age_band)
    episode.script=script; episode.status="script_ready"; await db.commit()
    return {"episode_id":str(episode.id),"status":episode.status,"script":script}

@app.post("/api/episodes/{episode_id}/synthesize")
async def synthesize_episode(episode_id:UUID,data:SpeechRequest,db:AsyncSession=Depends(get_db)):
    episode=await db.get(Episode,episode_id)
    if not episode: raise HTTPException(404,"Episódio não encontrado")
    with tempfile.TemporaryDirectory() as folder:
        audio_path=str(Path(folder)/"dialogue.wav")
        speech=await synthesize_piper(data.text,audio_path)
        uri=store_file(audio_path,f"episodes/{episode_id}/audio/dialogue.wav","audio/wav")
    project=await db.get(Project,episode.project_id)
    asset=Asset(project_id=project.id,kind="audio",name=f"{episode.title} - dublagem",storage_uri=uri,metadata_json={"text":data.text,"visemes":speech["visemes"],"lip_sync_quality":speech["lip_sync_quality"]})
    db.add(asset); await db.commit()
    return {"asset_id":str(asset.id),"storage_uri":uri,"visemes":speech["visemes"],"lip_sync_quality":speech["lip_sync_quality"]}

@app.post("/api/episodes/{episode_id}/render-preview")
async def render_episode_preview(episode_id:UUID,db:AsyncSession=Depends(get_db)):
    episode=await db.get(Episode,episode_id)
    if not episode: raise HTTPException(404,"Episódio não encontrado")
    with tempfile.TemporaryDirectory() as folder:
        output=str(Path(folder)/"preview.mp4")
        await render_preview(output,duration=8.0,fps=24)
        digest=sha256_file(output)
        uri=store_file(output,f"episodes/{episode_id}/renders/preview.mp4","video/mp4")
    project=await db.get(Project,episode.project_id)
    asset=Asset(project_id=project.id,kind="video",name=f"{episode.title} - preview",storage_uri=uri,metadata_json={"duration_seconds":8,"fps":24,"render":"godot+ffmpeg","preview_only":True,"sha256":digest,"episode_id":str(episode_id)})
    db.add(asset); episode.status="preview_rendered"; await db.commit()
    return {"asset_id":str(asset.id),"storage_uri":uri,"status":episode.status}

@app.post("/api/episodes/{episode_id}/assets/final-render",status_code=201)
async def register_final_render(episode_id:UUID,file:UploadFile=File(...),duration_seconds:float=Form(...),x_studio_admin_token:str|None=Header(default=None),db:AsyncSession=Depends(get_db)):
    if not settings.app_secret or x_studio_admin_token!=settings.app_secret: raise HTTPException(401,"Admin token inválido")
    if not file.content_type or not file.content_type.startswith("video/"): raise HTTPException(400,"Envie um arquivo de vídeo")
    episode=await db.get(Episode,episode_id)
    if not episode: raise HTTPException(404,"Episódio não encontrado")
    expected=episode.target_minutes*60
    if duration_seconds < expected-60 or duration_seconds > expected+60: raise HTTPException(400,"Duração do render precisa corresponder à duração do episódio (tolerância de 60 segundos).")
    project=await db.get(Project,episode.project_id)
    with tempfile.TemporaryDirectory() as folder:
        output=str(Path(folder)/Path(file.filename or "final.mp4").name)
        size=0
        with open(output,"wb") as target:
            while chunk:=await file.read(1024*1024):
                size+=len(chunk)
                if size > 4*1024*1024*1024: raise HTTPException(413,"Arquivo excede o limite de 4 GB.")
                target.write(chunk)
        digest=sha256_file(output)
        uri=store_file(output,f"episodes/{episode_id}/renders/final-{digest[:12]}.mp4",file.content_type)
    asset=Asset(project_id=project.id,kind="video",name=f"{episode.title} - render final",storage_uri=uri,metadata_json={"episode_id":str(episode_id),"preview_only":False,"sha256":digest,"duration_seconds":duration_seconds,"content_type":file.content_type,"source_filename":file.filename})
    db.add(asset); episode.status="final_render_ready"; await db.commit(); await db.refresh(asset)
    return {"asset_id":str(asset.id),"storage_uri":uri,"sha256":digest,"duration_seconds":duration_seconds,"status":episode.status}

@app.post("/api/assets/comfyui")
async def generate_visual_asset(workflow:dict):
    return await queue_workflow(workflow)

@app.post("/api/episodes/{episode_id}/review")
async def review_episode(episode_id:UUID,data:ReviewCreate,db:AsyncSession=Depends(get_db)):
    episode=await db.get(Episode,episode_id)
    if not episode: raise HTTPException(404,"Episódio não encontrado")
    result=evaluate_review(data.checks,data.rights_evidence,data.reviewer)
    video_assets=(await db.execute(select(Asset).where(Asset.project_id==episode.project_id,Asset.kind=="video"))).scalars().all()
    final_asset=next((asset for asset in video_assets if asset.metadata_json.get("episode_id")==str(episode_id) and asset.metadata_json.get("preview_only") is False and asset.metadata_json.get("sha256")),None)
    if not final_asset:
        result["passed"]=False
        result["missing"].append("final_render_asset")
    else:
        result["checks"]["approved_render_sha256"]=final_asset.metadata_json["sha256"]
    review=(await db.execute(select(EpisodeReview).where(EpisodeReview.episode_id==episode_id))).scalar_one_or_none()
    if review is None:
        review=EpisodeReview(episode_id=episode_id,passed=result["passed"],checks=result["checks"],missing=result["missing"],rights_evidence=result["rights_evidence"],reviewer=result["reviewer"],approved_at=datetime.now(timezone.utc) if result["passed"] else None)
        db.add(review)
    else:
        review.passed=result["passed"]; review.checks=result["checks"]; review.missing=result["missing"]; review.rights_evidence=result["rights_evidence"]; review.reviewer=result["reviewer"]; review.approved_at=datetime.now(timezone.utc) if result["passed"] else None
    episode.status="approved" if result["passed"] else "needs_review"
    await db.commit()
    return {"episode_id":str(episode_id),**result,"status":episode.status}

@app.post("/api/episodes/{episode_id}/publish")
async def queue_publication(episode_id:UUID,data:PublishRequest,db:AsyncSession=Depends(get_db)):
    episode=await db.get(Episode,episode_id)
    if not episode: raise HTTPException(404,"Episódio não encontrado")
    review=(await db.execute(select(EpisodeReview).where(EpisodeReview.episode_id==episode_id))).scalar_one_or_none()
    if not review or not review.passed or review.checks.get("human_final_approval") is not True:
        raise HTTPException(409,"Publicação bloqueada: auditoria completa e aprovação humana obrigatórias.")
    if not data.confirm_publish: raise HTTPException(409,"Confirme explicitamente a publicação.")
    video_assets=(await db.execute(select(Asset).where(Asset.project_id==episode.project_id,Asset.kind=="video"))).scalars().all()
    final_asset=next((asset for asset in video_assets if asset.metadata_json.get("preview_only") is False and asset.metadata_json.get("sha256")),None)
    if not final_asset or review.checks.get("approved_render_sha256")!=final_asset.metadata_json.get("sha256"):
        raise HTTPException(409,"Nenhum render final correspondente à auditoria foi encontrado. Preview não é publicável.")
    channel=(await db.execute(select(YouTubeChannel))).scalars().first()
    if not channel: raise HTTPException(503,"YouTube ainda não conectado. Configure OAuth quando desejar publicar.")
    job=Job(episode_id=episode_id,kind="youtube_publish",payload={"channel_id":channel.channel_id,"asset_id":str(final_asset.id),"sha256":final_asset.metadata_json["sha256"],"privacy_status":"private","made_for_kids":episode.made_for_kids})
    db.add(job); episode.status="publication_queued"; await db.commit()
    return {"job_id":str(job.id),"status":"publication_queued","privacy_status":"private"}

@app.get("/api/jobs")
async def list_jobs(db:AsyncSession=Depends(get_db)):
    rows=(await db.execute(select(Job).order_by(Job.created_at.desc()).limit(50))).scalars().all()
    return [{"id":str(j.id),"kind":j.kind,"status":j.status.value,"attempts":j.attempts,"error":j.error} for j in rows]
