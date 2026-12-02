// Aplica as migrações SQL em db/migrations e sincroniza os bancos de
// personagens e skills a partir de shared/*.json.
// Uso: npm run db:migrate   (requer DATABASE_URL)
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL não definida. Configure no .env ou no painel da Vercel.');
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

try {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);

  const dir = path.join(root, 'db', 'migrations');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const { rows } = await client.query('SELECT name FROM schema_migrations');
  const applied = new Set(rows.map((r) => r.name));

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`- ${file} (já aplicada)`);
      continue;
    }
    const sql = await readFile(path.join(dir, file), 'utf8');
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      await client.query('COMMIT');
      console.log(`+ ${file} aplicada`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    }
  }

  // Seed: personagens e skills (upsert, para manter o banco igual ao repositório).
  const characters = JSON.parse(await readFile(path.join(root, 'shared', 'characters.json'), 'utf8'));
  const skills = JSON.parse(await readFile(path.join(root, 'shared', 'skills.json'), 'utf8'));

  for (const c of characters) {
    await client.query(
      `INSERT INTO characters (id, data) VALUES ($1, $2)
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
      [c.id, JSON.stringify(c)],
    );
  }
  for (const s of skills) {
    await client.query(
      `INSERT INTO skills (id, data) VALUES ($1, $2)
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
      [s.id, JSON.stringify(s)],
    );
  }
  console.log(`Banco de personagens: ${characters.length} | Banco de skills: ${skills.length}`);
} finally {
  await client.end();
}
