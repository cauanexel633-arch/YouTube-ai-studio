import StudioDashboard from './studio-dashboard';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  return (
    <>
      <section className="card">
        <h2>Estúdio de desenhos 2D infantis originais</h2>
        <p className="muted" style={{ margin: 0 }}>
          Um tema vira um episódio completo: o pesquisador define o ângulo, o diretor estrutura as cenas, o colorista
          escolhe as cores, o dublador escreve as falas em português e o revisor checa segurança e originalidade. Depois
          o worker renderiza o MP4.
        </p>
      </section>
      <StudioDashboard />
    </>
  );
}
