# YouTube AI Studio

Open-source-first studio for producing original 2D cartoon episodes for children, managing reusable animation assets, and publishing videos to YouTube.

## Product scope

- 2D animation studio powered by a Godot project and reusable character/scene assets.
- AI-assisted story, script, storyboard, character and background workflows.
- Neon PostgreSQL as the source of truth for projects, episodes, assets and jobs.
- Durable PostgreSQL-backed job queue (no mandatory Redis).
- YouTube OAuth integration for uploads, scheduling metadata and Made for Kids audience declaration.
- Quality, originality, child-safety and rights checks before publication.

## Architecture

- `apps/api`: Python 3.12, FastAPI, SQLAlchemy async, Alembic, Neon PostgreSQL.
- `apps/web`: Next.js studio dashboard.
- `engines/godot`: reusable 2D animation/rendering project.
- `workers`: background production and publishing workers.
- `packages/contracts`: shared API/data contracts.
- Neon PostgreSQL stores metadata and job state; large media files belong in S3-compatible object storage, not in Postgres.
- GPU generation is an optional provider capability. The platform must work in a low-cost mode using reusable 2D rigs, still artwork, camera moves and local/headless rendering.

## Quick start

1. Copy `.env.example` to `.env` and configure Neon.
2. Start the API with `docker compose up --build api`.
3. Run database migrations: `docker compose run --rm api alembic upgrade head`.
4. Start the web app from `apps/web` using `npm install && npm run dev`.
5. Open `engines/godot/project.godot` with Godot 4.x to edit the 2D animation engine.

Never commit secrets. YouTube publishing requires a Google Cloud project, enabled YouTube Data API v3, OAuth consent configuration and user authorization.

## Monetization and child-safety

The platform can prepare and upload videos, but cannot grant YouTube Partner Program approval or guarantee earnings. Content intended for children must be accurately marked as Made for Kids. Personalized ads and several engagement features are unavailable on Made for Kids content. Repetitive, mass-produced, confusing or low-value children's content can be ineligible for monetization. Each episode must have a distinct, coherent story and genuine entertainment or educational value.

## Current implementation status

This repository starts as a foundation. Provider credentials, Neon project, object storage and YouTube OAuth must be configured by the owner. Cloud GPU availability and free quotas are not guaranteed.
