import { createHash } from 'node:crypto';
import { sql } from './db';

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export type AuthContext = { tokenId: string; name: string };

/**
 * Valida o cabeçalho "Authorization: Bearer <token>" contra os hashes em api_tokens.
 * Retorna null quando o token é ausente, inválido ou revogado.
 */
export async function authenticate(req: Request): Promise<AuthContext | null> {
  const header = req.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) return null;

  const rows = await sql`
    SELECT id, name FROM api_tokens
     WHERE token_hash = ${hashToken(match[1])} AND revoked_at IS NULL
     LIMIT 1`;
  const row = rows[0];
  if (!row) return null;

  // Registro de uso sem bloquear a resposta.
  sql`UPDATE api_tokens SET last_used_at = now() WHERE id = ${row.id}`.catch(() => undefined);
  return { tokenId: row.id, name: row.name };
}

export function unauthorized(): Response {
  return Response.json(
    { error: 'Token ausente ou inválido.' },
    { status: 401, headers: { 'www-authenticate': 'Bearer' } },
  );
}
