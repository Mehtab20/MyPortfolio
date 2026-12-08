/*
 * Refresh src/content/*.json from the published content in Convex, so the
 * pre-rendered HTML matches what the admin has published. On first deploy it
 * seeds Convex from these same files, then applies any one-time content
 * updates in convex/migrations.js. Never fails the build: if Convex can't
 * be reached, the repository content is used.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConvexHttpClient } from 'convex/browser';
import { anyApi } from 'convex/server';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'content');
const url = process.env.VITE_CONVEX_URL;
const FILES = { profile: 'profile', about: 'about', projects: 'projects', experience: 'experience', education: 'education', services: 'services', skills: 'skills' };

if (!url) {
  console.log('[content] VITE_CONVEX_URL not set; using repository content.');
  process.exit(0);
}
try {
  const client = new ConvexHttpClient(url);
  const seed = await client.mutation(anyApi.content.seedIfEmpty, {});
  if (seed.seeded) console.log('[content] Seeded Convex from repository content.');
  const mig = await client.mutation(anyApi.migrations.apply, {});
  if (mig.ran.length) console.log(`[content] Applied content updates: ${mig.ran.join(', ')}.`);
  const raw = await client.query(anyApi.content.published, {});
  const ok = raw?.profile?.name && raw?.about?.paragraphs && Array.isArray(raw?.projects) && raw.projects.length > 0;
  if (!ok) throw new Error('published content looks incomplete');
  for (const [key, file] of Object.entries(FILES)) {
    if (raw[key] == null) continue;
    fs.writeFileSync(path.join(dir, `${file}.json`), `${JSON.stringify(raw[key], null, 2)}\n`);
  }
  console.log('[content] Pulled published content from Convex.');
} catch (err) {
  console.warn(`[content] Could not pull from Convex (${err.message}); using repository content.`);
}
