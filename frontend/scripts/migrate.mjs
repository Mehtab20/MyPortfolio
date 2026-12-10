/*
 * Applies db/migrations/*.sql in name order, each file once, in its own
 * transaction, and records it in schema_migrations. Safe to run on every
 * deploy: files already applied are skipped.
 *
 *   DATABASE_URL_UNPOOLED=... node scripts/migrate.mjs
 *
 * Uses the direct (unpooled) Neon connection over WebSockets. A local
 * Postgres URL (localhost / 127.0.0.1, used by the tests) goes through `pg`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'db', 'migrations');

async function connect(url) {
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const { Pool } = local ? (await import('pg')).default : await import('@neondatabase/serverless');
  const pool = new Pool({ connectionString: url, max: 1 });
  return pool.connect().then((client) => ({ client, end: async () => { client.release(); await pool.end(); } }));
}

/** Returns the names of the files it applied. */
export async function migrate(url, { log = console.log } = {}) {
  if (!url) throw new Error('DATABASE_URL_UNPOOLED is not set');
  const { client, end } = await connect(url);
  try {
    await client.query('create table if not exists schema_migrations (name text primary key, at timestamptz not null default now())');
    // One deploy at a time: a second build waits here instead of racing.
    await client.query('select pg_advisory_lock(hashtext($1))', ['portfolio:migrate']);
    const done = new Set((await client.query('select name from schema_migrations')).rows.map((r) => r.name));
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
    const ran = [];
    for (const file of files) {
      if (done.has(file)) continue;
      await client.query('begin');
      try {
        await client.query(fs.readFileSync(path.join(dir, file), 'utf8'));
        await client.query('insert into schema_migrations (name) values ($1)', [file]);
        await client.query('commit');
      } catch (err) {
        await client.query('rollback');
        throw new Error(`${file}: ${err.message}`, { cause: err });
      }
      ran.push(file);
      log(`[db] applied ${file}`);
    }
    if (!ran.length) log('[db] database is up to date');
    return ran;
  } finally {
    await end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrate(process.env.DATABASE_URL_UNPOOLED).catch((err) => {
    console.error(`[db] migration failed: ${err.message}`);
    process.exit(1);
  });
}
