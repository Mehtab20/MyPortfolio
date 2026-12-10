/*
 * /api/auth/* — same-origin pass-through to Neon Auth (NEON_AUTH_BASE_URL).
 *
 * Why a proxy instead of calling Neon Auth from the browser:
 *  - the session cookie becomes first-party, so sign-in survives browsers
 *    that block third-party cookies (Safari, Firefox, Brave);
 *  - the admin only ever talks to this site, so a network that blocks the
 *    auth host can't lock you out, and the CSP stays connect-src 'self'.
 *
 * Only the calls the admin needs are passed on. Sign-up is one of them so the
 * owner can create the first account here; it grants nothing by itself (only
 * user ids listed in the admins table get into /admin), and once that account
 * exists sign-ups are switched off in Neon Auth (docs/ADMIN.md → Setup).
 */
import { clientIp, readText, sendJson, subPath } from './_http.js';

const ALLOWED = { 'sign-in/email': 'POST', 'sign-up/email': 'POST', 'sign-out': 'POST', 'change-password': 'POST', 'get-session': 'GET', token: 'GET' };
const MAX_BODY = 4000;
const TIMEOUT_MS = 10000;
export const COOKIE_PATH = '/api/auth';

/** Make Neon Auth's cookies first-party for this site: no Domain, our path, SameSite=Strict. */
export function rewriteCookie(cookie) {
  const [pair, ...attrs] = cookie.split(';').map((s) => s.trim());
  const kept = attrs.filter((a) => !/^(domain|path|samesite|partitioned)\b/i.test(a));
  return [pair, ...kept, `Path=${COOKIE_PATH}`, 'SameSite=Strict'].join('; ');
}

const setCookies = (headers) =>
  typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : (headers.get('set-cookie') ? [headers.get('set-cookie')] : []);

export default async function handler(req, res) {
  const base = process.env.NEON_AUTH_BASE_URL;
  if (!base) return sendJson(res, 503, { error: 'auth_not_configured' });
  const route = subPath(req, '/api/auth');
  const method = ALLOWED[route];
  if (!method) return sendJson(res, 404, { error: 'not_found' });
  if (req.method !== method) {
    res.setHeader('Allow', method);
    return sendJson(res, 405, { error: 'method_not_allowed' });
  }

  const headers = { accept: 'application/json', 'x-forwarded-for': clientIp(req) };
  for (const h of ['content-type', 'cookie', 'origin', 'user-agent']) if (req.headers[h]) headers[h] = req.headers[h];
  let body;
  if (method === 'POST') {
    try {
      body = await readText(req, MAX_BODY);
    } catch {
      return sendJson(res, 413, { error: 'too_large' });
    }
  }

  let upstream;
  try {
    upstream = await fetch(`${base.replace(/\/$/, '')}/${route}`, {
      method, headers, body, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return sendJson(res, 502, { error: 'auth_unreachable' });
  }

  res.statusCode = upstream.status;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
  const jwt = upstream.headers.get('set-auth-jwt');
  if (jwt) res.setHeader('set-auth-jwt', jwt);
  const cookies = setCookies(upstream.headers).map(rewriteCookie);
  if (cookies.length) res.setHeader('Set-Cookie', cookies);
  res.end(await upstream.text());
}
