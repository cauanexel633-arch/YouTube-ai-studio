import { sql } from './db';
import { loadCatalog } from './catalog';
import { runResearcher } from './agents/researcher';
import { runDirector } from './agents/director';
import { normalizePlan } from './agents/production';
import { runColor } from './agents/color';
import { runDubbing } from './agents/dubbing';
import { runReviewer } from './agents/reviewer';

export const AUDIENCES = ['3-6', '6-9'] as const;

export type CreateInput = {
  theme: string;
  durationSeconds: number;
  audience: string;
  source: string;
};

export type CreateResult = {
  id: string;
  status: 'queued' | 'needs_review' | 'failed';
  title: string | null;
  agents: Record<string, 'ai' | 'fallback'>;
  notes: string[];
  error?: string;
};

/**
 * Pipeline completo de produção de um episódio:
 *   pesquisador -> diretor -> produção -> colorista -> dublador -> revisor -> fila de render
 * Cada etapa é registrada em agent_runs. Se a IA falhar, a etapa usa o fallback.
 */
export async function createEpisode(input: CreateInput): Promise<CreateResult> {
  const theme = input.theme.trim();
  const duration = input.durationSeconds;

  const [row] = await sql`
    INSERT INTO episodes (theme, audience, duration_seconds, source, status)
    VALUES (${theme}, ${input.audience}, ${duration}, ${input.source}, 'planning')
    RETURNING id`;
  const episodeId: string = row.id;

  try {
    const catalog = await loadCatalog();

    const research = await runResearcher({ episodeId, theme, audience: input.audience, durationSeconds: duration });

    const directed = await runDirector({
      episodeId,
      theme,
      durationSeconds: duration,
      audience: input.audience,
      research: research.value,
      characters: catalog.characters,
      skills: catalog.skills,
    });
    const first = normalizePlan(directed.value, catalog, duration);

    const colored = await runColor({ episodeId, plan: first.plan });
    const dubbed = await runDubbing({ episodeId, plan: colored.value, characters: catalog.characters });
    const final = normalizePlan(dubbed.value, catalog, duration);

    const review = await runReviewer({ episodeId, plan: final.plan });
    const approved = review.value.approved;
    const status = approved ? 'queued' : 'needs_review';

    await sql`
      UPDATE episodes
         SET title = ${final.plan.title},
             plan = ${JSON.stringify(final.plan)}::jsonb,
             brief = ${JSON.stringify(research.value)}::jsonb,
             review = ${JSON.stringify({ ...review.value, notes: [...first.notes, ...final.notes] })}::jsonb,
             status = ${status},
             error = NULL,
             updated_at = now()
       WHERE id = ${episodeId}`;

    if (approved) {
      await sql`INSERT INTO jobs (episode_id, kind) VALUES (${episodeId}, 'render')`;
    }

    return {
      id: episodeId,
      status,
      title: final.plan.title,
      agents: {
        researcher: research.mode,
        director: directed.mode,
        color: colored.mode,
        dubbing: dubbed.mode,
        reviewer: review.mode,
      },
      notes: [...first.notes, ...final.notes, ...review.value.issues],
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await sql`UPDATE episodes SET status = 'failed', error = ${message}, updated_at = now() WHERE id = ${episodeId}`;
    return { id: episodeId, status: 'failed', title: null, agents: {}, notes: [], error: message };
  }
}
