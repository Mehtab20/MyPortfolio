/*
 * Server-side admin check for /api/admin/*.
 *
 * The admin sends its Neon Auth JWT as "Authorization: Bearer …". We verify
 * the signature against Neon Auth's public keys (EdDSA), the issuer and the
 * audience (both the origin of NEON_AUTH_BASE_URL, per Neon's docs), and the
 * expiry; then the user id (sub) must be listed in the admins table.
 * No token or a bad one → 401. A valid user who isn't an admin → 403.
 */
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { query } from './_db.js';

export class AuthError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

let cached = null; // { base, jwks }

function keys() {
  const base = process.env.NEON_AUTH_BASE_URL;
  if (!base) throw new AuthError(503, 'auth_not_configured');
  if (cached?.base !== base) {
    const jwksUrl = process.env.NEON_AUTH_JWKS_URL || `${base.replace(/\/$/, '')}/.well-known/jwks.json`;
    cached = { base, origin: new URL(base).origin, jwks: createRemoteJWKSet(new URL(jwksUrl), { timeoutDuration: 5000 }) };
  }
  return cached;
}

/** Returns { userId, email } for a signed-in admin, or throws AuthError. */
export async function requireAdmin(req) {
  const header = String(req.headers.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) throw new AuthError(401, 'unauthorized');
  const { origin, jwks } = keys();
  let payload;
  try {
    ({ payload } = await jwtVerify(token, jwks, { algorithms: ['EdDSA'], issuer: origin, audience: origin }));
  } catch {
    throw new AuthError(401, 'unauthorized');
  }
  if (typeof payload.sub !== 'string' || !payload.sub) throw new AuthError(401, 'unauthorized');
  const rows = await query('select 1 from admins where user_id = $1', [payload.sub]);
  if (!rows.length) throw new AuthError(403, 'forbidden');
  return { userId: payload.sub, email: typeof payload.email === 'string' ? payload.email : '' };
}
