import charactersJson from '../../shared/characters.json';
import skillsJson from '../../shared/skills.json';
import palettesJson from '../../shared/palettes.json';
import { sql } from './db';

export type Character = {
  id: string;
  name: string;
  species: string;
  shape: string;
  color: string;
  accent: string;
  accessory: string;
  personality: string;
  voice: string;
};

export type Skill = {
  id: string;
  name: string;
  kind: string;
  description: string;
  defaults: Record<string, number>;
};

export type Palette = { name: string; top: string; bottom: string; ground: string; accent: string; ink: string };

export const PALETTES = palettesJson.presets as Palette[];
export const DECOR_TYPES = palettesJson.rules.decorTypes as string[];
export const MIN_INK_CONTRAST = palettesJson.rules.minInkContrast;

/**
 * Banco de personagens e skills. Lê do Neon; se o banco estiver indisponível,
 * usa os arquivos em shared/ (mesma fonte da seed).
 */
export async function loadCatalog(): Promise<{ characters: Character[]; skills: Skill[] }> {
  try {
    const [c, s] = await Promise.all([
      sql`SELECT data FROM characters ORDER BY id`,
      sql`SELECT data FROM skills ORDER BY id`,
    ]);
    if (c.length && s.length) {
      return { characters: c.map((r) => r.data as Character), skills: s.map((r) => r.data as Skill) };
    }
  } catch {
    // cai no fallback abaixo
  }
  return {
    characters: charactersJson as Character[],
    skills: skillsJson as Skill[],
  };
}
