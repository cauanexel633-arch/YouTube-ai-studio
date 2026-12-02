# API route map

- `GET /health`: service and database mode.
- `GET /api/studio/capabilities`: configured providers and local tool availability.
- `POST/GET /api/projects`: create/list series.
- `POST /api/characters`, `GET /api/projects/{project_id}/characters`: character library metadata.
- `POST /api/episodes`: create 20–30 minute episode.
- `POST /api/episodes/{episode_id}/generate-script`: OpenRouter script generation.
- `POST /api/episodes/{episode_id}/synthesize`: Piper speech generation and approximate viseme cues.
- `POST /api/episodes/{episode_id}/render-preview`: 8-second Godot/FFmpeg preview.
- `POST /api/assets/comfyui`: queue a ComfyUI API-format workflow.
- `POST /api/episodes/{episode_id}/assets/final-render`: ingest a final 20–30 minute video and store its SHA-256.
- `POST /api/episodes/{episode_id}/review`: human quality, child-safety and rights review.
- `POST /api/episodes/{episode_id}/publish`: queue publication only after review, checksum and explicit confirmation; requires a connected channel.
- `POST /api/youtube/upload`: private upload, gated by the exact approved final-render checksum.
- `GET /api/jobs`: inspect durable job records.

YouTube OAuth is intentionally postponed. The long-form render worker and YouTube scheduling worker are not implemented yet. See `docs/PRODUCTION_PIPELINE.md`.
