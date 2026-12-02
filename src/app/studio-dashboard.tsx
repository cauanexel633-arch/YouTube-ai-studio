'use client';

import { useEffect, useState, type FormEvent } from 'react';

type Episode = {
  episode_id: string;
  title: string | null;
  theme: string;
  status: string;
  status_message: string;
  watch_url: string;
  download_url: string;
  created_at: string;
};

type Character = { id: string; name: string; species: string; personality: string; color: string; accent: string };
type Skill = { id: string; name: string; description: string };

const TOKEN_KEY = 'yas-token';

// Acesso à sessionStorage protegido: em janelas privadas ou com dados bloqueados, pode lançar erro.
const readToken = (): string => {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? '';
  } catch {
    return '';
  }
};
const saveToken = (t: string) => {
  try {
    sessionStorage.setItem(TOKEN_KEY, t);
  } catch {
    /* sem persistência: o token fica só nesta tela */
  }
};

export default function StudioDashboard() {
  const [token, setToken] = useState('');
  const [theme, setTheme] = useState('');
  const [duration, setDuration] = useState(60);
  const [audience, setAudience] = useState('3-6');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [created, setCreated] = useState<Episode | null>(null);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://SEU-APP.vercel.app';

  useEffect(() => {
    setToken(readToken());
    fetch('/api/catalog')
      .then((r) => r.json())
      .then((d) => {
        setCharacters(d.characters ?? []);
        setSkills(d.skills ?? []);
      })
      .catch(() => undefined);
  }, []);

  const authHeaders = (): HeadersInit => ({ authorization: `Bearer ${token}`, 'content-type': 'application/json' });

  async function refresh() {
    if (!token) return;
    const res = await fetch('/api/episodes', { headers: authHeaders() });
    if (res.ok) setEpisodes((await res.json()).episodes ?? []);
    else setMessage({ kind: 'error', text: 'Token inválido ou ausente.' });
  }

  useEffect(() => {
    if (token) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/episodes', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ theme, duration_seconds: duration, audience }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Erro ${res.status}`);
      setCreated(data);
      setMessage({ kind: 'ok', text: 'Episódio criado. Acompanhe pelos links abaixo.' });
      refresh();
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : 'Falha ao criar.' });
    } finally {
      setBusy(false);
    }
  }

  const mcpConfig = `{
  "mcpServers": {
    "youtube-ai-studio": {
      "url": "${origin}/api/mcp",
      "headers": { "Authorization": "Bearer SEU_TOKEN" }
    }
  }
}`;

  return (
    <>
      <section className="card">
        <h2>Acesso</h2>
        <div className="field">
          <label htmlFor="token">Token (gerado com npm run db:token)</label>
          <input
            id="token"
            type="password"
            value={token}
            placeholder="yas_..."
            onChange={(e) => {
              setToken(e.target.value);
              saveToken(e.target.value);
            }}
          />
        </div>
      </section>

      <div className="grid-2">
        <section className="card">
          <h2>Novo episódio</h2>
          <form onSubmit={onCreate}>
            <div className="field">
              <label htmlFor="theme">Tema</label>
              <textarea
                id="theme"
                rows={3}
                required
                minLength={3}
                maxLength={300}
                value={theme}
                placeholder="Ex.: por que as folhas mudam de cor no outono"
                onChange={(e) => setTheme(e.target.value)}
              />
            </div>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="duration">Duração</label>
                <select id="duration" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                  <option value={30}>30 segundos</option>
                  <option value={60}>1 minuto</option>
                  <option value={90}>1 min 30 s</option>
                  <option value={120}>2 minutos</option>
                  <option value={180}>3 minutos</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="audience">Faixa etária</label>
                <select id="audience" value={audience} onChange={(e) => setAudience(e.target.value)}>
                  <option value="3-6">3 a 6 anos</option>
                  <option value="6-9">6 a 9 anos</option>
                </select>
              </div>
            </div>
            <div className="row">
              <button className="btn" type="submit" disabled={busy || !token || theme.trim().length < 3}>
                {busy ? 'Os agentes estão trabalhando…' : 'Criar episódio'}
              </button>
              {!token && <span className="muted">Informe o token para criar.</span>}
            </div>
          </form>
          {message && <p className={message.kind === 'ok' ? 'ok' : 'error'}>{message.text}</p>}
          {created && (
            <div className="mini" style={{ marginTop: 12 }}>
              <strong>{created.title ?? created.theme}</strong>
              <p className="muted" style={{ margin: '4px 0 8px' }}>{created.status_message}</p>
              <div className="row">
                <a className="btn ghost" href={created.watch_url} target="_blank" rel="noreferrer">Visualizar</a>
                <a className="btn" href={created.download_url}>Baixar MP4</a>
              </div>
            </div>
          )}
        </section>

        <section className="card">
          <h2>Conectar uma IA via MCP</h2>
          <p className="muted">Configure o cliente MCP com a URL e o token. A IA chama <code>create_video</code> com o tema.</p>
          <pre className="code">{mcpConfig}</pre>
        </section>
      </div>

      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0 }}>Episódios</h2>
          <button className="btn ghost" onClick={refresh} disabled={!token}>Atualizar</button>
        </div>
        {episodes.length === 0 ? (
          <p className="muted" style={{ marginTop: 12 }}>Nenhum episódio ainda.</p>
        ) : (
          <ul className="list" style={{ marginTop: 12 }}>
            {episodes.map((ep) => (
              <li key={ep.episode_id}>
                <span>
                  <strong>{ep.title ?? ep.theme}</strong>{' '}
                  <span className={`badge ${ep.status}`}>{ep.status}</span>
                </span>
                <span className="row">
                  <a href={ep.watch_url} target="_blank" rel="noreferrer">ver</a>
                  <a href={ep.download_url}>mp4</a>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid-2">
        <section className="card">
          <h2>Banco de personagens ({characters.length})</h2>
          <div className="cards">
            {characters.map((c) => (
              <div className="mini" key={c.id}>
                <span className="swatch" style={{ background: c.color }} />{' '}
                <span className="swatch" style={{ background: c.accent }} />
                <p style={{ margin: '8px 0 2px' }}><strong>{c.name}</strong> · {c.species}</p>
                <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>{c.personality}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="card">
          <h2>Banco de skills ({skills.length})</h2>
          <ul className="list">
            {skills.map((s) => (
              <li key={s.id}>
                <span><strong>{s.name}</strong></span>
                <span className="muted" style={{ maxWidth: 520 }}>{s.description}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
