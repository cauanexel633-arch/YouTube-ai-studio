import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'YouTube AI Studio',
  description: 'Estúdio de desenhos 2D infantis originais com agentes de IA.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <header className="topbar">
          <a href="/" className="brand">🎬 YouTube AI Studio</a>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
