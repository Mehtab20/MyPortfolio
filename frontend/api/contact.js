/*
 * POST /api/contact — portfolio contact form (Vercel serverless function).
 *
 * Pipeline: rate limit → validate → spam checks → Turnstile → email to Mehtab
 * (Resend) and a copy in the admin inbox (the messages table in Neon).
 *
 * Environment variables (set in Vercel → Project → Settings → Environment Variables):
 *   RESEND_API_KEY            required to send email (https://resend.com, free tier)
 *   CONTACT_TO                inbox to deliver to (default: mehtabakbar5656@gmail.com)
 *   CONTACT_FROM              verified sender (default: Portfolio <onboarding@resend.dev>;
 *                             resend.dev can only deliver to the Resend account's own email)
 *   TURNSTILE_SECRET_KEY      optional: Cloudflare Turnstile verification
 *   DATABASE_URL              set by the Vercel–Neon integration: stores the message for
 *                             /admin and keeps the per-IP rate limit, so it survives
 *                             restarts. Without it, an in-memory limit is used.
 */

import { formatInquiry, isSpam, parseBody, validateMessage } from './_validate.js';
import { dbConfigured, query } from './_db.js';

const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = 5;
const hits = new Map(); // fallback when the durable limit isn't configured

const json = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return parseBody(Buffer.concat(chunks).toString('utf8'));
}

const sha256 = async (text) => {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

/** Durable limit in Postgres (keyed by a hash of the IP, never the IP itself). Null when not configured or unreachable. */
async function durableLimited(ip) {
  if (!dbConfigured()) return null;
  try {
    const [row] = await query('select rate_hit($1, $2, $3) as limited', [await sha256(`contact:${ip}`), WINDOW_MS / 1000, LIMIT]);
    return row.limited;
  } catch (err) {
    console.error('[contact] rate limit', err?.message || err);
    return null;
  }
}

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  return list.length > LIMIT;
}

async function verifyTurnstile(token, ip) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token) return false;
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ secret, response: token, remoteip: ip }),
  });
  const data = await r.json().catch(() => ({}));
  return Boolean(data.success);
}

async function sendEmail(m) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { skipped: true };
  const to = process.env.CONTACT_TO || 'mehtabakbar5656@gmail.com';
  const from = process.env.CONTACT_FROM || 'Portfolio <onboarding@resend.dev>';
  const html = `
    <div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#131720">
      <p style="margin:0 0 4px;color:#23a997;font-weight:600">New message from your portfolio</p>
      <h2 style="margin:0 0 16px">${esc(m.subject)}</h2>
      <p style="margin:0"><b>${esc(m.name)}</b> &lt;${esc(m.email)}&gt;</p>
      <hr style="border:0;border-top:1px solid #e5ebe9;margin:16px 0" />
      <p style="white-space:pre-wrap;margin:0">${esc(m.message)}</p>
      <hr style="border:0;border-top:1px solid #e5ebe9;margin:16px 0" />
      <p style="margin:0;color:#656c7b;font-size:13px">Reply to this email to answer ${esc(m.name)} directly.</p>
    </div>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: m.email,
      subject: `Portfolio: ${m.subject}`,
      html,
      text: `${m.name} <${m.email}>\n\n${m.message}`,
    }),
  });
  if (!r.ok) throw new Error(`resend_${r.status}: ${(await r.text()).slice(0, 200)}`);
  return { sent: true };
}

async function storeMessage(m) {
  if (!dbConfigured()) return { skipped: true };
  try {
    await query(
      'insert into messages (name, email, subject, message, type, budget, timeline) values ($1, $2, $3, $4, $5, $6, $7)',
      [m.name, m.email, m.subject, m.message, m.type, m.budget, m.timeline],
    );
  } catch (err) {
    // Before migration 006 the lead columns don't exist; the subject and message still carry them.
    if (err?.code !== '42703') throw err;
    await query('insert into messages (name, email, subject, message) values ($1, $2, $3, $4)', [m.name, m.email, m.subject, m.message]);
  }
  return { stored: true };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { error: 'method_not_allowed' });
  }

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const durable = await durableLimited(ip);
  if (durable ?? rateLimited(ip)) return json(res, 429, { error: 'rate_limited' });

  let body;
  try {
    body = await readBody(req);
  } catch {
    return json(res, 400, { error: 'bad_request' });
  }

  // Spam: pretend success and drop silently.
  if (isSpam(body)) return json(res, 200, { ok: true });

  const v = validateMessage(body);
  if (!v.ok) return json(res, 422, { error: v.error });
  const m = formatInquiry(v.message);

  if (!(await verifyTurnstile(body.turnstileToken, ip))) {
    return json(res, 403, { error: 'challenge_failed' });
  }

  if (!process.env.RESEND_API_KEY && !dbConfigured()) {
    return json(res, 503, { error: 'not_configured' });
  }

  const results = await Promise.allSettled([sendEmail(m), storeMessage(m)]);
  const delivered = results.some((r) => r.status === 'fulfilled' && (r.value.sent || r.value.stored));
  results.forEach((r) => r.status === 'rejected' && console.error('[contact]', r.reason?.message || r.reason));

  if (!delivered) return json(res, 502, { error: 'delivery_failed' });
  return json(res, 200, { ok: true });
}
