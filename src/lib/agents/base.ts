import type { z } from 'zod';
import { sql } from '../db';
import { aiConfigured, chatJson } from '../ai';

export type AgentName = 'researcher' | 'director' | 'production' | 'color' | 'dubbing' | 'reviewer';

export type AgentOutcome<T> = {
  value: T;
  mode: 'ai' | 'fallback';
  error?: string;
};

export async function logAgent(
  episodeId: string,
  agent: AgentName,
  mode: 'ai' | 'fallback' | 'skipped',
  output: unknown,
  error: string | undefined,
  durationMs: number,
): Promise<void> {
  try {
    await sql`
      INSERT INTO agent_runs (episode_id, agent, mode, output, error, duration_ms)
      VALUES (${episodeId}, ${agent}, ${mode}, ${JSON.stringify(output ?? null)}::jsonb, ${error ?? null}, ${durationMs})`;
  } catch {
    // o log nunca deve derrubar a produção
  }
}

/**
 * Executa um agente com IA. Se a IA não estiver configurada, falhar ou devolver
 * algo fora do schema, usa o "fallback" determinístico. Assim o sistema sempre
 * produz um resultado, e cada execução fica registrada em agent_runs.
 */
export async function runAgent<T>(opts: {
  episodeId: string;
  agent: AgentName;
  system: string;
  user: string;
  schema: z.ZodType<T>;
  fallback: () => T;
  temperature?: number;
}): Promise<AgentOutcome<T>> {
  const started = Date.now();

  if (!aiConfigured()) {
    const value = opts.fallback();
    await logAgent(opts.episodeId, opts.agent, 'fallback', value, 'AI_API_KEY ausente', Date.now() - started);
    return { value, mode: 'fallback', error: 'AI_API_KEY ausente' };
  }

  try {
    const raw = await chatJson({ system: opts.system, user: opts.user, temperature: opts.temperature });
    const parsed = opts.schema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`Saída fora do schema: ${parsed.error.issues.slice(0, 3).map((i) => i.message).join('; ')}`);
    }
    await logAgent(opts.episodeId, opts.agent, 'ai', parsed.data, undefined, Date.now() - started);
    return { value: parsed.data, mode: 'ai' };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const value = opts.fallback();
    await logAgent(opts.episodeId, opts.agent, 'fallback', value, message, Date.now() - started);
    return { value, mode: 'fallback', error: message };
  }
}
