import asyncio
from pathlib import Path
from fastapi import HTTPException
from ..config import settings
from ..services.lipsync import build_viseme_timeline

async def synthesize_piper(text: str, output_path: str) -> dict:
    if not settings.piper_model:
        raise HTTPException(503,"Configure PIPER_MODEL e instale Piper no worker.")
    Path(output_path).parent.mkdir(parents=True,exist_ok=True)
    process=await asyncio.create_subprocess_exec(settings.piper_binary,"--model",settings.piper_model,"--output_file",output_path,stdin=asyncio.subprocess.PIPE,stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.PIPE)
    _,stderr=await process.communicate(text.encode("utf-8"))
    if process.returncode != 0: raise HTTPException(502,"Piper TTS falhou: "+stderr.decode(errors="ignore")[-500:])
    return {"audio_path":output_path,"visemes":build_viseme_timeline(text,max(len(text)/14.0,1.0)),"lip_sync_quality":"text_estimated_not_audio_aligned"}
