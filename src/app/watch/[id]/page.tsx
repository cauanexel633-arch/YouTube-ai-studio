import { notFound } from 'next/navigation';
import { getEpisode, STATUS_TEXT } from '@/lib/episodes';

export const dynamic = 'force-dynamic';

export default async function WatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const episode = await getEpisode(id);
  if (!episode) notFound();

  const ready = episode.status === 'ready' && episode.video_url;
  const title = episode.title ?? episode.theme;
  const plan = episode.plan as { scenes?: { title: string; durationSeconds: number }[]; lesson?: string } | null;

  return (
    <>
      {!ready && <meta httpEquiv="refresh" content="10" />}

      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <span className={`badge ${episode.status}`}>{episode.status}</span>
        </div>
        {plan?.lesson && <p className="muted">Lição: {plan.lesson}</p>}
      </section>

      {ready ? (
        <section className="card">
          <video className="video" controls playsInline preload="metadata" src={episode.video_url as string} />
          <div className="row" style={{ marginTop: 12 }}>
            <a className="btn" href={`/api/episodes/${id}/download`}>Baixar MP4</a>
          </div>
        </section>
      ) : (
        <section className="card">
          <p>{STATUS_TEXT[episode.status] ?? episode.status}</p>
          <p className="muted">Esta página se atualiza sozinha a cada 10 segundos.</p>
          {episode.error && <p className="error">{String(episode.error)}</p>}
        </section>
      )}

      {Array.isArray(plan?.scenes) && plan.scenes.length > 0 && (
        <section className="card">
          <h2>Cenas</h2>
          <ol className="list">
            {plan.scenes.map((s, i) => (
              <li key={i}>
                <span>{i + 1}. {s.title}</span>
                <span className="muted">{s.durationSeconds.toFixed(1)} s</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
