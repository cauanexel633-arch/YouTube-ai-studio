import { ReviewSchema, type EpisodePlan, type Review } from '../schemas';
import { runAgent, type AgentOutcome } from './base';

// Termos que não podem aparecer em conteúdo infantil (checagem determinística).
// Casam por início de palavra (ex.: "suicid" pega "suicídio") e são exatos para termos curtos.
const UNSAFE_TERMS = [
  'sexo', 'pornô', 'nudez', 'droga', 'cocaína', 'maconha', 'arma de fogo',
  'suicid', 'automutil', 'racis', 'nazi', 'tortura', 'sangue',
];
const UNSAFE_EXACT = [/\bnus?\b/i, /\bnuas?\b/i];

// Marcas e franquias conhecidas: o conteúdo deve ser 100% original.
const PROTECTED_NAMES = [
  'peppa', 'mickey', 'minnie', 'pokémon', 'pokemon', 'bob esponja', 'patrulha canina',
  'galinha pintadinha', 'turma da mônica', 'minions', 'frozen', 'patati', 'ben 10', 'pixar', 'disney',
];

export function ruleCheck(plan: EpisodePlan): string[] {
  const text = [
    plan.title, plan.synopsis, plan.lesson,
    ...plan.scenes.flatMap((s) => [s.title, s.location, ...s.dialogue.map((d) => d.text)]),
  ].join(' ').toLowerCase();

  const issues: string[] = [];
  for (const term of UNSAFE_TERMS) if (text.includes(term)) issues.push(`termo inadequado para crianças: "${term}"`);
  for (const re of UNSAFE_EXACT) if (re.test(text)) issues.push(`termo inadequado para crianças: ${re.source}`);
  for (const name of PROTECTED_NAMES) if (text.includes(name)) issues.push(`referência a obra protegida: "${name}"`);
  return issues;
}

// Agente REVISOR (segurança infantil e originalidade). Combina regras fixas com
// uma avaliação da IA. Sem IA, vale apenas a checagem determinística.
export async function runReviewer(input: {
  episodeId: string;
  plan: EpisodePlan;
}): Promise<AgentOutcome<Review>> {
  const rules = ruleCheck(input.plan);

  const outcome = await runAgent({
    episodeId: input.episodeId,
    agent: 'reviewer',
    temperature: 0.2,
    schema: ReviewSchema,
    system: `Você é o REVISOR de um estúdio de desenhos 2D infantis. Avalie o roteiro quanto a:
(1) adequação para crianças de 3 a 6 anos; (2) originalidade (sem copiar obras, marcas ou personagens conhecidos);
(3) clareza da história e presença de uma lição positiva.
Responda SOMENTE com JSON: {"approved": boolean, "ageAppropriate": boolean, "issues": string[]}.`,
    user: JSON.stringify({ title: input.plan.title, lesson: input.plan.lesson, scenes: input.plan.scenes }),
    fallback: () => ({ approved: rules.length === 0, ageAppropriate: rules.length === 0, issues: rules }),
  });

  const issues = [...rules, ...outcome.value.issues];
  const approved = rules.length === 0 && outcome.value.approved && outcome.value.ageAppropriate;
  return { ...outcome, value: { approved, ageAppropriate: outcome.value.ageAppropriate, issues } };
}
