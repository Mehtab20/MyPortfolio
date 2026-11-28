import { mutationGeneric as mutation, queryGeneric as query } from 'convex/server';
import { v } from 'convex/values';
import { requireAdmin } from './lib';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const HOUR = 60 * 60 * 1000;

/** Contact form. Spam traps mirror /api/contact: a hidden field and a minimum time on page. */
export const submit = mutation({
  args: { name: v.string(), email: v.string(), subject: v.optional(v.string()), message: v.string(), company: v.optional(v.string()), startedAt: v.optional(v.number()) },
  handler: async (ctx, a) => {
    if (a.company || (a.startedAt && Date.now() - a.startedAt < 2500)) return { ok: true };
    const m = {
      name: a.name.trim().slice(0, 100),
      email: a.email.trim().slice(0, 200),
      subject: (a.subject || '').trim().slice(0, 200) || 'Portfolio enquiry',
      message: a.message.trim().slice(0, 5000),
    };
    if (!m.name || !EMAIL_RE.test(m.email) || m.message.length < 10) return { ok: false, error: 'invalid' };
    const lastHour = await ctx.db.query('messages').withIndex('by_inbox', (q) => q.eq('archived', false).gt('createdAt', Date.now() - HOUR)).collect();
    if (lastHour.length >= 30) return { ok: false, error: 'busy' };
    await ctx.db.insert('messages', { ...m, createdAt: Date.now(), read: false, archived: false });
    return { ok: true };
  },
});

export const list = query({
  args: { token: v.string(), archived: v.boolean() },
  handler: async (ctx, { token, archived }) => {
    await requireAdmin(ctx, token);
    return ctx.db.query('messages').withIndex('by_inbox', (q) => q.eq('archived', archived)).order('desc').take(200);
  },
});

export const update = mutation({
  args: { token: v.string(), id: v.id('messages'), read: v.optional(v.boolean()), archived: v.optional(v.boolean()) },
  handler: async (ctx, { token, id, ...patch }) => {
    await requireAdmin(ctx, token);
    await ctx.db.patch(id, patch);
  },
});

export const remove = mutation({
  args: { token: v.string(), id: v.id('messages') },
  handler: async (ctx, { token, id }) => {
    await requireAdmin(ctx, token);
    await ctx.db.delete(id);
  },
});
