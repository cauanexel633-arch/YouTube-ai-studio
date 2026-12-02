import { z } from 'zod';
import { createEpisode, AUDIENCES } from './pipeline';
import { getEpisode, episodeSummary } from './episodes';
import { loadCatalog } from './catalog';

// Ferramentas expostas ao cliente MCP (sua IA conectada).
export const TOOLS = [
  {
    name: 'create_video',
    description:
      'Cria um episódio 2D infantil ORIGINAL a partir de um tema. O diretor estrutura o vídeo inteiro. ' +
      'Devolve watch_url (visualização) e download_url (MP4). O MP4 fica pronto quando a renderização termina; ' +
      'use get_video_status para acompanhar.',
    inputSchema: {
      type: 'object',
      properties: {
        theme: { type: 'string', minLength: 3, maxLength: 300, description: 'Tema do vídeo, em português.' },
        duration_seconds: { type: 'integer', minimum: 20, maximum: 180, default: 60, description: 'Duração aproximada.' },
        audience: { type: 'string', enum: [...AUDIENCES], default: '3-6', description: 'Faixa etária.' },
      },
      required: ['theme'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_video_status',
    description: 'Mostra o status de um episódio criado e os links de visualização e download.',
    inputSchema: {
      type: 'object',
      properties: { episode_id: { type: 'string', description: 'ID devolvido por create_video.' } },
      required: ['episode_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_characters',
    description: 'Lista o banco de personagens originais disponíveis para os episódios.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'list_skills',
    description: 'Lista o banco de skills de animação (pular, balançar, falar, caminhar etc.).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
] as const;

const CreateArgs = z.object({
  theme: z.string().trim().min(3).max(300),
  duration_seconds: z.number().int().min(20).max(180).default(60),
  audience: z.enum(AUDIENCES).default('3-6'),
});

const StatusArgs = z.object({ episode_id: z.string().min(1) });

export type ToolContext = { origin: string; tokenName: string };

export type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean };

const ok = (data: unknown): ToolResult => ({
  content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
});

export async function callTool(name: string, rawArgs: unknown, ctx: ToolContext): Promise<ToolResult> {
  switch (name) {
    case 'create_video': {
      const args = CreateArgs.parse(rawArgs ?? {});
      const result = await createEpisode({
        theme: args.theme,
        durationSeconds: args.duration_seconds,
        audience: args.audience,
        source: `mcp:${ctx.tokenName}`,
      });
      const row = await getEpisode(result.id);
      return ok({
        ...(row ? episodeSummary(row, ctx.origin) : { episode_id: result.id, status: result.status }),
        title: result.title,
        agents: result.agents,
        notes: result.notes,
        error: result.error,
      });
    }
    case 'get_video_status': {
      const args = StatusArgs.parse(rawArgs ?? {});
      const row = await getEpisode(args.episode_id);
      if (!row) return { content: [{ type: 'text', text: 'Episódio não encontrado.' }], isError: true };
      return ok(episodeSummary(row, ctx.origin));
    }
    case 'list_characters': {
      const { characters } = await loadCatalog();
      return ok(characters.map(({ id, name, species, personality }) => ({ id, name, species, personality })));
    }
    case 'list_skills': {
      const { skills } = await loadCatalog();
      return ok(skills.map(({ id, name, kind, description }) => ({ id, name, kind, description })));
    }
    default:
      return { content: [{ type: 'text', text: `Ferramenta desconhecida: ${name}` }], isError: true };
  }
}
