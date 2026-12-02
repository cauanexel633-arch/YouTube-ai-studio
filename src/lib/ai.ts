// Adaptador de IA gratuita. Usa a API de chat compatível com OpenAI, que é
// oferecida por Groq, Google Gemini (tier gratuito), OpenRouter e outros.
// Trocar de provedor é só mudar AI_BASE_URL, AI_MODEL e AI_API_KEY.

export function aiConfigured(): boolean {
  return Boolean(process.env.AI_API_KEY);
}

function parseJsonLoose(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error('O modelo não retornou JSON válido.');
  }
}

export async function chatJson(opts: {
  system: string;
  user: string;
  temperature?: number;
  timeoutMs?: number;
}): Promise<unknown> {
  const key = process.env.AI_API_KEY;
  if (!key) throw new Error('AI_API_KEY não configurada.');

  const baseUrl = (process.env.AI_BASE_URL ?? 'https://api.groq.com/openai/v1').replace(/\/$/, '');
  const model = process.env.AI_MODEL ?? 'llama-3.3-70b-versatile';

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      temperature: opts.temperature ?? 0.7,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: opts.system },
        { role: 'user', content: opts.user },
      ],
    }),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 25_000),
  });

  if (!res.ok) {
    const detail = (await res.text()).slice(0, 200);
    throw new Error(`Provedor de IA respondeu ${res.status}: ${detail}`);
  }

  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== 'string') throw new Error('Resposta do provedor sem conteúdo.');
  return parseJsonLoose(text);
}
