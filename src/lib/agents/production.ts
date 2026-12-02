import type { EpisodePlan, Scene } from '../schemas';
import type { Character, Skill } from '../catalog';
import { DECOR_TYPES } from '../catalog';

// Agente de PRODUÇÃO (técnico, sem IA): normaliza o plano do diretor para que
// o renderizador consiga executá-lo. Ajusta durações ao total pedido, remove
// referências a personagens/skills inexistentes e mantém tudo dentro dos limites.
export function normalizePlan(
  input: EpisodePlan,
  catalog: { characters: Character[]; skills: Skill[] },
  targetSeconds: number,
): { plan: EpisodePlan; notes: string[] } {
  const notes: string[] = [];
  const charIds = new Set(catalog.characters.map((c) => c.id));
  const skillIds = new Set(catalog.skills.map((s) => s.id));
  const fallbackChar = catalog.characters[0]?.id;

  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, Number.isFinite(v) ? v : a));
  const round1 = (v: number) => Math.round(v * 10) / 10;

  // 1) Durações: ajusta as cenas para somar o alvo.
  const rawTotal = input.scenes.reduce((n, s) => n + s.durationSeconds, 0) || 1;
  const factor = targetSeconds / rawTotal;
  if (Math.abs(factor - 1) > 0.05) notes.push(`durações ajustadas (fator ${factor.toFixed(2)})`);

  const scenes: Scene[] = input.scenes.map((scene, i) => {
    const dur = clamp(round1(scene.durationSeconds * factor), 2, 40);

    const characters = scene.characters
      .filter((p) => {
        const ok = charIds.has(p.characterId);
        if (!ok) notes.push(`personagem desconhecido removido: ${p.characterId}`);
        return ok;
      })
      .map((p) => ({
        ...p,
        x: clamp(p.x, 5, 95),
        y: clamp(p.y, 35, 75),
        scale: clamp(p.scale, 0.5, 1.6),
        facing: p.facing < 0 ? -1 : 1,
      }));
    if (!characters.length && fallbackChar) {
      characters.push({ characterId: fallbackChar, x: 50, y: 62, scale: 1, facing: 1 });
      notes.push(`cena ${i} sem personagem válido: adicionado personagem padrão`);
    }
    const present = new Set(characters.map((c) => c.characterId));

    const beats = scene.beats
      .filter((b) => {
        const ok = present.has(b.characterId) && skillIds.has(b.skill);
        if (!ok) notes.push(`beat inválido removido (${b.characterId} / ${b.skill})`);
        return ok;
      })
      .map((b) => {
        const start = clamp(b.start, 0, dur);
        return {
          ...b,
          start: round1(start),
          duration: round1(clamp(b.duration, 0.1, Math.max(0.1, dur - start))),
          to: b.to ? { x: clamp(b.to.x, 5, 95), y: clamp(b.to.y, 35, 75) } : undefined,
        };
      });

    const dialogue = scene.dialogue
      .filter((l) => present.has(l.characterId) && l.text.trim().length > 0)
      .map((l) => {
        const start = clamp(l.start, 0, dur);
        return {
          ...l,
          text: l.text.trim().slice(0, 180),
          start: round1(start),
          duration: round1(clamp(l.duration, 0.5, Math.max(0.5, dur - start))),
        };
      });

    const decor = scene.decor
      .filter((d) => {
        const ok = DECOR_TYPES.includes(d.type);
        if (!ok) notes.push(`decor desconhecido removido: ${d.type}`);
        return ok;
      })
      .map((d) => ({ ...d, x: clamp(d.x, 0, 100), y: clamp(d.y, 0, 100), scale: clamp(d.scale, 0.3, 2) }));

    return { ...scene, index: i, durationSeconds: dur, characters, beats, dialogue, decor };
  });

  const total = round1(scenes.reduce((n, s) => n + s.durationSeconds, 0));
  return {
    plan: {
      ...input,
      title: input.title.trim() || 'Episódio sem título',
      language: 'pt-BR',
      durationSeconds: total,
      scenes,
    },
    notes,
  };
}
