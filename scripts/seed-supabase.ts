// Loads the example data in supabase/seed.sql: login accounts, products, OTP requests,
// verifications, logs, notifications and settings. Safe to re-run.
// Needs SUPABASE_DB_URL in .env.local and the tables from npm run db:migrate.  npm run db:seed
import { readFileSync } from 'node:fs';
import pg from 'pg';

const dbUrl = process.env.SUPABASE_DB_URL;
if (!dbUrl || dbUrl.includes('[YOUR-PASSWORD]')) {
  console.error('Set SUPABASE_DB_URL in .env.local to your connection string, with the real database password.');
  process.exit(1);
}

const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query('begin');
  await client.query(readFileSync(new URL('../supabase/seed.sql', import.meta.url), 'utf8'));
  await client.query('commit');
} catch (e) {
  await client.query('rollback');
  console.error(`Seed failed: ${(e as Error).message}`);
  process.exit(1);
} finally {
  await client.end();
}
console.log('✓ Example data loaded. Log in with admin / Admin@2026, ana.reyes / Qa@2026 or marco.tan / Lab@2026.');
