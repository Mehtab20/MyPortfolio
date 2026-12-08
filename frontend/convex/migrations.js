import { mutationGeneric as mutation } from 'convex/server';
import projects from '../src/content/projects.json';

/*
 * One-time content updates that ship with the code. The build runs `apply`
 * after deploying; each step runs once and is recorded in `migrations`.
 * Nothing is deleted: replaced versions go to `history` (restore them from the
 * admin's Versions panel) and removed items are unpublished, not deleted.
 * Takes no arguments, so callers can't change what it writes.
 */
const STEPS = [
  {
    // v1.2.0: real projects with screenshots taken from running each app.
    name: '2026-12-real-projects',
    async run(ctx) {
      const now = Date.now();
      const rows = await ctx.db.query('content').withIndex('by_collection', (q) => q.eq('collection', 'projects')).collect();
      const bySlug = new Map(rows.map((r) => [r.slug, r]));
      const keep = new Set(projects.map((p) => p.slug));
      for (const [i, p] of projects.entries()) {
        const row = bySlug.get(p.slug);
        if (!row) {
          await ctx.db.insert('content', { collection: 'projects', slug: p.slug, position: i, data: p, draft: null, updatedAt: now, publishedAt: now });
          continue;
        }
        if (row.data) await ctx.db.insert('history', { contentId: row._id, collection: 'projects', slug: row.slug, data: row.data, at: now });
        await ctx.db.patch(row._id, { data: p, position: i, updatedAt: now, publishedAt: now });
      }
      let pos = projects.length;
      for (const row of rows) {
        if (keep.has(row.slug)) continue;
        if (row.data) await ctx.db.insert('history', { contentId: row._id, collection: 'projects', slug: row.slug, data: row.data, at: now });
        await ctx.db.patch(row._id, { data: null, draft: row.draft ?? row.data, position: pos++, updatedAt: now });
      }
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
