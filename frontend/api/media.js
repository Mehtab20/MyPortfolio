/*
 * GET /api/media/<id> — a picture uploaded from the admin (see
 * db/migrations/005_media.sql). Public, like any image on the site. An id
 * always means the same bytes, so browsers and Vercel's edge cache it for a year.
 */
import { query } from './_db.js';
import { sendJson, subPath } from './_http.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'method_not_allowed' });
  }
  const id = subPath(req, '/api/media');
  if (!UUID.test(id)) return sendJson(res, 404, { error: 'not_found' }, 'public, max-age=300');
  try {
    const [row] = await query("select content_type, encode(bytes, 'base64') as b64 from media where id = $1", [id]);
    if (!row) return sendJson(res, 404, { error: 'not_found' }, 'public, max-age=300');
    const bytes = Buffer.from(row.b64, 'base64');
    res.statusCode = 200;
    res.setHeader('Content-Type', row.content_type);
    res.setHeader('Content-Length', String(bytes.length));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.end(req.method === 'HEAD' ? undefined : bytes);
  } catch (err) {
    console.error('[media]', err?.message || err);
    return sendJson(res, 503, { error: 'unavailable' });
  }
}
