# Episode production pipeline

## Available now
1. Create a series and a 20–30 minute episode in the dashboard.
2. Generate an original Portuguese script through OpenRouter (default model router: `openrouter/free`).
3. Preview the procedural 2D puppet editor in Godot. It includes a Skeleton2D/Bone2D cut-out rig and reusable Idle/Wave motions.
4. Queue a ComfyUI API-format workflow when a ComfyUI endpoint is configured.
5. Generate a dialogue WAV through the Piper CLI when the executable and a licensed voice model are installed.
6. Generate approximate text-timed viseme cues. These are not phoneme-aligned to the actual audio yet.
7. Render an 8-second Godot+FFmpeg preview.
8. Register a separately rendered final video using `POST /api/episodes/{id}/assets/final-render`. The current endpoint verifies video type, file size and expected 20–30 minute duration, then records its SHA-256 checksum.
9. Submit the quality review. The API binds approval to the exact final-render checksum.
10. Once YouTube OAuth is configured, upload is still private and only accepts the exact reviewed file checksum.

## Not yet automated
The complete 20–30 minute scene assembler, script-to-storyboard compiler, automatic per-scene character staging, phoneme-level audio alignment, background render worker, retry/idempotency system and YouTube scheduling worker are still to be implemented. The final-render registration endpoint is an ingestion point for a video rendered elsewhere; it does not generate the long episode by itself.

Do not start the placeholder worker. It intentionally refuses to consume jobs until the publishing worker has proper handlers and audit logging.
