/*
 * Pure contact-form rules, shared by api/contact.js and the unit tests.
 * Files starting with "_" are not deployed as Vercel routes.
 */
export const MAX = { name: 100, email: 200, subject: 200, message: 5000, budget: 100, timeline: 100 };
/** Inquiry paths on the contact form; anything else counts as general. */
export const INQUIRY_TYPES = { employment: 'Employment', freelance: 'Freelance project', general: 'General' };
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
    type: Object.hasOwn(INQUIRY_TYPES, body.type) ? body.type : 'general',
    budget: String(body.budget || '').trim().slice(0, MAX.budget),
    timeline: String(body.timeline || '').trim().slice(0, MAX.timeline),
  };
  if (!m.name || !EMAIL_RE.test(m.email) || m.message.length < 10) return { ok: false, error: 'invalid' };
  return { ok: true, message: m };
}

/** Parse a raw JSON body, refusing anything over MAX_BODY. */
export function parseBody(raw) {
  if (raw.length > MAX_BODY) throw new Error('too_large');
  return JSON.parse(raw || '{}');
}

/**
 * What gets stored and emailed: the inquiry type leads the subject, and budget and
 * timeline follow the message, so the existing messages table needs no new columns.
 */
export function formatInquiry(m) {
  const label = INQUIRY_TYPES[m.type] || INQUIRY_TYPES.general;
  const extra = [m.budget && `Budget: ${m.budget}`, m.timeline && `Timeline: ${m.timeline}`].filter(Boolean);
  const tail = extra.length ? `\n\n${extra.join('\n')}` : '';
  return {
    ...m,
    subject: `[${label}] ${m.subject}`.slice(0, MAX.subject),
    // The database allows MAX.message characters, so the message gives way to the tail.
    message: m.message.slice(0, MAX.message - tail.length) + tail,
  };
}
