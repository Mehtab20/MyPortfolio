/* Shared helpers for Convex functions. */

const SESSION_MS = 14 * 24 * 60 * 60 * 1000;

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Length-independent comparison so timing doesn't reveal the password. */
export function safeEqual(a, b) {
  const x = String(a);
  const y = String(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  return diff === 0;
}

export async function createSession(ctx) {
  const token = randomToken();
  await ctx.db.insert('sessions', { tokenHash: await sha256(token), expiresAt: Date.now() + SESSION_MS });
  return token;
}

/** Throws unless `token` belongs to a live admin session. */
export async function requireAdmin(ctx, token) {
  if (typeof token !== 'string' || token.length !== 64) throw new Error('UNAUTHORIZED');
  const hash = await sha256(token);
  const session = await ctx.db.query('sessions').withIndex('by_token', (q) => q.eq('tokenHash', hash)).first();
  if (!session || session.expiresAt < Date.now()) throw new Error('UNAUTHORIZED');
  return session;
}

export { sha256 };

/*
 * Claims the site must never make (same rules as scripts/check-content.mjs).
 * Publishing is refused while a draft contains one of these.
 */
export const BANNED = [
  { re: /\b92\s?%/i, why: 'unverified accuracy figure (92%)' },
  { re: /500\+?\s*(daily\s*)?patients/i, why: 'unverified patient count' },
  { re: /99\.9\s?%/i, why: 'unverified uptime figure' },
  { re: /\b35\s?%/i, why: 'unverified improvement figure' },
  { re: /production[- ]ready/i, why: '"production-ready" without evidence' },
  { re: /testimonial/i, why: 'testimonials without a real source' },
  { re: /\bcertified\b/i, why: 'certification without evidence' },
];

export function contentProblems(data) {
  const text = JSON.stringify(data ?? '');
  return BANNED.filter((b) => b.re.test(text)).map((b) => b.why);
}

// Single-document collections and the slug each content row is stored under.
export const SINGLE = ['profile', 'about'];
const slugify = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
export const slugOf = (collection, d) =>
  SINGLE.includes(collection) ? '' : slugify(d.slug || d.title || d.degree || d.name || d.label);
