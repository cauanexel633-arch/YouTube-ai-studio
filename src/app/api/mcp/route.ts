import { authenticate, unauthorized } from '@/lib/auth';
import { appOrigin } from '@/lib/episodes';
import { TOOLS, callTool } from '@/lib/mcp';

// Endpoint MCP (Streamable HTTP, JSON-RPC 2.0, sem estado).
// Cliente MCP: POST https://SEU-APP/api/mcp  com  Authorization: Bearer <token>
export const runtime = 'nodejs';
export const maxDuration = 60;

const PROTOCOL_VERSION = '2025-03-26';
const SERVER_INFO = { name: 'youtube-ai-studio', version: '0.1.0' };

type RpcMessage = { jsonrpc?: string; id?: string | number | null; method?: string; params?: any };
type RpcResponse = { jsonrpc: '2.0'; id: string | number | null; result?: unknown; error?: { code: number; message: string } };

const rpcError = (id: string | number | null, code: number, message: string): RpcResponse => ({
  jsonrpc: '2.0',
  id,
  error: { code, message },
});

async function handle(msg: RpcMessage, ctx: { origin: string; tokenName: string }): Promise<RpcResponse | null> {
  // Notificações (sem id) não recebem resposta.
  if (msg.id === undefined) return null;
  const id = msg.id;

  try {
    switch (msg.method) {
      case 'initialize':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: PROTOCOL_VERSION,
            capabilities: { tools: {} },
            serverInfo: SERVER_INFO,
            instructions:
              'Use create_video com um tema para gerar um episódio 2D infantil original. ' +
              'A resposta traz watch_url (visualização) e download_url (MP4).',
          },
        };
      case 'ping':
        return { jsonrpc: '2.0', id, result: {} };
      case 'tools/list':
        return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
      case 'tools/call': {
        const name = msg.params?.name;
        if (typeof name !== 'string') return rpcError(id, -32602, 'Parâmetro "name" ausente.');
        const result = await callTool(name, msg.params?.arguments, ctx);
        return { jsonrpc: '2.0', id, result };
      }
      default:
        return rpcError(id, -32601, `Método não suportado: ${msg.method ?? '(vazio)'}`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // Erros de ferramenta voltam como resultado com isError, conforme o MCP.
    if (msg.method === 'tools/call') {
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: message }], isError: true } };
    }
    return rpcError(id, -32603, message);
  }
}

export async function POST(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json(rpcError(null, -32700, 'JSON inválido.'), { status: 400 });
  }

  const ctx = { origin: appOrigin(req), tokenName: auth.name };
  const messages = (Array.isArray(body) ? body : [body]) as RpcMessage[];

  const results: RpcResponse[] = [];
  for (const m of messages) {
    const r = await handle(m, ctx);
    if (r) results.push(r);
  }

  // Só notificações: resposta vazia, como manda o transporte HTTP do MCP.
  if (results.length === 0) return new Response(null, { status: 202 });
  return Response.json(Array.isArray(body) ? results : results[0]);
}

export async function GET(): Promise<Response> {
  return new Response('Use POST com mensagens JSON-RPC do MCP.', {
    status: 405,
    headers: { allow: 'POST' },
  });
}
