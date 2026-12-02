import { sql, type Row } from './db';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const STATUS_TEXT: Record<string, string> = {
  planning: 'Planejando o episódio com os agentes.',
  approved: 'Roteiro aprovado.',
  queued: 'Na fila de renderização. O MP4 fica pronto quando a renderização terminar.',
  rendering: 'Renderizando os frames e codificando o MP4.',
  ready: 'Pronto. Visualização e download disponíveis.',
  needs_review: 'Retido pelo revisor (segurança infantil ou originalidade). Veja "review".',
  failed: 'Falhou. Veja o campo "error".',
};

export function appOrigin(req: Request): string {
  return (process.env.PUBLIC_APP_URL ?? new URL(req.url).origin).replace(/\/$/, '');
}

export function episodeLinks(id: string, origin: string) {
  return {
    watch_url: `${origin}/watch/${id}`,
    download_url: `${origin}/api/episodes/${id}/download`,
  };
}

export async function getEpisode(id: string): Promise<Row | null> {
  if (!UUID_RE.test(id)) return null;
  const rows = await sql`
    SELECT id, title, theme, audience, duration_seconds, status, video_url, error,
           review, plan, created_at, updated_at
      FROM episodes WHERE id = ${id}`;
  return rows[0] ?? null;
}

export async function listEpisodes(limit = 20): Promise<Row[]> {
  return sql`
    SELECT id, title, theme, audience, duration_seconds, status, created_at
      FROM episodes ORDER BY created_at DESC LIMIT ${limit}`;
}

// Resumo público do episódio (sem o plano completo, para respostas leves).
export function episodeSummary(row: Row, origin: string) {
  return {
    episode_id: row.id,
    title: row.title,
    theme: row.theme,
    status: row.status,
    status_message: STATUS_TEXT[row.status] ?? row.status,
    duration_seconds: row.duration_seconds,
    ready: row.status === 'ready',
    ...episodeLinks(row.id, origin),
    error: row.error ?? undefined,
    created_at: row.created_at,
  };
}
