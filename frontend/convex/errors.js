/*
 * Client errors (error boundary, window.onerror, unhandled promise rejections),
 * sent by the site to /api/report, which forwards them here with SERVER_SECRET.
 * Only the newest 500 are kept. The admin reads and clears them.
 */
import { mutationGeneric as mutation, queryGeneric as query } from 'convex/server';
import { v } from 'convex/values';
import { requireAdmin, safeEqual } from './lib';

const KEEP = 500;

export const record = mutation({
  args: { secret: v.string(), message: v.string(), where: v.string(), stack: v.string() },
  handler: async (ctx, { secret, message, where, stack }) => {
    const expected = process.env.SERVER_SECRET;
    if (!expected || !safeEqual(secret, expected)) return { ok: false };
    await ctx.db.insert('clientErrors', { message: message.slice(0, 500), where: where.slice(0, 300), stack: stack.slice(0, 2000), at: Date.now() });
    const extra = await ctx.db.query('clientErrors').withIndex('by_at').order('desc').collect();
    await Promise.all(extra.slice(KEEP).map((r) => ctx.db.delete(r._id)));
    return { ok: true };
  },
});

export const list = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireAdmin(ctx, token);
    return ctx.db.query('clientErrors').withIndex('by_at').order('desc').take(100);
  },
});

export const clear = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireAdmin(ctx, token);
    const all = await ctx.db.query('clientErrors').collect();
    await Promise.all(all.map((r) => ctx.db.delete(r._id)));
  },
});
