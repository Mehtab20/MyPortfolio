/*
 * POST /api/report — same-origin endpoint for client errors (keeps CSP
 * connect-src 'self'). Validates and forwards to Convex (errors:record).
 * Without VITE_CONVEX_URL + SERVER_SECRET it accepts and drops reports.
 */
const MAX_BODY = 4000;
const PER_IP = 20; // reports per IP per instance per 10 minutes
const WINDOW_MS = 10 * 60 * 1000;
const seen = new Map();

const str = (x, n) => String(x ?? '').slice(0, n);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); res.statusCode = 405; return res.end(); }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const recent = (seen.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  seen.set(ip, recent);
  if (recent.length > PER_IP) { res.statusCode = 429; return res.end(); }

  let body;
  try {
    if (req.body && typeof req.body === 'object') body = req.body;
    else {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString('utf8');
      if (raw.length > MAX_BODY) { res.statusCode = 413; return res.end(); }
      body = JSON.parse(raw || '{}');
    }
  } catch { res.statusCode = 400; return res.end(); }
  const report = { message: str(body.message, 500), where: str(body.where, 300), stack: str(body.stack, 2000) };
  if (!report.message) { res.statusCode = 400; return res.end(); }

  const url = process.env.VITE_CONVEX_URL || process.env.CONVEX_URL;
  const secret = process.env.SERVER_SECRET;
  if (url && secret) {
    try {
      await fetch(`${url.replace(/\/$/, '')}/api/mutation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: 'errors:record', args: { secret, ...report }, format: 'json' }),
      });
    } catch { /* reporting must never fail the visitor */ }
  }
  res.statusCode = 204;
  return res.end();
}
