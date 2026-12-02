import { ColorSchema, type Background, type EpisodePlan } from '../schemas';
import { MIN_INK_CONTRAST, PALETTES } from '../catalog';
import { runAgent, type AgentOutcome } from './base';

// Contraste WCAG entre duas cores hexadecimais.
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

// Uma paleta é aceita se o texto (ink) tem contraste suficiente sobre o chão e o céu.
export function isValidBackground(bg: Background): boolean {
  return contrast(bg.ink, bg.ground) >= MIN_INK_CONTRAST && contrast(bg.ink, bg.bottom) >= MIN_INK_CONTRAST;
}

// Agente COLORISTA (ator de cores): propõe a paleta de cada cena. Só aceita
// paletas que passam na checagem de contraste; caso contrário mantém a original.
export async function runColor(input: {
  episodeId: string;
  plan: EpisodePlan;
}): Promise<AgentOutcome<EpisodePlan>> {
  const scenes = input.plan.scenes.map((s) => ({
    index: s.index,
    title: s.title,
    current: s.background,
  }));

  const outcome = await runAgent({
    episodeId: input.episodeId,
    agent: 'color',
    temperature: 0.9,
    schema: ColorSchema,
    system: `Você é o ATOR DE CORES de um estúdio de desenhos 2D infantis. Para cada cena, proponha uma paleta
alegre e suave: top (céu, topo), bottom (céu, base), ground (chão), accent (detalhes) e ink (contorno e texto).
Regra obrigatória: "ink" precisa ter contraste forte com "ground" e "bottom" (use cores escuras para ink quando o fundo é claro).
Responda SOMENTE com JSON: {"scenes": [{"index": number, "background": {"top","bottom","ground","accent","ink"}}]}.`,
    user: `Cenas:\n${JSON.stringify(scenes)}`,
    fallback: () => ({
      scenes: input.plan.scenes.map((s) => ({ index: s.index, background: s.background })),
    }),
  });

  const byIndex = new Map(outcome.value.scenes.map((s) => [s.index, s.background]));
  let rejected = 0;
  const plan: EpisodePlan = {
    ...input.plan,
    scenes: input.plan.scenes.map((s, i) => {
      const proposed = byIndex.get(s.index);
      if (proposed && isValidBackground(proposed)) return { ...s, background: proposed };
      if (proposed) rejected++;
      // Se a proposta não passou na checagem, usa uma paleta pronta de contraste garantido.
      if (!isValidBackground(s.background)) {
        const p = PALETTES[i % PALETTES.length];
        return { ...s, background: { top: p.top, bottom: p.bottom, ground: p.ground, accent: p.accent, ink: p.ink } };
      }
      return s;
    }),
  };

  if (rejected > 0) {
    return { ...outcome, value: plan, error: `${rejected} paleta(s) rejeitada(s) pela checagem de contraste` };
  }
  return { ...outcome, value: plan };
}
