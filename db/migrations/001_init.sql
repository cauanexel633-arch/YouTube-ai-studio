-- YouTube AI Studio: esquema inicial (Neon PostgreSQL)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Tokens de acesso para clientes MCP / API. Guardamos apenas o hash SHA-256.
CREATE TABLE IF NOT EXISTS api_tokens (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  token_hash    text NOT NULL UNIQUE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz,
  revoked_at    timestamptz
);

-- Banco de personagens originais (sincronizado com shared/characters.json).
CREATE TABLE IF NOT EXISTS characters (
  id          text PRIMARY KEY,
  data        jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Banco de skills de animação (sincronizado com shared/skills.json).
CREATE TABLE IF NOT EXISTS skills (
  id          text PRIMARY KEY,
  data        jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Episódios (projetos de vídeo).
CREATE TABLE IF NOT EXISTS episodes (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title             text,
  theme             text NOT NULL,
  audience          text NOT NULL DEFAULT '3-6',
  duration_seconds  integer NOT NULL DEFAULT 60,
  status            text NOT NULL DEFAULT 'planning'
                    CHECK (status IN ('planning','approved','needs_review','queued','rendering','ready','failed')),
  source            text NOT NULL DEFAULT 'api',
  brief             jsonb,
  plan              jsonb,
  review            jsonb,
  video_url         text,
  error             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS episodes_created_idx ON episodes (created_at DESC);

-- Registro de execução de cada agente (auditoria e depuração).
CREATE TABLE IF NOT EXISTS agent_runs (
  id           bigserial PRIMARY KEY,
  episode_id   uuid REFERENCES episodes(id) ON DELETE CASCADE,
  agent        text NOT NULL,
  mode         text NOT NULL CHECK (mode IN ('ai','fallback','skipped')),
  output       jsonb,
  error        text,
  duration_ms  integer,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_runs_episode_idx ON agent_runs (episode_id);

-- Fila durável de trabalhos (sem Redis). O worker usa FOR UPDATE SKIP LOCKED.
CREATE TABLE IF NOT EXISTS jobs (
  id           bigserial PRIMARY KEY,
  episode_id   uuid NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
  kind         text NOT NULL DEFAULT 'render',
  status       text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','failed')),
  attempts     integer NOT NULL DEFAULT 0,
  locked_at    timestamptz,
  error        text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS jobs_status_idx ON jobs (status, created_at);
