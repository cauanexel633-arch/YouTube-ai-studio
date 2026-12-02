import { EpisodePlanSchema, type EpisodePlan } from '../schemas';
import { PALETTES, DECOR_TYPES, type Character, type Skill } from '../catalog';
import type { Research } from '../schemas';
import { runAgent, type AgentOutcome } from './base';

export type DirectorInput = {
  episodeId: string;
  theme: string;
  durationSeconds: number;
  audience: string;
  research: Research;
  characters: Character[];
  skills: Skill[];
};

// Agente DIRETOR: estrutura o episódio inteiro (cenas, personagens, skills, falas).
export function runDirector(input: DirectorInput): Promise<AgentOutcome<EpisodePlan>> {
  const cast = input.characters
    .map((c) => `- ${c.id} (${c.name}, ${c.species}): ${c.personality}. Voz: ${c.voice}.`)
    .join('\n');
  const skillList = input.skills.map((s) => `- ${s.id} [${s.kind}]: ${s.description}`).join('\n');

  const sceneCount = Math.min(8, Math.max(3, Math.round(input.durationSeconds / 15)));

  return runAgent({
    episodeId: input.episodeId,
    agent: 'director',
    temperature: 0.8,
    schema: EpisodePlanSchema,
    system: `Você é o DIRETOR de um estúdio de desenhos 2D infantis ORIGINAIS em português do Brasil.
Monte o episódio completo em JSON. Regras:
- Use somente personagens do elenco abaixo e somente skills da lista. Não invente ids.
- Personagens e histórias precisam ser originais. Não use marcas, franquias ou personagens conhecidos.
- Cada episódio tem uma história clara com começo, meio e fim, e uma lição positiva.
- Coordenadas em porcentagem (0 a 100). Personagens em y entre 40 e 72 (estão "de pé" no chão).
- Use decor de tipos: ${DECOR_TYPES.join(', ')}.
- "beats" usam skills. Skills "deslizar" e "caminhar" precisam de "to": {"x","y"}.
- Falas ("dialogue") em português do Brasil, curtas (até 15 palavras), com start e duration dentro da cena.
- As durações das cenas devem somar aproximadamente a duração pedida.
- Background de cada cena: cores hexadecimais; "ink" deve ter bom contraste com "ground".

ELENCO:
${cast}

SKILLS:
${skillList}

Responda SOMENTE com JSON no formato:
{"title": string, "synopsis": string, "lesson": string, "audience": string, "language": "pt-BR",
 "durationSeconds": number,
 "scenes": [{"index": number, "title": string, "durationSeconds": number, "location": string,
   "background": {"top","bottom","ground","accent","ink"},
   "decor": [{"type": string, "x": number, "y": number, "scale": number}],
   "characters": [{"characterId": string, "x": number, "y": number, "scale": number, "facing": 1 | -1}],
   "beats": [{"characterId": string, "skill": string, "start": number, "duration": number, "to"?: {"x","y"}}],
   "dialogue": [{"characterId": string, "start": number, "duration": number, "text": string}]}]}`,
    user: `Tema: ${input.theme}
Faixa etária: ${input.audience} anos
Duração total: ${input.durationSeconds} segundos (cerca de ${sceneCount} cenas)
Ângulo do pesquisador: ${input.research.angle}
Lição: ${input.research.lesson}
Fatos úteis: ${input.research.keyFacts.join(' | ') || 'nenhum'}
Evitar: ${input.research.avoid.join(', ') || 'nada específico'}`,
    fallback: () => templatePlan(input, sceneCount),
  });
}

// Modo determinístico: monta um episódio válido sem IA, a partir do tema.
export function templatePlan(input: DirectorInput, sceneCount: number): EpisodePlan {
  const seed = hash(input.theme);
  const cast = input.characters.length ? input.characters : [];
  const pick = (i: number) => cast[(seed + i) % cast.length];
  const main = pick(0);
  const friend = pick(1);
  const theme = input.theme.trim().slice(0, 60);
  const actions = ['pular-feliz', 'balanco-suave', 'dar-tchau', 'girar-celebrando', 'falar'];
  const per = input.durationSeconds / sceneCount;

  const scenes = Array.from({ length: sceneCount }, (_, i) => {
    const palette = PALETTES[(seed + i) % PALETTES.length];
    const speaker = i % 2 === 0 ? main : friend;
    const other = speaker === main ? friend : main;
    const lines = [
      i === 0
        ? `Oi! Hoje vamos descobrir tudo sobre ${theme}.`
        : i === sceneCount - 1
          ? `Que aventura! Aprendemos juntos sobre ${theme}.`
          : `Olha só, ${other.name}, tem mais coisa sobre ${theme}!`,
      `Vamos juntos, ${other.name}!`,
    ];
    return {
      index: i,
      title: i === 0 ? 'Começo' : i === sceneCount - 1 ? 'Final feliz' : `Descoberta ${i}`,
      durationSeconds: Math.round(per * 10) / 10,
      location: 'cenário',
      background: {
        top: palette.top,
        bottom: palette.bottom,
        ground: palette.ground,
        accent: palette.accent,
        ink: palette.ink,
      },
      decor: [
        { type: i % 2 ? 'cloud' : 'sun', x: 80, y: 18, scale: 1 },
        { type: DECOR_TYPES[(seed + i) % DECOR_TYPES.length], x: 18, y: 68, scale: 0.9 },
      ],
      characters: [
        { characterId: main.id, x: 34, y: 58, scale: 1, facing: 1 },
        { characterId: friend.id, x: 68, y: 60, scale: 0.9, facing: -1 },
      ],
      beats: [
        { characterId: speaker.id, skill: actions[(seed + i) % actions.length], start: 0.3, duration: 1.6 },
        { characterId: other.id, skill: 'respirar', start: 0, duration: Math.max(per, 2) },
      ],
      dialogue: [
        { characterId: speaker.id, start: 0.4, duration: 2.4, text: lines[0] },
        { characterId: other.id, start: Math.min(per - 1.5, 2.8), duration: 1.4, text: lines[1] },
      ],
    };
  });

  return {
    title: `Aventura: ${capitalize(theme)}`,
    synopsis: `${main.name} e ${friend.name} exploram ${theme}.`,
    lesson: 'Curiosidade e amizade',
    audience: input.audience,
    language: 'pt-BR',
    durationSeconds: input.durationSeconds,
    scenes,
  };
}

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

function capitalize(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}
