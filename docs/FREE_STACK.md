# Free-first deployment plan

## Development
- Run FastAPI + SQLite locally at zero hosting cost.
- Use OpenRouter for story generation; model availability and free quotas vary, so the app must handle rate limits and provider errors.
- Run Godot and FFmpeg on a local PC for short renders.
- Use Piper locally for TTS; download only voices whose individual licenses permit the planned usage.

## Cloud
- Neon: create a free PostgreSQL project later and set DATABASE_URL. Neon stores structured metadata only.
- Cloudflare R2: optional S3-compatible media storage. Its current free allowance is 10 GB-month storage, 1 million Class A operations and 10 million Class B operations per month; usage beyond the allowance is billable. Verify current terms before relying on it.
- Hugging Face Spaces: useful for demos and some on-demand model experiments, not a dependable always-on long-running video renderer. Free compute may sleep and disk may be non-persistent.
- ComfyUI: the self-hosted engine is open source, but GPU hardware is not free by default. Use hosted free GPU only when the provider explicitly grants it; never assume permanent availability.

## Practical strategy
Render with reusable vector/cut-out characters, Godot animation clips, static backgrounds and camera moves. Use generative image models only to create or refresh assets, not to synthesize every frame. This greatly reduces GPU demand. For 20–30 minute episodes, assemble many short scenes and validate total duration, audio and video integrity before review.
