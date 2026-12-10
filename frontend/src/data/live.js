/*
 * The latest published content, from GET /api/content (same origin, published
 * items only). Loaded lazily by ContentProvider after the page has rendered.
 */
const TIMEOUT_MS = 6000;

export async function fetchPublished() {
  const r = await fetch('/api/content', { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!r.ok) throw new Error(`content ${r.status}`);
  return r.json();
}
