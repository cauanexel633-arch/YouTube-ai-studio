# Database setup

## Start without a Neon account
The repository defaults to local SQLite so development can start immediately without creating a cloud database. From `apps/api`, run:

```bash
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

The local database file is created in the repository root.

## Connect Neon later
1. Create a Neon project and database.
2. Copy the pooled connection string from the Neon dashboard.
3. Set `DATABASE_URL` to `postgresql+asyncpg://USER:PASSWORD@HOST/DB?sslmode=require` (use the exact SSL query parameter shown by Neon).
4. Run `alembic upgrade head` from `apps/api`.

Neon stores metadata, not rendered media binaries. Store videos, audio and artwork in local storage or S3-compatible object storage and keep URI, checksum, dimensions, duration, provenance and license metadata in Postgres. Free plan quotas are finite; monitor usage before scaling.
