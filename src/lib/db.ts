import { neon } from '@neondatabase/serverless';

// Cliente HTTP do Neon, pensado para funções serverless (Vercel).
// Cada chamada é uma consulta independente, sem conexão persistente.
export type Row = Record<string, any>;

let client: ReturnType<typeof neon> | undefined;

/** Tag de consulta SQL parametrizada: sql`SELECT ... WHERE id = ${id}` */
export function sql(strings: TemplateStringsArray, ...values: unknown[]): Promise<Row[]> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL não configurada.');
  client ??= neon(url);
  return client(strings, ...values) as unknown as Promise<Row[]>;
}
