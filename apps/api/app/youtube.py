import os, tempfile, hashlib
from uuid import UUID
from fastapi import APIRouter, HTTPException, Request, Response, UploadFile, File, Form, Header
from cryptography.fernet import Fernet
from google_auth_oauthlib.flow import Flow
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload
from sqlalchemy import select
from .config import settings
from .db import SessionLocal
from .models import YouTubeChannel, Episode, EpisodeReview, Asset
router=APIRouter(prefix="/api/youtube",tags=["youtube"])
SCOPES=["https://www.googleapis.com/auth/youtube.upload","https://www.googleapis.com/auth/youtube.readonly"]
def _flow(state=None):
    if not settings.google_client_id or not settings.google_client_secret: raise HTTPException(503,"Configure as credenciais OAuth do Google")
    cfg={"web":{"client_id":settings.google_client_id,"client_secret":settings.google_client_secret,"redirect_uris":[settings.google_redirect_uri],"auth_uri":"https://accounts.google.com/o/oauth2/auth","token_uri":"https://oauth2.googleapis.com/token"}}
    return Flow.from_client_config(cfg,scopes=SCOPES,state=state,redirect_uri=settings.google_redirect_uri)
def _cipher():
    if not settings.youtube_token_encryption_key: raise HTTPException(503,"Configure YOUTUBE_TOKEN_ENCRYPTION_KEY para proteger tokens")
    return Fernet(settings.youtube_token_encryption_key.encode())
@router.get("/oauth/start")
def oauth_start(response:Response):
    flow=_flow(); url,state=flow.authorization_url(access_type="offline",include_granted_scopes="true",prompt="consent")
    response.set_cookie("yt_oauth_state",state,httponly=True,secure=settings.app_env=="production",samesite="lax",max_age=600)
    return {"authorization_url":url}
@router.get("/oauth/callback")
async def oauth_callback(request:Request,state:str,code:str):
    if request.cookies.get("yt_oauth_state")!=state: raise HTTPException(400,"OAuth state inválido")
    flow=_flow(state); flow.fetch_token(code=code); creds=flow.credentials
    yt=build("youtube","v3",credentials=creds); channel=yt.channels().list(part="snippet",mine=True).execute()
    items=channel.get("items",[])
    if not items: raise HTTPException(400,"Nenhum canal foi retornado pelo Google")
    item=items[0]; token=creds.refresh_token
    if not token: raise HTTPException(400,"Google não retornou refresh token; revogue o acesso e tente novamente")
    encrypted=_cipher().encrypt(token.encode()).decode()
    async with SessionLocal() as db:
        row=(await db.execute(select(YouTubeChannel).where(YouTubeChannel.channel_id==item["id"]))).scalar_one_or_none()
        if row is None: row=YouTubeChannel(channel_id=item["id"],channel_title=item["snippet"]["title"],encrypted_refresh_token=encrypted); db.add(row)
        else: row.channel_title=item["snippet"]["title"]; row.encrypted_refresh_token=encrypted
        await db.commit()
    response=Response(content="YouTube conectado. Você pode fechar esta janela.",media_type="text/plain")
    response.delete_cookie("yt_oauth_state"); return response
@router.get("/channels")
async def channels():
    async with SessionLocal() as db:
        rows=(await db.execute(select(YouTubeChannel))).scalars().all()
        return [{"id":str(x.id),"channel_id":x.channel_id,"title":x.channel_title} for x in rows]
@router.post("/upload")
async def upload(episode_id:UUID=Form(...),asset_id:UUID=Form(...),file:UploadFile=File(...),title:str=Form(...),description:str=Form(""),channel_id:str=Form(...),x_studio_admin_token:str|None=Header(default=None)):
    if not settings.app_secret or x_studio_admin_token!=settings.app_secret: raise HTTPException(401,"Admin token inválido")
    if not file.content_type or not file.content_type.startswith("video/"): raise HTTPException(400,"Envie um arquivo de vídeo")
    async with SessionLocal() as db:
        episode=await db.get(Episode,episode_id)
        review=(await db.execute(select(EpisodeReview).where(EpisodeReview.episode_id==episode_id))).scalar_one_or_none()
        asset=await db.get(Asset,asset_id)
        if not episode or not review or not review.passed or review.approved_at is None or review.checks.get("human_final_approval") is not True:
            raise HTTPException(409,"Upload bloqueado: aprovação humana, auditoria e evidências de direitos são obrigatórias.")
        if not asset or asset.project_id!=episode.project_id or asset.kind!="video" or asset.metadata_json.get("episode_id")!=str(episode_id) or asset.metadata_json.get("preview_only") is not False:
            raise HTTPException(409,"O arquivo precisa corresponder a um render final aprovado; previews não podem ser publicados.")
        if review.checks.get("approved_render_sha256")!=asset.metadata_json.get("sha256"):
            raise HTTPException(409,"O render final mudou depois da aprovação. Execute a auditoria novamente.")
        row=(await db.execute(select(YouTubeChannel).where(YouTubeChannel.channel_id==channel_id))).scalar_one_or_none()
        if row is None or not row.encrypted_refresh_token: raise HTTPException(404,"Canal não conectado")
        made_for_kids=episode.made_for_kids
        refresh=_cipher().decrypt(row.encrypted_refresh_token.encode()).decode()
    creds=Credentials(None,refresh_token=refresh,token_uri="https://oauth2.googleapis.com/token",client_id=settings.google_client_id,client_secret=settings.google_client_secret,scopes=SCOPES)
    suffix=os.path.splitext(file.filename or "episode.mp4")[1] or ".mp4"; path=None
    try:
        digest=hashlib.sha256()
        with tempfile.NamedTemporaryFile(delete=False,suffix=suffix) as tmp:
            path=tmp.name
            while chunk:=await file.read(1024*1024):
                digest.update(chunk); tmp.write(chunk)
        if digest.hexdigest()!=asset.metadata_json.get("sha256"):
            raise HTTPException(409,"O vídeo enviado não corresponde ao arquivo aprovado.")
        yt=build("youtube","v3",credentials=creds)
        body={"snippet":{"title":title[:100],"description":description[:5000]},"status":{"privacyStatus":"private","selfDeclaredMadeForKids":made_for_kids}}
        req=yt.videos().insert(part="snippet,status",body=body,media_body=MediaFileUpload(path,chunksize=8*1024*1024,resumable=True))
        result=None
        while result is None: _,result=req.next_chunk()
        return {"video_id":result["id"],"url":"https://www.youtube.com/watch?v="+result["id"],"privacy_status":"private","made_for_kids":made_for_kids}
    finally:
        if path and os.path.exists(path): os.unlink(path)
