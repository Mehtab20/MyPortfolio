import { mutationGeneric as mutation, queryGeneric as query } from 'convex/server';
import { v } from 'convex/values';
import { createSession, requireAdmin, safeEqual, sha256 } from './lib';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 8;

/**
 * Password login for the single admin. The password lives only in the Convex
 * deployment's environment (ADMIN_PASSWORD), never in code or the browser.
 */
export const login = mutation({
  args: { password: v.string() },
  handler: async (ctx, { password }) => {
    const expected = process.env.ADMIN_PASSWORD;
    if (!expected || expected.length < 12) return { ok: false, error: 'not_configured' };
    const since = Date.now() - WINDOW_MS;
    const recent = await ctx.db.query('loginAttempts').withIndex('by_at', (q) => q.gt('at', since)).collect();
    if (recent.filter((a) => !a.ok).length >= MAX_FAILURES) return { ok: false, error: 'locked' };
    const ok = safeEqual(password, expected);
    await ctx.db.insert('loginAttempts', { at: Date.now(), ok });
    if (!ok) return { ok: false, error: 'wrong_password' };
    return { ok: true, token: await createSession(ctx) };
  },
});

export const logout = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const hash = await sha256(token);
    const s = await ctx.db.query('sessions').withIndex('by_token', (q) => q.eq('tokenHash', hash)).first();
    if (s) await ctx.db.delete(s._id);
  },
});

/** Lets the admin page check whether a stored token is still valid. */
export const check = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    try {
      await requireAdmin(ctx, token);
      return true;
    } catch {
      return false;
    }
  },
});
