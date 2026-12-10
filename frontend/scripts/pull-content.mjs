/*
 * Refresh src/content/*.json from the published content in Postgres (Neon),
 * so the pre-rendered HTML matches what the admin has published. Never fails
 * the build: if the database can't be reached (paused, over its free limits,
 * not configured) or answers with something incomplete, the content in the
 * repository is used.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { published } from '../api/content.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'content');
const TIMEOUT_MS = 15000;

if (!process.env.DATABASE_URL) {
  console.log('[content] DATABASE_URL not set; using repository content.');
  process.exit(0);
}
try {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timed out')), TIMEOUT_MS); });
  const raw = await Promise.race([published(), late]).finally(() => clearTimeout(timer));
  const ok = raw?.profile?.name && raw?.about?.paragraphs && Array.isArray(raw?.projects) && raw.projects.length > 0;
  if (!ok) throw new Error('published content looks incomplete');
  for (const [key, value] of Object.entries(raw)) {
    if (value == null || (Array.isArray(value) && value.length === 0)) continue;
    fs.writeFileSync(path.join(dir, `${key}.json`), `${JSON.stringify(value, null, 2)}\n`);
  }
  console.log('[content] Pulled published content from the database.');
} catch (err) {
  console.warn(`[content] Could not pull from the database (${err.message}); using repository content.`);
}
