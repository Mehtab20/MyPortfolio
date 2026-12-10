/*
 * GET /api/content — what the public site shows: published items only, in
 * display order. Drafts are never selected. Cached briefly at Vercel's edge,
 * so a burst of visitors costs one database query.
 */
import { query } from './_db.js';
import { sendJson } from './_http.js';

const COLLECTIONS = ['profile', 'about', 'projects', 'experience', 'education', 'services', 'skills'];
const SINGLE = ['profile', 'about'];
const CACHE = 'public, max-age=0, s-maxage=30, stale-while-revalidate=300';

export async function published() {
  const rows = await query('select collection, data from content where data is not null order by collection, position, id');
  const out = {};
  for (const c of COLLECTIONS) {
    const list = rows.filter((r) => r.collection === c).map((r) => r.data);
    out[c] = SINGLE.includes(c) ? list[0] ?? null : list;
  }
  return out;
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'method_not_allowed' });
  }
  try {
    return sendJson(res, 200, await published(), CACHE);
  } catch (err) {
    console.error('[content]', err?.message || err);
    // The site keeps the content it was built with.
    return sendJson(res, 503, { error: 'unavailable' });
  }
}
