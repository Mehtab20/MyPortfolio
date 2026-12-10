/*
 * A stand-in for Neon Auth (Better Auth) for local tests: the same four
 * endpoints the admin uses, a session cookie shaped like Neon's, and EdDSA
 * JWTs whose issuer and audience are this server's origin, published at
 * /.well-known/jwks.json. Point NEON_AUTH_BASE_URL at it.
 */
import http from 'node:http';
import crypto from 'node:crypto';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';

const COOKIE = '__Secure-neon-auth.session_token';

export async function fakeAuth({ users = [] } = {}) {
  const { publicKey, privateKey } = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test', alg: 'EdDSA', use: 'sig' };
  const accounts = new Map(users.map((u) => [u.email, { id: u.id ?? crypto.randomUUID(), ...u }]));
  const sessions = new Map(); // sid -> user
  const seen = []; // requests, for assertions
  const state = { signUpDisabled: false };
  let origin = '';

  const sign = (user, { expiresIn = '15m' } = {}) =>
    new SignJWT({ email: user.email, role: 'authenticated' })
      .setProtectedHeader({ alg: 'EdDSA', kid: 'test' })
      .setSubject(user.id).setIssuer(origin).setAudience(origin).setIssuedAt().setExpirationTime(expiresIn)
      .sign(privateKey);

  const sessionOf = (req) => {
    const m = String(req.headers.cookie || '').match(new RegExp(`${COOKIE.replace('.', '\\.')}=([^;]+)`));
    return m ? sessions.get(m[1]) : null;
  };
  const json = (res, status, body, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
    res.end(JSON.stringify(body));
  };

  const server = http.createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    seen.push({ method: req.method, path, origin: req.headers.origin, cookie: req.headers.cookie });
    if (path === '/.well-known/jwks.json') return json(res, 200, { keys: [jwk] });
    if (path === '/sign-in/email' && req.method === 'POST') {
      if (!req.headers.origin) return json(res, 403, { code: 'MISSING_OR_NULL_ORIGIN' });
      let body = '';
      for await (const c of req) body += c;
      const { email, password } = JSON.parse(body || '{}');
      const user = accounts.get(email);
      if (!user || user.password !== password) return json(res, 401, { code: 'INVALID_EMAIL_OR_PASSWORD' });
      const sid = crypto.randomBytes(24).toString('hex');
      sessions.set(sid, user);
      return json(res, 200, { token: sid, user: { id: user.id, email } }, {
        'Set-Cookie': `${COOKIE}=${sid}; Max-Age=604800; Domain=fake-auth.test; Path=/; HttpOnly; Secure; SameSite=None; Partitioned`,
      });
    }
    if (path === '/sign-up/email' && req.method === 'POST') {
      if (!req.headers.origin) return json(res, 400, { code: 'MISSING_ORIGIN' });
      if (state.signUpDisabled) return json(res, 400, { code: 'EMAIL_PASSWORD_SIGN_UP_DISABLED' });
      let body = '';
      for await (const c of req) body += c;
      const { email, password } = JSON.parse(body || '{}');
      if (accounts.has(email)) return json(res, 422, { code: 'USER_ALREADY_EXISTS' });
      if (String(password || '').length < 8) return json(res, 400, { code: 'PASSWORD_TOO_SHORT' });
      const user = { id: crypto.randomUUID(), email, password };
      accounts.set(email, user);
      const sid = crypto.randomBytes(24).toString('hex');
      sessions.set(sid, user);
      return json(res, 200, { token: sid, user: { id: user.id, email } }, {
        'Set-Cookie': `${COOKIE}=${sid}; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=None`,
      });
    }
    if (path === '/change-password' && req.method === 'POST') {
      const me = sessionOf(req);
      if (!me) return json(res, 401, { code: 'UNAUTHORIZED' });
      let body = '';
      for await (const c of req) body += c;
      const { currentPassword, newPassword } = JSON.parse(body || '{}');
      if (me.password !== currentPassword) return json(res, 400, { code: 'INVALID_PASSWORD' });
      if (String(newPassword || '').length < 8) return json(res, 400, { code: 'PASSWORD_TOO_SHORT' });
      me.password = newPassword;
      return json(res, 200, { token: null });
    }
    if (path === '/sign-out' && req.method === 'POST') {
      const m = String(req.headers.cookie || '').match(/session_token=([^;]+)/);
      if (m) sessions.delete(m[1]);
      return json(res, 200, { success: true }, { 'Set-Cookie': `${COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=None` });
    }
    const user = sessionOf(req);
    if (path === '/get-session') {
      if (!user) return json(res, 200, null);
      return json(res, 200, { session: { userId: user.id }, user: { id: user.id, email: user.email } }, { 'set-auth-jwt': await sign(user) });
    }
    if (path === '/token') {
      if (!user) return json(res, 401, { code: 'UNAUTHORIZED' });
      return json(res, 200, { token: await sign(user) });
    }
    return json(res, 404, { code: 'NOT_FOUND' });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${server.address().port}`;
  return {
    base: origin,
    seen,
    sign,
    user: (email) => accounts.get(email),
    endSessions: () => sessions.clear(),
    disableSignUp: () => { state.signUpDisabled = true; },
    close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }),
  };
}
