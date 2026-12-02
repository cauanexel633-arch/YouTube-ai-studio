from alembic import context
from sqlalchemy import pool
from sqlalchemy.ext.asyncio import async_engine_from_config
from app.models import Base
from app.config import settings
config=context.config
target_metadata=Base.metadata
def offline():
    context.configure(url=settings.database_url.replace("+asyncpg","").replace("+aiosqlite",""),target_metadata=target_metadata,literal_binds=True)
    with context.begin_transaction(): context.run_migrations()
def sync_migrations(connection):
    context.configure(connection=connection,target_metadata=target_metadata)
    with context.begin_transaction(): context.run_migrations()
async def online():
    section=config.get_section(config.config_ini_section) or {}; section["sqlalchemy.url"]=settings.database_url
    connectable=async_engine_from_config(section,prefix="sqlalchemy.",poolclass=pool.NullPool)
    async with connectable.connect() as connection: await connection.run_sync(sync_migrations)
    await connectable.dispose()
if context.is_offline_mode(): offline()
else:
    import asyncio; asyncio.run(online())
