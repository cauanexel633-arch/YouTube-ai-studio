import asyncio, httpx
from fastapi import HTTPException
from ..config import settings

async def queue_workflow(workflow: dict, client_id: str = "youtube-ai-studio") -> dict:
    if not settings.comfyui_url: raise HTTPException(503,"Configure COMFYUI_URL para conectar ComfyUI.")
    async with httpx.AsyncClient(timeout=60) as client:
        response=await client.post(settings.comfyui_url.rstrip("/")+"/prompt",json={"prompt":workflow,"client_id":client_id})
        if response.is_error: raise HTTPException(502,"ComfyUI rejeitou workflow: "+str(response.status_code))
        return response.json()

async def wait_for_history(prompt_id: str, timeout_seconds: int = 900) -> dict:
    if not settings.comfyui_url: raise HTTPException(503,"COMFYUI_URL não configurado.")
    async with httpx.AsyncClient(timeout=30) as client:
        deadline=asyncio.get_running_loop().time()+timeout_seconds
        while asyncio.get_running_loop().time()<deadline:
            response=await client.get(settings.comfyui_url.rstrip("/")+"/history/"+prompt_id)
            if response.is_success:
                result=response.json().get(prompt_id)
                if result and result.get("outputs"): return result
            await asyncio.sleep(3)
    raise HTTPException(504,"Tempo limite aguardando ComfyUI.")
