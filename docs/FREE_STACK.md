# Free-first deployment plan

## Development
- Run FastAPI + SQLite locally at zero hosting cost.
- OpenRouter's `openrouter/free` model router selects an available free model. Free inference has rate limits and model availability/performance can change; set a specific free model slug if deterministic behavior is more important.
- Run Godot and FFmpeg on a local PC for short renders.
- Run Piper locally for TTS; download only voices whose individual licenses permit the planned commercial use.

## Cloud
- Neon: create a free PostgreSQL project later and set DATABASE_URL. Neon stores structured metadata only.
- Cloudflare R2: optional S3-compatible media storage. Its current free allowance is 10 GB-month storage, 1 million Class A operations and 10 million Class B operations per month; usage beyond the allowance is billable. Verify current terms before relying on it.
- Hugging Face Spaces: Static Spaces are free. Gradio/Docker compute has account/plan restrictions; free ZeroGPU access is limited to eligible accounts and quotas. Spaces are not a dependable always-on long-running video renderer and their default disk is not persistent.
- ComfyUI: the self-hosted engine is open source, but GPU hardware is not free by default. Use hosted free GPU only when the provider explicitly grants it; never assume permanent availability.

## Practical strategy
Render with reusable vector/cut-out characters, Godot animation clips, still backgrounds and camera moves. Use generative image models to create or refresh assets, not to synthesize every frame. This reduces GPU demand. For 20–30 minute episodes, assemble many short scenes and validate duration, audio, video integrity, originality and rights before review.
