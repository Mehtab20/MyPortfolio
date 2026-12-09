import { mutationGeneric as mutation, queryGeneric as query } from 'convex/server';
import { v } from 'convex/values';
import { COLLECTIONS } from './schema';
import { contentProblems, requireAdmin, SINGLE, slugOf } from './lib';
import profile from '../src/content/profile.json';
import about from '../src/content/about.json';
import projects from '../src/content/projects.json';
import experience from '../src/content/experience.json';
import education from '../src/content/education.json';
import services from '../src/content/services.json';
import skills from '../src/content/skills.json';


async function rows(ctx, collection) {
  return ctx.db.query('content').withIndex('by_collection', (q) => q.eq('collection', collection)).collect();
}

/** Everything the public site shows, in display order. Realtime for visitors. */
export const published = query({
  args: {},
  handler: async (ctx) => {
    const out = {};
    for (const c of COLLECTIONS) {
      const list = (await rows(ctx, c)).filter((r) => r.data !== null).map((r) => r.data);
      out[c] = SINGLE.includes(c) ? list[0] ?? null : list;
    }
    return out;
  },
});

/** First deploy: copy the repository's content into the database once. Safe to call repeatedly. */
export const seedIfEmpty = mutation({
  args: {},
  handler: async (ctx) => {
    if (await ctx.db.query('content').first()) return { seeded: false };
    const now = Date.now();
    const add = (collection, list) =>
      Promise.all(
        list.map((d, i) =>
          ctx.db.insert('content', { collection, slug: slugOf(collection, d), position: i, data: d, draft: null, updatedAt: now, publishedAt: now }),
        ),
      );
    await add('profile', [profile]);
    await add('about', [about]);
    await add('projects', projects);
    await add('experience', experience);
    await add('education', education);
    await add('services', services);
    await add('skills', skills);
    return { seeded: true };
  },
});

/* ── Admin ─────────────────────────────────────────────── */

export const adminList = query({
  args: { token: v.string(), collection: v.string() },
  handler: async (ctx, { token, collection }) => {
    await requireAdmin(ctx, token);
    return (await rows(ctx, collection)).map((r) => ({
      _id: r._id,
      slug: r.slug,
      position: r.position,
      data: r.data,
      draft: r.draft,
      updatedAt: r.updatedAt,
      publishedAt: r.publishedAt,
      state: r.data === null ? 'unpublished' : r.draft !== null ? 'changes' : 'live',
    }));
  },
});

export const overview = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireAdmin(ctx, token);
    const all = await ctx.db.query('content').collect();
    const unread = (await ctx.db.query('messages').withIndex('by_inbox', (q) => q.eq('archived', false)).collect()).filter((m) => !m.read).length;
    const counts = Object.fromEntries(COLLECTIONS.map((c) => [c, all.filter((r) => r.collection === c).length]));
    const name = (r) => (r.draft || r.data)?.title || (r.draft || r.data)?.name || (r.draft || r.data)?.degree || r.collection;
    // Drafts are unpublished edits to something on the site; hidden items are kept but not shown.
    const drafts = all.filter((r) => r.draft !== null && r.data !== null).map((r) => ({ _id: r._id, collection: r.collection, title: name(r), updatedAt: r.updatedAt }));
    const hidden = all.filter((r) => r.data === null).map((r) => ({ _id: r._id, collection: r.collection, title: name(r), updatedAt: r.updatedAt }));
    const live = Object.fromEntries(COLLECTIONS.map((c) => [c, all.filter((r) => r.collection === c && r.data !== null).length]));
    const recent = [...all].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6).map((r) => ({ _id: r._id, collection: r.collection, title: name(r), updatedAt: r.updatedAt }));
    return { counts, live, drafts, hidden, unread, recent };
  },
});

export const saveDraft = mutation({
  args: { token: v.string(), id: v.id('content'), draft: v.any() },
  handler: async (ctx, { token, id, draft }) => {
    await requireAdmin(ctx, token);
    if (draft === null || typeof draft !== 'object') throw new Error('Draft must be an object');
    if (JSON.stringify(draft).length > 200_000) throw new Error('Draft is too large');
    await ctx.db.patch(id, { draft, updatedAt: Date.now() });
  },
});

export const publish = mutation({
  args: { token: v.string(), id: v.id('content') },
  handler: async (ctx, { token, id }) => {
    await requireAdmin(ctx, token);
    const row = await ctx.db.get(id);
    if (!row) throw new Error('Not found');
    const next = row.draft ?? row.data;
    if (!next) throw new Error('Nothing to publish');
    const problems = contentProblems(next);
    if (problems.length) return { ok: false, problems };
    if (row.data) await ctx.db.insert('history', { contentId: id, collection: row.collection, slug: row.slug, data: row.data, at: Date.now() });
    await ctx.db.patch(id, { data: next, draft: null, slug: slugOf(row.collection, next), updatedAt: Date.now(), publishedAt: Date.now() });
    return { ok: true };
  },
});

export const discardDraft = mutation({
  args: { token: v.string(), id: v.id('content') },
  handler: async (ctx, { token, id }) => {
    await requireAdmin(ctx, token);
    await ctx.db.patch(id, { draft: null, updatedAt: Date.now() });
  },
});

/** Take an item off the site without deleting it (it keeps its draft). */
export const unpublish = mutation({
  args: { token: v.string(), id: v.id('content') },
  handler: async (ctx, { token, id }) => {
    await requireAdmin(ctx, token);
    const row = await ctx.db.get(id);
    if (!row || SINGLE.includes(row.collection)) throw new Error('This item cannot be unpublished');
    if (row.data) await ctx.db.insert('history', { contentId: id, collection: row.collection, slug: row.slug, data: row.data, at: Date.now() });
    await ctx.db.patch(id, { draft: row.draft ?? row.data, data: null, updatedAt: Date.now() });
  },
});

export const create = mutation({
  args: { token: v.string(), collection: v.string(), draft: v.any() },
  handler: async (ctx, { token, collection, draft }) => {
    await requireAdmin(ctx, token);
    if (!COLLECTIONS.includes(collection) || SINGLE.includes(collection)) throw new Error('Unknown collection');
    const list = await rows(ctx, collection);
    return ctx.db.insert('content', {
      collection, slug: slugOf(collection, draft), position: list.length ? Math.max(...list.map((r) => r.position)) + 1 : 0,
      data: null, draft, updatedAt: Date.now(), publishedAt: null,
    });
  },
});

export const remove = mutation({
  args: { token: v.string(), id: v.id('content') },
  handler: async (ctx, { token, id }) => {
    await requireAdmin(ctx, token);
    const row = await ctx.db.get(id);
    if (!row || SINGLE.includes(row.collection)) throw new Error('This item cannot be deleted');
    if (row.data) await ctx.db.insert('history', { contentId: id, collection: row.collection, slug: row.slug, data: row.data, at: Date.now() });
    await ctx.db.delete(id);
  },
});

export const move = mutation({
  args: { token: v.string(), id: v.id('content'), dir: v.number() },
  handler: async (ctx, { token, id, dir }) => {
    await requireAdmin(ctx, token);
    const row = await ctx.db.get(id);
    const list = (await rows(ctx, row.collection)).sort((a, b) => a.position - b.position);
    const i = list.findIndex((r) => r._id === id);
    const j = i + (dir < 0 ? -1 : 1);
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    await Promise.all(list.map((r, k) => (r.position === k ? null : ctx.db.patch(r._id, { position: k }))));
  },
});

export const versions = query({
  args: { token: v.string(), id: v.id('content') },
  handler: async (ctx, { token, id }) => {
    await requireAdmin(ctx, token);
    return (await ctx.db.query('history').withIndex('by_content', (q) => q.eq('contentId', id)).order('desc').take(20)).map((h) => ({ _id: h._id, at: h.at, data: h.data }));
  },
});

/** Put an old version back into the draft, ready to review and publish. */
export const restore = mutation({
  args: { token: v.string(), historyId: v.id('history') },
  handler: async (ctx, { token, historyId }) => {
    await requireAdmin(ctx, token);
    const h = await ctx.db.get(historyId);
    if (!h) throw new Error('Version not found');
    await ctx.db.patch(h.contentId, { draft: h.data, updatedAt: Date.now() });
  },
});
