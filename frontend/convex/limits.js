/*
 * Durable rate limit for the /api/contact function. Kept in Convex so a
 * serverless restart doesn't reset it. Only the server can call it: it must
 * send SERVER_SECRET, which is set in both Vercel and Convex.
 */
import { mutationGeneric as mutation } from 'convex/server';
import { v } from 'convex/values';
import { safeEqual } from './lib';

export const WINDOW_MS = 10 * 60 * 1000;
export const LIMIT = 5;

export const hit = mutation({
  args: { secret: v.string(), key: v.string() },
  handler: async (ctx, { secret, key }) => {
    const expected = process.env.SERVER_SECRET;
    if (!expected || !safeEqual(secret, expected)) return { ok: false, error: 'forbidden' };
    const now = Date.now();
    const recent = await ctx.db.query('rateHits').withIndex('by_key', (q) => q.eq('key', key).gt('at', now - WINDOW_MS)).collect();
    // Tidy this key's expired rows so the table stays small.
    const old = await ctx.db.query('rateHits').withIndex('by_key', (q) => q.eq('key', key).lte('at', now - WINDOW_MS)).take(50);
    await Promise.all(old.map((r) => ctx.db.delete(r._id)));
    await ctx.db.insert('rateHits', { key, at: now });
    return { ok: true, limited: recent.length + 1 > LIMIT };
  },
});
