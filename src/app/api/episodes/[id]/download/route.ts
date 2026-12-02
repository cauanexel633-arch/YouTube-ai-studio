import { sql } from '@/lib/db';
import { UUID_RE, STATUS_TEXT } from '@/lib/episodes';

export const runtime = 'nodejs';
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

// Download do MP4. Público por ID (o ID é um UUID aleatório).
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return Response.json({ error: 'Episódio não encontrado.' }, { status: 404 });

  const rows = await sql`SELECT title, status, video_url FROM episodes WHERE id = ${id}`;
  const row = rows[0];
  if (!row) return Response.json({ error: 'Episódio não encontrado.' }, { status: 404 });

  if (row.status !== 'ready' || !row.video_url) {
    return Response.json(
      { error: 'Vídeo ainda não está pronto.', status: row.status, message: STATUS_TEXT[row.status] },
      { status: 409, headers: { 'retry-after': '30' } },
    );
  }

  if (String(row.video_url).startsWith('file://')) {
    return Response.json({ error: 'Vídeo disponível apenas no ambiente local do worker.' }, { status: 404 });
  }

  const upstream = await fetch(row.video_url);
  if (!upstream.ok || !upstream.body) {
    return Response.json({ error: 'Falha ao obter o arquivo de vídeo.' }, { status: 502 });
  }

  const name = `${slugify(row.title ?? '') || 'episodio'}-${id.slice(0, 8)}.mp4`;
  return new Response(upstream.body, {
    headers: {
      'content-type': 'video/mp4',
      'content-disposition': `attachment; filename="${name}"`,
      'cache-control': 'public, max-age=3600',
    },
  });
}
