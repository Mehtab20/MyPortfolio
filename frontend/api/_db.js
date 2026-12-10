/*
 * The one way the Vercel functions reach Postgres (Neon, over HTTP).
 * DATABASE_URL is server-only; nothing in the browser ever connects to the
 * database. Files starting with "_" are not deployed as routes.
 */
import { neon } from '@neondatabase/serverless';

const TIMEOUT_MS = 8000;
let runner = null;

export class DbUnavailable extends Error {}

/** Tests swap in a local Postgres (see tests/lib/db.mjs). */
export function setQueryRunner(fn) {
  runner = fn;
}

export const dbConfigured = () => Boolean(runner || process.env.DATABASE_URL);

/** Run one parameterised statement ($1, $2…) and return its rows. */
export async function query(text, params = []) {
  if (!runner) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new DbUnavailable('DATABASE_URL is not set');
    const sql = neon(url);
    runner = (t, p) => sql.query(t, p, { fetchOptions: { signal: AbortSignal.timeout(TIMEOUT_MS) } });
  }
  return runner(text, params);
}
