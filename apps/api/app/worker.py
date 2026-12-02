"""PostgreSQL-backed queue worker. Jobs remain durable without a Redis dependency."""
import asyncio
from sqlalchemy import select
from .db import SessionLocal
from .models import Job, JobStatus
async def claim_one():
    async with SessionLocal() as db:
        async with db.begin():
            job=(await db.execute(select(Job).where(Job.status==JobStatus.queued).order_by(Job.created_at).with_for_update(skip_locked=True).limit(1))).scalar_one_or_none()
            if job is None: return None
            job.status=JobStatus.running; job.attempts+=1; return str(job.id)
async def run():
    while True:
        job_id=await claim_one()
        if job_id is None: await asyncio.sleep(5); continue
        async with SessionLocal() as db:
            job=await db.get(Job,job_id)
            if job:
                job.status=JobStatus.failed
                job.error="No render provider configured. Connect AI, Godot renderer and object storage before production."
                await db.commit()
if __name__=="__main__": asyncio.run(run())
