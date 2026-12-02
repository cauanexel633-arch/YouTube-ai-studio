// Cria um token de acesso para um cliente MCP (ex.: sua IA conectada).
// O token é mostrado UMA vez; no banco fica só o hash SHA-256.
// Uso: npm run db:token -- "minha-ia"
import { randomBytes, createHash } from 'node:crypto';
import pg from 'pg';

const name = process.argv[2] ?? 'cliente-mcp';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL não definida.');
  process.exit(1);
}

const token = `yas_${randomBytes(32).toString('base64url')}`;
const hash = createHash('sha256').update(token).digest('hex');

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query('INSERT INTO api_tokens (name, token_hash) VALUES ($1, $2)', [name, hash]);
} finally {
  await client.end();
}

console.log(`Token criado para "${name}". Guarde agora, ele não será mostrado de novo:\n`);
console.log(token);
