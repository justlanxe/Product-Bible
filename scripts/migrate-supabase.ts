// Runs the SQL files in supabase/migrations against the database, in name order, once each.
// Needs SUPABASE_DB_URL in .env.local (dashboard → Connect → Session pooler).  npm run db:migrate
import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';

const dbUrl = process.env.SUPABASE_DB_URL;
if (!dbUrl || dbUrl.includes('[YOUR-PASSWORD]')) {
  console.error('Set SUPABASE_DB_URL in .env.local to your connection string, with the real database password.');
  process.exit(1);
}

const dir = new URL('../supabase/migrations/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
try {
  await client.connect();
} catch (e) {
  console.error(`Could not connect: ${(e as Error).message}`);
  console.error('If you used the "Direct connection" string, try the "Session pooler" one instead (it works on IPv4 networks).');
  process.exit(1);
}

// RLS with no policies keeps this bookkeeping table out of the public API.
await client.query('create table if not exists public._migrations (name text primary key, applied_at timestamptz not null default now()); alter table public._migrations enable row level security;');
const { rows } = await client.query<{ name: string }>('select name from public._migrations');
const done = new Set(rows.map((r) => r.name));

for (const f of files) {
  if (done.has(f)) {
    console.log(`- ${f} (already applied)`);
    continue;
  }
  try {
    await client.query('begin');
    await client.query(readFileSync(new URL(f, dir), 'utf8'));
    await client.query('insert into public._migrations (name) values ($1)', [f]);
    await client.query('commit');
    console.log(`✓ ${f}`);
  } catch (e) {
    await client.query('rollback');
    console.error(`✗ ${f}: ${(e as Error).message}`);
    await client.end();
    process.exit(1);
  }
}
await client.end();
console.log('Database schema is up to date.');
