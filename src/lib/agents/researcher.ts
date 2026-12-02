import { ResearchSchema, type Research } from '../schemas';
import { runAgent, type AgentOutcome } from './base';

// Agente PESQUISADOR: define o ângulo educativo, fatos simples e temas a evitar.
export function runResearcher(input: {
  episodeId: string;
  theme: string;
  audience: string;
  durationSeconds: number;
}): Promise<AgentOutcome<Research>> {
  return runAgent({
    episodeId: input.episodeId,
    agent: 'researcher',
    temperature: 0.5,
    schema: ResearchSchema,
    system: `Você é o PESQUISADOR de um estúdio de desenhos 2D infantis originais em português do Brasil.
Seu trabalho: dado um tema, definir o ângulo do episódio, até 5 fatos simples e verdadeiros
(adequados à faixa etária), uma lição (valor positivo) e temas que devem ser evitados.
Nunca sugira medo, violência, preconceito, marcas famosas ou personagens de outras obras.
Responda SOMENTE com JSON: {"keyFacts": string[], "angle": string, "lesson": string, "avoid": string[]}.`,
    user: `Tema: ${input.theme}
Faixa etária: ${input.audience} anos
Duração do episódio: ${input.durationSeconds} segundos`,
    fallback: () => ({
      keyFacts: [],
      angle: `Descobrir sobre ${input.theme} com curiosidade e amizade`,
      lesson: 'Curiosidade e cooperação',
      avoid: ['violência', 'medo excessivo', 'marcas comerciais'],
    }),
  });
}
