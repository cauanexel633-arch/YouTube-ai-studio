import { loadCatalog } from '@/lib/catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Banco de personagens e skills (público: são as opções de criação, sem segredos).
export async function GET(): Promise<Response> {
  const { characters, skills } = await loadCatalog();
  return Response.json({ characters, skills });
}
