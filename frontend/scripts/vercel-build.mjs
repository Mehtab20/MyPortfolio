/*
 * Vercel build entry.
 *
 * 1. Apply any new SQL migrations (db/migrations) with DATABASE_URL_UNPOOLED.
 *    Already-applied files are skipped. If the database can't be reached the
 *    build carries on; the site still works from the repository content.
 * 2. Pull the published content into src/content (scripts/pull-content.mjs),
 *    so pre-rendered pages match the admin. Falls back to the repository.
 * 3. Build.
 *
 * Both variables are set by the Vercel–Neon integration. Without them (for
 * example a fork) this is a plain build from the repository content.
 */
import { spawnSync } from 'node:child_process';
import { migrate } from './migrate.mjs';

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: false });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

if (process.env.DATABASE_URL_UNPOOLED) {
  try {
    await migrate(process.env.DATABASE_URL_UNPOOLED);
  } catch (err) {
    console.warn(`[db] Migrations not applied (${err.message}). Building from the content in the repository.`);
  }
} else {
  console.log('[db] DATABASE_URL_UNPOOLED not set: no database for this build.');
}
run('node', ['scripts/pull-content.mjs']);
run('npm', ['run', 'build']);
