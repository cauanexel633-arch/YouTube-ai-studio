# Neon PostgreSQL setup

1. Create a Neon project and database.
2. Copy the pooled connection string from the Neon dashboard.
3. Set `DATABASE_URL` to the async SQLAlchemy form: `postgresql+asyncpg://...` and retain `sslmode=require` where provided.
4. Run `alembic upgrade head` from `apps/api`.

Neon stores metadata, not rendered media binaries. Store videos, audio and artwork in S3-compatible object storage and keep URI, checksum, dimensions, duration, provenance and license metadata in Postgres. The Free plan has finite compute, storage and transfer quotas; monitor usage before scaling.
