import { z } from 'zod';
import { authenticate, unauthorized } from '@/lib/auth';
import { AUDIENCES, createEpisode } from '@/lib/pipeline';
import { appOrigin, episodeSummary, getEpisode, listEpisodes } from '@/lib/episodes';

export const runtime = 'nodejs';
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const CreateBody = z.object({
  theme: z.string().trim().min(3).max(300),
  duration_seconds: z.number().int().min(20).max(180).default(60),
  audience: z.enum(AUDIENCES).default('3-6'),
});

// Lista os episódios mais recentes (protegido por token).
export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();

  const origin = appOrigin(req);
  const rows = await listEpisodes(30);
  return Response.json({ episodes: rows.map((r) => episodeSummary(r, origin)) });
}

// Cria um episódio (mesmo pipeline do MCP create_video).
export async function POST(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();

  const parsed = CreateBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: 'Dados inválidos.', issues: parsed.error.issues }, { status: 400 });
  }

  const result = await createEpisode({
    theme: parsed.data.theme,
    durationSeconds: parsed.data.duration_seconds,
    audience: parsed.data.audience,
    source: `dashboard:${auth.name}`,
  });

  const row = await getEpisode(result.id);
  const origin = appOrigin(req);
  return Response.json(
    {
      ...(row ? episodeSummary(row, origin) : { episode_id: result.id, status: result.status }),
      agents: result.agents,
      notes: result.notes,
      error: result.error,
    },
    { status: result.status === 'failed' ? 500 : 201 },
  );
}
