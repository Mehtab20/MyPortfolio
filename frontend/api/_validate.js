/*
 * Pure contact-form rules, shared by api/contact.js and the unit tests.
 * Files starting with "_" are not deployed as Vercel routes.
 */
export const MAX = { name: 100, email: 200, subject: 200, message: 5000 };
export const MAX_BODY = 20000; // bytes of raw JSON
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MIN_FILL_MS = 2500;

/** Spam traps: a hidden field humans never fill, and a minimum time on the page. */
export function isSpam(body, now = Date.now()) {
  const startedAt = Number(body.startedAt) || 0;
  return Boolean(body.company) || (startedAt > 0 && now - startedAt < MIN_FILL_MS);
}

/** Trim and cap every field; returns { ok, message, error }. */
export function validateMessage(body) {
  const m = {
    name: String(body.name || '').trim().slice(0, MAX.name),
    email: String(body.email || '').trim().slice(0, MAX.email),
    subject: String(body.subject || '').trim().slice(0, MAX.subject) || 'Portfolio enquiry',
    message: String(body.message || '').trim().slice(0, MAX.message),
  };
  if (!m.name || !EMAIL_RE.test(m.email) || m.message.length < 10) return { ok: false, error: 'invalid' };
  return { ok: true, message: m };
}

/** Parse a raw JSON body, refusing anything over MAX_BODY. */
export function parseBody(raw) {
  if (raw.length > MAX_BODY) throw new Error('too_large');
  return JSON.parse(raw || '{}');
}
