# YouTube AI Studio

Open-source-first studio for original 2D cartoon episodes for children. The project favors reusable cut-out animation and CPU rendering so the pipeline does not require a GPU for every episode.

## Current implementation

- FastAPI backend and Next.js dashboard.
- Local SQLite for immediate development; switch to Neon PostgreSQL through `DATABASE_URL` when a Neon project exists.
- OpenRouter script generation (API key remains server-side).
- Godot 4 puppet preview with a procedural Skeleton2D/Bone2D rig, Idle/Wave motions and JSON rig export.
- Piper CLI TTS adapter and an explicitly approximate text-timed viseme timeline.
- ComfyUI API queue adapter for user-supplied workflows.
- Godot headless frame-render + FFmpeg MP4 preview adapter.
- Local filesystem storage with optional S3-compatible / Cloudflare R2 adapter.
- Character library and episode review records.
- YouTube OAuth/upload code is present but intentionally not configured yet. Upload is private-only and now checks the episode review record first.

## Quick start (local, free)

1. Copy `.env.example` to `.env`.
2. Add an OpenRouter API key to `OPENROUTER_API_KEY`.
3. From `apps/api`, install dependencies: `python -m venv .venv`, activate it, then `pip install -r requirements.txt`.
4. From `apps/api`, run `alembic upgrade head`.
5. From `apps/api`, run `uvicorn app.main:app --reload --port 8000`.
6. From `apps/web`, run `npm install` then `npm run dev`.
7. Open `engines/godot/project.godot` with Godot 4.4+ to use the puppet editor.

SQLite lets the app start before the owner creates a Neon account/project. When ready, replace `DATABASE_URL` with a Neon pooled connection string using `postgresql+asyncpg://` and rerun migrations.

## Optional media tools

- **Piper**: install the Piper executable and download a voice model whose separate model/voice license permits your intended commercial use. Set `PIPER_BINARY` and `PIPER_MODEL`. The Piper software repository is MIT-licensed but archived; voice model licenses vary.
- **ComfyUI**: run a ComfyUI instance and set `COMFYUI_URL`. Send a valid API-format workflow to `POST /api/assets/comfyui`. Generation requires a GPU or hosted inference endpoint; it is not assumed to be free.
- **Godot + FFmpeg**: install both on the render worker and configure their binary paths. Preview rendering currently renders an 8-second puppet sample, not a complete 20–30 minute episode.
- **Cloud storage**: local filesystem is the default. Configure S3-compatible variables for Cloudflare R2 or another provider when needed. Do not store video binaries in Neon.

## Free-cloud reality

The application code is open source, but GPU inference and long video rendering are compute-heavy. Hugging Face Spaces free CPU is not a reliable persistent background render worker; Spaces can sleep and default disk is non-persistent. Cloudflare R2 currently has a limited free monthly allowance, not unlimited storage. Keep long-running render jobs on an always-available machine or a separately funded worker if reliability becomes important.

## Mandatory publication gate

The review endpoint requires all of the following before an episode can be approved: story coherence, child-safety review, educational-content check, originality review, verified rights for visuals/music/voices, rights evidence and an identified human final approver. Uploads are private by default and reject episodes without a passed review. YouTube integration is deferred until OAuth is configured by the owner. Public scheduling and monetization are not enabled yet.

No automated checker can guarantee copyright clearance, factual accuracy or YouTube monetization. Human review and proof of rights remain necessary.

## Important limitations

This is an incremental working foundation, not a finished production suite. The Godot editor is a basic puppet preview/editor, not a full drag-and-drop rigging and multi-track timeline application. Lip-sync currently estimates mouth shapes from text duration rather than aligning phonemes to actual audio. The ComfyUI adapter queues workflows but does not yet manage model installation or a full asset-generation library. The render preview is a short smoke-test scene. The production scheduler, long-form scene assembly, render farm and YouTube scheduling worker remain future work.
