import { authenticate, unauthorized } from '@/lib/auth';
import { appOrigin, episodeSummary, getEpisode } from '@/lib/episodes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Status de um episódio (protegido por token). O link de visualização e o de download
// ficam públicos por ID, como links compartilháveis.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();

  const { id } = await ctx.params;
  const row = await getEpisode(id);
  if (!row) return Response.json({ error: 'Episódio não encontrado.' }, { status: 404 });

  return Response.json(episodeSummary(row, appOrigin(req)));
}
