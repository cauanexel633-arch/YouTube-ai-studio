import { z } from 'zod';

// Contratos entre os agentes. Tudo que um agente devolve passa por estes schemas.

export const HEX = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'cor no formato #rrggbb');

export const BackgroundSchema = z.object({
  top: HEX,
  bottom: HEX,
  ground: HEX,
  accent: HEX,
  ink: HEX,
});

export const DecorSchema = z.object({
  type: z.string(),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  scale: z.number().min(0.3).max(2).default(1),
});

export const PlacementSchema = z.object({
  characterId: z.string(),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  scale: z.number().min(0.3).max(2).default(1),
  facing: z.number().default(1),
});

export const BeatSchema = z.object({
  characterId: z.string(),
  skill: z.string(),
  start: z.number().min(0),
  duration: z.number().min(0.1).max(30).default(1),
  to: z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).optional(),
  params: z.record(z.string(), z.number()).optional(),
});

export const LineSchema = z.object({
  characterId: z.string(),
  start: z.number().min(0),
  duration: z.number().min(0.5).max(20).default(2),
  text: z.string().min(1).max(200),
});

export const SceneSchema = z.object({
  index: z.number().int().min(0).default(0),
  title: z.string().min(1).max(80),
  durationSeconds: z.number().min(2).max(40),
  location: z.string().max(80).default(''),
  background: BackgroundSchema,
  decor: z.array(DecorSchema).default([]),
  characters: z.array(PlacementSchema).min(1),
  beats: z.array(BeatSchema).default([]),
  dialogue: z.array(LineSchema).default([]),
});

export const EpisodePlanSchema = z.object({
  title: z.string().min(3).max(90),
  synopsis: z.string().max(400).default(''),
  lesson: z.string().max(200).default(''),
  audience: z.string().default('3-6'),
  language: z.string().default('pt-BR'),
  durationSeconds: z.number().min(10).max(600).default(60),
  scenes: z.array(SceneSchema).min(2).max(12),
});

export type Background = z.infer<typeof BackgroundSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type EpisodePlan = z.infer<typeof EpisodePlanSchema>;

export const ResearchSchema = z.object({
  keyFacts: z.array(z.string().max(200)).max(5).default([]),
  angle: z.string().max(300),
  lesson: z.string().max(200),
  avoid: z.array(z.string().max(120)).max(10).default([]),
});
export type Research = z.infer<typeof ResearchSchema>;

export const ColorSchema = z.object({
  scenes: z.array(z.object({ index: z.number().int().min(0), background: BackgroundSchema })),
});

export const DubbingSchema = z.object({
  scenes: z.array(
    z.object({
      index: z.number().int().min(0),
      lines: z.array(z.string().min(1).max(200)),
    }),
  ),
});

export const ReviewSchema = z.object({
  approved: z.boolean(),
  ageAppropriate: z.boolean(),
  issues: z.array(z.string().max(200)).default([]),
});
export type Review = z.infer<typeof ReviewSchema>;
