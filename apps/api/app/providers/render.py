import asyncio, shutil
from pathlib import Path
from fastapi import HTTPException
from ..config import settings

async def render_preview(output_path: str, duration: float = 8.0, fps: int = 24) -> str:
    godot=shutil.which(settings.godot_binary); ffmpeg=shutil.which(settings.ffmpeg_binary)
    if not godot or not ffmpeg: raise HTTPException(503,"Instale Godot 4 e FFmpeg no worker.")
    project=Path(settings.godot_project_path).resolve()
    frames=Path(output_path).resolve().parent/"frames"
    frames.mkdir(parents=True,exist_ok=True)
    command=[godot,"--headless","--path",str(project),"--script","res://scripts/render_frames.gd","--","--output",str(frames),"--fps",str(fps),"--duration",str(duration)]
    process=await asyncio.create_subprocess_exec(*command,stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.STDOUT)
    stdout,_=await process.communicate()
    if process.returncode!=0: raise HTTPException(502,"Godot falhou: "+stdout.decode(errors="ignore")[-1200:])
    Path(output_path).parent.mkdir(parents=True,exist_ok=True)
    ff=[ffmpeg,"-y","-framerate",str(fps),"-i",str(frames/"%06d.png"),"-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",output_path]
    proc=await asyncio.create_subprocess_exec(*ff,stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.STDOUT)
    log,_=await proc.communicate()
    if proc.returncode!=0: raise HTTPException(502,"FFmpeg falhou: "+log.decode(errors="ignore")[-1200:])
    return output_path
