import { DubbingSchema, type EpisodePlan } from '../schemas';
import type { Character } from '../catalog';
import { runAgent, type AgentOutcome } from './base';

// Agente de DUBLAGEM (roteiro em pt-BR): reescreve as falas de cada cena no
// estilo de cada personagem, em linguagem simples para crianças. Mantém o mesmo
// número de falas por cena; se a IA mudar a contagem, mantém as falas originais.
export async function runDubbing(input: {
  episodeId: string;
  plan: EpisodePlan;
  characters: Character[];
}): Promise<AgentOutcome<EpisodePlan>> {
  const voices = Object.fromEntries(input.characters.map((c) => [c.id, `${c.name}: ${c.voice}`]));
  const scenes = input.plan.scenes.map((s) => ({
    index: s.index,
    lines: s.dialogue.map((l) => ({ speaker: l.characterId, voice: voices[l.characterId] ?? '', text: l.text })),
  }));

  const outcome = await runAgent({
    episodeId: input.episodeId,
    agent: 'dubbing',
    temperature: 0.7,
    schema: DubbingSchema,
    system: `Você é o DUBLADOR em português do Brasil de um desenho infantil. Reescreva cada fala com o tom de voz
do personagem, em frases curtas (até 12 palavras), linguagem simples, natural e amigável.
Mantenha a MESMA quantidade e ordem de falas em cada cena.
Responda SOMENTE com JSON: {"scenes": [{"index": number, "lines": string[]}]}.`,
    user: `Cenas:\n${JSON.stringify(scenes)}`,
    fallback: () => ({
      scenes: input.plan.scenes.map((s) => ({ index: s.index, lines: s.dialogue.map((l) => l.text) })),
    }),
  });

  const byIndex = new Map(outcome.value.scenes.map((s) => [s.index, s.lines]));
  let kept = 0;
  const plan: EpisodePlan = {
    ...input.plan,
    scenes: input.plan.scenes.map((s) => {
      const lines = byIndex.get(s.index);
      if (!lines || lines.length !== s.dialogue.length) {
        kept++;
        return s;
      }
      return { ...s, dialogue: s.dialogue.map((l, i) => ({ ...l, text: lines[i] })) };
    }),
  };

  return { ...outcome, value: plan, error: kept ? `${kept} cena(s) mantiveram as falas originais` : outcome.error };
}
