/* Small request/response helpers shared by the Vercel functions. */

export function sendJson(res, status, body, cache = 'no-store') {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', cache);
  res.end(JSON.stringify(body));
}

/** Raw request body as text, refusing anything over `max` bytes. */
export async function readText(req, max) {
  if (typeof req.body === 'string') {
    if (req.body.length > max) throw new Error('too_large');
    return req.body;
  }
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > max) throw new Error('too_large');
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function readJson(req, max) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  const text = await readText(req, max);
  return JSON.parse(text || '{}');
}

/** The part of the path after the function's own prefix, e.g. "publish" for /api/admin/publish. */
export function subPath(req, prefix) {
  const url = new URL(req.url || '/', 'http://local');
  const fromQuery = url.searchParams.get('path');
  if (fromQuery != null) return fromQuery.replace(/^\/+|\/+$/g, '');
  return url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length).replace(/^\/+|\/+$/g, '') : '';
}

export const clientIp = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
