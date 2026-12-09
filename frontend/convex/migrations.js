import { mutationGeneric as mutation } from 'convex/server';
import projects from '../src/content/projects.json';
import experience from '../src/content/experience.json';
import education from '../src/content/education.json';
import about from '../src/content/about.json';
import { slugOf } from './lib';

/*
 * One-time content updates that ship with the code. The build runs `apply`
 * after deploying; each step runs once and is recorded in `migrations`.
 * Nothing is deleted: replaced versions go to `history` (restore them from the
 * admin's Versions panel) and removed items are unpublished, not deleted.
 * Takes no arguments, so callers can't change what it writes.
 */
/*
 * Make a collection's published content equal the repository's list: matching
 * slugs are replaced, new ones inserted, missing ones unpublished (kept as a
 * draft). Every replaced or unpublished version is saved to history first.
 */
async function syncCollection(ctx, collection, list) {
  const now = Date.now();
  const rows = await ctx.db.query('content').withIndex('by_collection', (q) => q.eq('collection', collection)).collect();
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const keep = new Set();
  for (const [i, d] of list.entries()) {
    const slug = slugOf(collection, d);
    keep.add(slug);
    const row = bySlug.get(slug);
    if (!row) {
      await ctx.db.insert('content', { collection, slug, position: i, data: d, draft: null, updatedAt: now, publishedAt: now });
      continue;
    }
    if (row.data) await ctx.db.insert('history', { contentId: row._id, collection, slug, data: row.data, at: now });
    await ctx.db.patch(row._id, { data: d, position: i, updatedAt: now, publishedAt: now });
  }
  let pos = list.length;
  for (const row of rows) {
    if (keep.has(row.slug)) continue;
    if (row.data) await ctx.db.insert('history', { contentId: row._id, collection, slug: row.slug, data: row.data, at: now });
    await ctx.db.patch(row._id, { data: null, draft: row.draft ?? row.data, position: pos++, updatedAt: now });
  }
}

const STEPS = [
  {
    // v1.2.0: real projects with screenshots taken from running each app.
    name: '2026-12-real-projects',
    run: (ctx) => syncCollection(ctx, 'projects', projects),
  },
  {
    // v1.3.0: details confirmed by the owner (MedRef team and degree, Gohar is a
    // private hospital in his village, PROGREE internship) and Gohar's 21 tables.
    name: '2026-12-confirmed-details',
    async run(ctx) {
      await syncCollection(ctx, 'projects', projects);
      await syncCollection(ctx, 'experience', experience);
      await syncCollection(ctx, 'education', education);
      await syncCollection(ctx, 'about', [about]);
    },
  },
];

export const apply = mutation({
  args: {},
  handler: async (ctx) => {
    const ran = [];
    for (const step of STEPS) {
      if (await ctx.db.query('migrations').withIndex('by_name', (q) => q.eq('name', step.name)).first()) continue;
      await step.run(ctx);
      await ctx.db.insert('migrations', { name: step.name, at: Date.now() });
      ran.push(step.name);
    }
    return { ran };
  },
});
