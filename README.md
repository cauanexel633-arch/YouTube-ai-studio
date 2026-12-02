# YouTube AI Studio

Estúdio de desenhos 2D infantis **originais**. Um tema entra por uma IA conectada via **MCP** (ou pelo dashboard), os agentes montam o episódio inteiro, o worker renderiza um **MP4** e o sistema devolve dois links: **visualização** e **download**.

## Como funciona

```
IA (cliente MCP) ──► POST /api/mcp  (Bearer token)
                        │
                        ▼
   pesquisador → diretor → produção → colorista → dublador (pt-BR) → revisor
                        │                                    │
                        ▼                                    ▼
              Neon (episodes, agent_runs, jobs)      reprova? status needs_review
                        │
                        ▼
        worker de renderização (Docker: resvg + ffmpeg)
                        │  SKIP LOCKED na fila do Neon
                        ▼
     Vercel Blob (MP4) ──► /watch/{id}  e  /api/episodes/{id}/download
```

| Peça | Onde roda | Tecnologia |
|---|---|---|
| Dashboard, API, MCP, agentes | Vercel | Next.js 15, TypeScript |
| Banco (projetos, agentes, fila, personagens, skills, tokens) | Neon | PostgreSQL |
| Renderização 2D + MP4 | Worker em Docker (fora da Vercel) | resvg (SVG → PNG) + ffmpeg (H.264) |
| Armazenamento dos MP4 | Vercel Blob (store público) | `@vercel/blob` |
| IA | Provedor gratuito | API compatível com OpenAI (Groq por padrão; Gemini ou OpenRouter) |

### Por que o worker fica fora da Vercel

Funções serverless da Vercel não trazem `ffmpeg` e têm limite de tempo. A renderização acontece num worker separado (Docker) que lê a mesma fila no Neon. Qualquer host de contêiner serve (Render, Fly.io, Railway, uma VM ou seu computador).

## Agentes

| Agente | Papel | Fallback sem IA |
|---|---|---|
| Pesquisador | Ângulo educativo, fatos simples, temas a evitar | Ângulo genérico |
| Diretor | Estrutura o episódio: cenas, personagens, skills, falas | Roteiro-modelo determinístico |
| Produção | Normaliza durações e referências (sem IA) | — |
| Colorista | Paleta de cada cena, validada por contraste WCAG | Paletas prontas |
| Dublador | Falas em português do Brasil, curtas, no tom de cada personagem | Falas do diretor |
| Revisor | Segurança infantil e originalidade (bloqueia obras protegidas) | Só regras fixas |

Cada execução é registrada em `agent_runs`, com modo (`ai` ou `fallback`) e erro. Se a IA estiver indisponível, o sistema continua produzindo.

## Bancos de personagens e skills

- `shared/characters.json`: 6 personagens **originais** (Nuvi, Dóris, Tico, Lulu, Bento e Zuza), com forma, cores, acessório e personalidade. Tudo é desenhado por código.
- `shared/skills.json`: 11 skills de animação (pular, balançar, girar, tremer, falar, caminhar, deslizar, aparecer, sumir, respirar, dar tchau).
- `npm run db:migrate` sincroniza os dois bancos no Neon. Para acrescentar personagens ou skills, edite os JSON e rode a migração de novo.

## Configurar (passo a passo)

1. **Neon**: crie um projeto e copie a `DATABASE_URL` (com `sslmode=require`).
2. **IA gratuita**: crie uma chave no provedor escolhido (ex.: Groq). Preencha `AI_API_KEY`. Para trocar de provedor, altere `AI_BASE_URL` e `AI_MODEL` (veja `.env.example`). Confira os modelos gratuitos atuais no site do provedor.
3. **Vercel**: importe este repositório. Em *Settings → Environment Variables*, configure as variáveis de `.env.example`. Crie um **Blob store público** e copie o `BLOB_READ_WRITE_TOKEN`. Defina `PUBLIC_APP_URL` com a URL do deploy.
4. **Migração**: localmente, com a `DATABASE_URL` no `.env`, rode:
   ```bash
   npm install
   npm run db:migrate
   ```
5. **Token para sua IA**: `npm run db:token -- "minha-ia"`. O token aparece uma vez. Guarde-o.
6. **Worker de renderização**: na raiz do repositório:
   ```bash
   docker build -f workers/render/Dockerfile -t yas-render .
   docker run -d --restart=unless-stopped --env-file .env yas-render
   ```
   Ele consome a fila do Neon a cada 5 segundos. Para testar sem Docker (precisa de `ffmpeg` no sistema): `npm run render:local -- --episode workers/render/examples/plano-exemplo.json --out video.mp4`.

## Conectar uma IA via MCP

Endpoint: `https://SEU-APP.vercel.app/api/mcp` com o cabeçalho `Authorization: Bearer <token>`. Transporte: HTTP (JSON-RPC 2.0, MCP `2025-03-26`).

Ferramentas expostas:

| Ferramenta | Entrada | Resultado |
|---|---|---|
| `create_video` | `theme` (obrigatório), `duration_seconds` (20 a 180, padrão 60), `audience` (`3-6` ou `6-9`) | `episode_id`, `status`, `watch_url`, `download_url`, `agents`, `notes` |
| `get_video_status` | `episode_id` | status atual e os mesmos links |
| `list_characters` | — | banco de personagens |
| `list_skills` | — | banco de skills |

Exemplo de chamada:

```json
{ "jsonrpc": "2.0", "id": 1, "method": "tools/call",
  "params": { "name": "create_video",
              "arguments": { "theme": "por que as folhas mudam de cor no outono", "duration_seconds": 60 } } }
```

A resposta traz `watch_url` (visualização) e `download_url` (MP4). Enquanto o worker não termina, o `download_url` responde `409` com o status. Use `get_video_status` para acompanhar.

Também há uma API REST com o mesmo token: `GET/POST /api/episodes`, `GET /api/episodes/{id}`. O endpoint público `GET /api/catalog` lista os bancos.

## Desenvolvimento local

```bash
cp .env.example .env        # preencha DATABASE_URL e, se quiser, AI_API_KEY
npm install
npm run db:migrate
npm run dev                 # http://localhost:3000
npm run typecheck
```

## Limites e próximos passos

- **Áudio**: os vídeos saem sem narração. A dublagem já gera o roteiro em pt-BR (legendas nas cenas). Narração (TTS) é o próximo passo, e pode usar um motor local como Piper, no worker.
- **Publicação no YouTube**: ainda não implementada. Exige projeto no Google Cloud, YouTube Data API v3 e OAuth. Vídeos para crianças devem ser marcados como *Made for Kids*.
- **Tempo de geração**: o pipeline de agentes usa a IA gratuita e pode levar alguns segundos por etapa. Em planos gratuitos da Vercel, o limite de execução é menor; por isso o `create_video` só monta o roteiro e a renderização é feita depois, no worker.
- **Limites gratuitos**: provedores gratuitos têm cotas e limites de requisição. Sem IA, o fallback determinístico mantém o sistema funcionando.
- **Monetização**: o sistema prepara e publica vídeos, mas não garante aprovação no YouTube Partner Program nem resultados financeiros. Conteúdo infantil precisa ser original, com história coerente e valor educativo.

Nunca commite segredos. Use `.env` (ignorado pelo Git) ou as variáveis de ambiente da Vercel.
