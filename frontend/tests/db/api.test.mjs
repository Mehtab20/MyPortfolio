/*
 * The server functions against a real Postgres: migrations and seed, the
 * admin API's sign-in checks (401/403), drafts, publish, undo, reorder,
 * messages, error reports, the contact rate limit and the auth proxy.
 *
 *   TEST_DATABASE_URL=postgres://postgres@127.0.0.1:5432/postgres npm run test:db
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import { hasTestDb, testDb } from '../lib/db.mjs';
import { fakeAuth } from '../lib/fake-auth.mjs';
import { migrate } from '../../scripts/migrate.mjs';

const skip = !hasTestDb() && 'set TEST_DATABASE_URL to run the database tests';
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../../src/content/${f}.json`, import.meta.url), 'utf8'));

/** Call a Vercel-style handler and collect what it sends. */
async function call(handler, { method = 'GET', url = '/', body, headers = {} } = {}) {
  const req = Readable.from(body === undefined ? [] : [Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))]);
  Object.assign(req, { method, url, headers: { 'x-forwarded-for': '203.0.113.9', ...headers } });
  const out = { status: 200, headers: {}, body: '' };
  const res = {
    setHeader: (k, v) => { out.headers[k.toLowerCase()] = v; },
    set statusCode(v) { out.status = v; },
    get statusCode() { return out.status; },
    end: (b = '') => { out.body = String(b); },
  };
  await handler(req, res);
  try { out.json = JSON.parse(out.body); } catch { out.json = undefined; }
  return out;
}

describe('database and server functions', { skip }, () => {
  let db, auth, admin, content, report, authProxy, media;
  let adminToken, userToken;
  const as = (token) => ({ authorization: `Bearer ${token}` });
  const get = (path, token = adminToken) => call(admin, { url: `/api/admin/${path}`, headers: as(token) });
  const post = (path, body, token = adminToken) => call(admin, { method: 'POST', url: `/api/admin/${path}`, body, headers: as(token) });

  before(async () => {
    db = await testDb();
    auth = await fakeAuth({ users: [{ email: 'owner@example.com', password: 'correct horse' }, { email: 'visitor@example.com', password: 'another one' }] });
    process.env.NEON_AUTH_BASE_URL = auth.base;
    delete process.env.NEON_AUTH_JWKS_URL;
    await db.query('insert into admins (user_id, email) values ($1, $2)', [auth.user('owner@example.com').id, 'owner@example.com']);
    adminToken = await auth.sign(auth.user('owner@example.com'));
    userToken = await auth.sign(auth.user('visitor@example.com'));
    ({ default: admin } = await import('../../api/admin.js'));
    ({ default: content } = await import('../../api/content.js'));
    ({ default: report } = await import('../../api/report.js'));
    ({ default: authProxy } = await import('../../api/auth.js'));
    ({ default: media } = await import('../../api/media.js'));
  });
  after(async () => { await auth?.close(); await db?.close(); });

  test('migrations are recorded and a second run changes nothing', async () => {
    const names = (await db.query('select name from schema_migrations order by name')).map((r) => r.name);
    assert.deepEqual(names, fs.readdirSync(new URL('../../db/migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort());
    assert.deepEqual(await migrate(db.url, { log: () => {} }), []);
  });

  test('the seed matches the repository content, all published, in order', async () => {
    for (const c of ['projects', 'experience', 'education', 'services', 'skills']) {
      const rows = await db.query('select data from content where collection = $1 order by position', [c]);
      assert.deepEqual(rows.map((r) => r.data), read(c), c);
    }
    const [profile] = await db.query("select data, published_at from content where collection = 'profile'");
    assert.deepEqual(profile.data, read('profile'));
    assert.ok(profile.published_at);
  });

  test('accuracy rules in Postgres refuse every banned claim', async () => {
    for (const claim of ['92% accurate', 'serves 500+ daily patients', '99.9% uptime', 'cut time by 35%', 'production-ready', 'Testimonials', 'AWS certified']) {
      const [{ p }] = await db.query('select content_problems($1::jsonb) as p', [JSON.stringify({ body: claim })]);
      assert.ok(p.length > 0, claim);
    }
    const [{ p }] = await db.query('select content_problems($1::jsonb) as p', [JSON.stringify(read('projects'))]);
    assert.deepEqual(p, []);
  });

  test('every admin route answers 401 without a valid token', async () => {
    for (const path of ['overview', 'content?collection=projects', 'messages', 'errors', 'nope']) {
      assert.equal((await call(admin, { url: `/api/admin/${path}` })).status, 401, path);
      assert.equal((await call(admin, { url: `/api/admin/${path}`, headers: as('not.a.jwt') })).status, 401, path);
    }
    assert.equal((await call(admin, { method: 'POST', url: '/api/admin/publish', body: { id: crypto.randomUUID() } })).status, 401);
    const expired = await auth.sign(auth.user('owner@example.com'), { expiresIn: '-1m' });
    assert.equal((await get('overview', expired)).status, 401, 'expired token');
    // Rewritten URLs (/api/admin?path=…) are handled the same way.
    assert.equal((await call(admin, { url: '/api/admin?path=overview' })).status, 401);
  });

  test('a signed-in user who is not in admins gets 403', async () => {
    assert.equal((await get('overview', userToken)).status, 403);
    assert.equal((await post('errors-clear', {}, userToken)).status, 403);
  });

  test('overview and lists for the admin', async () => {
    const o = await get('overview');
    assert.equal(o.status, 200);
    assert.equal(o.json.counts.projects, read('projects').length);
    assert.equal(o.json.live.projects, read('projects').length);
    assert.equal(typeof o.json.unread, 'number');
    const list = await get('content?collection=projects');
    assert.deepEqual(list.json.map((r) => r.data.slug), read('projects').map((p) => p.slug));
    assert.ok(list.json.every((r) => r.state === 'live' && typeof r.updatedAt === 'number'));
    assert.equal((await get('content?collection=secrets')).status, 400);
    assert.equal((await get('me')).json.email, 'owner@example.com');
  });

  test('draft → publish → undo, with drafts never public', async () => {
    const [row] = (await get('content?collection=profile')).json;
    const original = row.data.tagline;
    const draft = { ...row.data, tagline: 'Draft tagline, not public yet.' };
    assert.equal((await post('save-draft', { id: row._id, draft })).status, 200);
    let pub = await call(content, { url: '/api/content' });
    assert.equal(pub.json.profile.tagline, original, 'draft is not public');
    assert.ok(!pub.body.includes('Draft tagline'), 'no draft anywhere in the public response');
    assert.match(pub.headers['cache-control'], /s-maxage=\d+/);

    assert.deepEqual((await post('publish', { id: row._id })).json, { ok: true });
    pub = await call(content, { url: '/api/content' });
    assert.equal(pub.json.profile.tagline, draft.tagline);

    const versions = (await get(`versions?id=${row._id}`)).json;
    assert.equal(versions[0].data.tagline, original, 'the replaced version is kept');
    assert.equal((await post('restore', { historyId: versions[0]._id })).status, 200);
    assert.equal((await get('content?collection=profile')).json[0].draft.tagline, original, 'restore puts it back as a draft');
    await post('publish', { id: row._id });
    assert.equal((await call(content, { url: '/api/content' })).json.profile.tagline, original);
  });

  test('a banned claim blocks publishing and nothing changes', async () => {
    const [row] = (await get('content?collection=profile')).json;
    const before = await db.query('select count(*)::int as n from history');
    await post('save-draft', { id: row._id, draft: { ...row.data, tagline: 'We are 92% accurate.' } });
    const r = await post('publish', { id: row._id });
    assert.equal(r.json.ok, false);
    assert.match(r.json.problems[0], /92%/);
    assert.deepEqual(await db.query('select count(*)::int as n from history'), before);
    assert.notEqual((await call(content, { url: '/api/content' })).json.profile.tagline, 'We are 92% accurate.');
    await post('discard', { id: row._id });
    assert.equal((await get('content?collection=profile')).json[0].draft, null);
  });

  test('create, reorder, hide and delete', async () => {
    const id = (await post('create', { collection: 'services', draft: { title: 'Test service', body: 'Temporary.', points: [] } })).json;
    let list = (await get('content?collection=services')).json;
    assert.equal(list.at(-1)._id, id);
    assert.equal(list.at(-1).state, 'unpublished');
    assert.ok(!(await call(content, { url: '/api/content' })).body.includes('Test service'));

    await post('move', { id, dir: -1 });
    list = (await get('content?collection=services')).json;
    assert.equal(list.at(-2)._id, id);
    assert.deepEqual(list.map((r) => r.position), list.map((_, i) => i), 'positions renumbered 0..n-1');
    await post('move', { id, dir: 1 });

    assert.deepEqual((await post('publish', { id })).json, { ok: true });
    assert.ok((await call(content, { url: '/api/content' })).body.includes('Test service'));
    await post('unpublish', { id });
    assert.ok(!(await call(content, { url: '/api/content' })).body.includes('Test service'));
    assert.equal((await get('overview')).json.hidden.some((h) => h._id === id), true);
    await post('remove', { id });
    assert.equal((await get('content?collection=services')).json.some((r) => r._id === id), false);
    assert.equal((await db.query('select count(*)::int as n from history where content_id is null and data->>\'title\' = $1', ['Test service']))[0].n, 1, 'the version taken off the site is kept after delete');

    const [profile] = (await get('content?collection=profile')).json;
    assert.equal((await post('remove', { id: profile._id })).status, 400, 'profile cannot be deleted');
    assert.equal((await post('save-draft', { id: 'not-a-uuid', draft: {} })).status, 400);
    assert.equal((await post('create', { collection: 'profile', draft: {} })).status, 400);
  });

  test('contact form stores a message, keeps the rate limit across restarts', async () => {
    const realFetch = globalThis.fetch;
    globalThis.fetch = async () => ({ ok: true, json: async () => ({}), text: async () => '' }); // Resend
    process.env.RESEND_API_KEY = 'test';
    delete process.env.TURNSTILE_SECRET_KEY;
    try {
      const msg = { name: 'Ali', email: 'ali@example.com', subject: 'Role', message: 'Hello Mehtab, we have a role.', startedAt: Date.now() - 10000 };
      const send = async (fresh) => {
        const { default: handler } = await import(`../../api/contact.js?${fresh}`);
        return (await call(handler, { method: 'POST', url: '/api/contact', body: msg, headers: { 'x-forwarded-for': '198.51.100.7' } })).status;
      };
      for (let i = 0; i < 5; i++) assert.equal(await send('warm'), 200, `request ${i + 1}`);
      assert.equal(await send('warm'), 429, '6th in 10 minutes is limited');
      assert.equal(await send(`cold-${Date.now()}`), 429, 'still limited after a cold start');
      assert.equal((await db.query('select count(distinct key)::int as n from rate_hits'))[0].n, 1, 'one key for one visitor');
      assert.ok(!(await db.query('select key from rate_hits')).some((r) => r.key.includes('198.51')), 'IP is hashed');

      const inbox = (await get('messages')).json;
      assert.equal(inbox.length, 5);
      assert.equal(inbox[0].name, 'Ali');
      assert.equal(inbox[0].read, false);
      assert.equal((await get('overview')).json.unread, 5);
      await post('message-update', { id: inbox[0]._id, read: true });
      await post('message-update', { id: inbox[1]._id, archived: true });
      assert.equal((await get('messages?archived=true')).json.length, 1);
      assert.equal((await get('overview')).json.unread, 3);
      await post('message-remove', { id: inbox[2]._id });
      assert.equal((await get('messages')).json.length, 3);

      // Lead pipeline: new by default, status changes are recorded once, notes saved, bad input refused.
      const lead = (await get('messages')).json[0];
      assert.equal(lead.status, 'new');
      assert.equal(lead.type, 'general');
      assert.deepEqual(lead.events, []);
      assert.equal((await post('message-status', { id: lead._id, status: 'qualified' })).status, 200);
      await post('message-status', { id: lead._id, status: 'qualified' });
      await post('message-notes', { id: lead._id, notes: 'Call on Monday' });
      const after = (await get('messages')).json.find((m) => m._id === lead._id);
      assert.equal(after.status, 'qualified');
      assert.equal(after.notes, 'Call on Monday');
      assert.equal(after.events.length, 1, 'unchanged status is not recorded twice');
      assert.ok(after.statusAt > 0);
      assert.equal((await post('message-status', { id: lead._id, status: 'hired' })).status, 400);
      assert.equal((await post('message-notes', { id: lead._id, notes: 'x'.repeat(5001) })).status, 400);
      assert.equal((await post('message-status', { id: lead._id, status: 'won' }, userToken)).status, 403);
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  test('error reports are stored, capped at 500 and cleared by the admin', async () => {
    assert.equal((await call(report, { method: 'POST', url: '/api/report', body: { message: 'boom', where: '/work/medref', stack: 'at x' }, headers: { 'x-forwarded-for': '192.0.2.1' } })).status, 204);
    const list = (await get('errors')).json;
    assert.equal(list[0].message, 'boom');
    assert.equal(list[0].where, '/work/medref');
    await db.query("insert into client_errors (message) select 'filler ' || g from generate_series(1, 520) g");
    await db.query("select record_client_error('last', '/', '')");
    assert.equal((await db.query('select count(*)::int as n from client_errors'))[0].n, 500);
    await post('errors-clear', {});
    assert.equal((await get('errors')).json.length, 0);
  });

  test('profile photo: admin-only upload, checked, served from /api/media with long caching', async () => {
    const webp = fs.readFileSync(new URL('../../src/assets/portrait.webp', import.meta.url));
    const body = { contentType: 'image/webp', data: webp.toString('base64'), width: 320, height: 320 };
    assert.equal((await call(admin, { method: 'POST', url: '/api/admin/upload-image', body })).status, 401, 'needs sign-in');
    assert.equal((await post('upload-image', body, userToken)).status, 403, 'needs an admin');
    assert.equal((await post('upload-image', { ...body, contentType: 'image/svg+xml' })).status, 400, 'no SVG (could carry script)');
    assert.equal((await post('upload-image', { ...body, contentType: 'image/png' })).status, 400, 'bytes must match the type');
    assert.equal((await post('upload-image', { ...body, data: Buffer.alloc(1_000_001, 1).toString('base64') })).status, 400, 'too large');
    const up = await post('upload-image', body);
    assert.equal(up.status, 200);
    assert.match(up.json.url, /^\/api\/media\/[0-9a-f-]{36}$/);
    const got = await call(media, { url: up.json.url });
    assert.equal(got.status, 200);
    assert.equal(got.headers['content-type'], 'image/webp');
    assert.match(got.headers['cache-control'], /immutable/);
    assert.equal(Number(got.headers['content-length']), webp.length);
    assert.equal((await call(media, { url: '/api/media/00000000-0000-0000-0000-000000000000' })).status, 404);
    assert.equal((await call(media, { url: '/api/media/../../etc' })).status, 404);

    const [row] = (await get('content?collection=profile')).json;
    await post('save-draft', { id: row._id, draft: { ...row.data, photo: up.json.url } });
    assert.deepEqual((await post('publish', { id: row._id })).json, { ok: true });
    assert.equal((await call(content, { url: '/api/content' })).json.profile.photo, up.json.url);
    const versions = (await get(`versions?id=${row._id}`)).json;
    await post('restore', { historyId: versions[0]._id });
    await post('publish', { id: row._id });
    assert.equal((await call(content, { url: '/api/content' })).json.profile.photo, undefined, 'undo goes back to the built-in photo');
  });

  test('auth proxy: sign in, sign up, token, sign out; first-party cookie; nothing else passed on', async () => {
    const origin = 'https://mehtabakbar.vercel.app';
    const bad = await call(authProxy, { method: 'POST', url: '/api/auth/sign-in/email', body: { email: 'owner@example.com', password: 'wrong' }, headers: { origin, 'content-type': 'application/json' } });
    assert.equal(bad.status, 401);
    const ok = await call(authProxy, { method: 'POST', url: '/api/auth?path=sign-in/email', body: { email: 'owner@example.com', password: 'correct horse' }, headers: { origin, 'content-type': 'application/json' } });
    assert.equal(ok.status, 200);
    const [cookie] = ok.headers['set-cookie'];
    assert.match(cookie, /^__Secure-neon-auth\.session_token=/);
    assert.match(cookie, /Path=\/api\/auth/);
    assert.match(cookie, /SameSite=Strict/);
    assert.match(cookie, /HttpOnly/);
    assert.doesNotMatch(cookie, /Domain=|SameSite=None|Partitioned/);
    assert.equal(auth.seen.at(-1).origin, origin, 'the browser origin is passed on');

    const pair = cookie.split(';')[0];
    const tok = await call(authProxy, { url: '/api/auth/token', headers: { cookie: pair } });
    assert.equal(tok.status, 200);
    assert.equal((await get('overview', tok.json.token)).status, 200, 'the token works on the admin API');
    assert.equal(tok.headers['cache-control'], 'no-store');

    // Sign-up is passed on (for the owner's first account) but grants nothing until the id is in admins.
    const up = await call(authProxy, { method: 'POST', url: '/api/auth/sign-up/email', body: { email: 'new@example.com', password: 'long enough pw', name: 'new' }, headers: { origin, 'content-type': 'application/json' } });
    assert.equal(up.status, 200);
    const newTok = await call(authProxy, { url: '/api/auth/token', headers: { cookie: up.headers['set-cookie'][0].split(';')[0] } });
    assert.equal((await get('overview', newTok.json.token)).status, 403, 'a new account is not an admin');
    auth.disableSignUp();
    assert.equal((await call(authProxy, { method: 'POST', url: '/api/auth/sign-up/email', body: { email: 'late@example.com', password: 'long enough pw' }, headers: { origin, 'content-type': 'application/json' } })).status, 400, 'closed once sign-ups are off');
    assert.equal((await call(authProxy, { method: 'POST', url: '/api/auth/admin/create-user', body: {} })).status, 404, 'other auth calls are not passed on');
    const cp = await call(authProxy, { method: 'POST', url: '/api/auth/change-password', body: { currentPassword: 'correct horse', newPassword: 'battery staple long' }, headers: { cookie: pair, origin, 'content-type': 'application/json' } });
    assert.equal(cp.status, 200, 'change-password is passed on');
    assert.equal((await call(authProxy, { method: 'POST', url: '/api/auth/sign-in/email', body: { email: 'owner@example.com', password: 'battery staple long' }, headers: { origin, 'content-type': 'application/json' } })).status, 200, 'new password works');
    assert.equal((await call(authProxy, { method: 'GET', url: '/api/auth/sign-in/email' })).status, 405);
    await call(authProxy, { method: 'POST', url: '/api/auth/sign-out', body: {}, headers: { cookie: pair, origin } });
    assert.equal((await call(authProxy, { url: '/api/auth/token', headers: { cookie: pair } })).status, 401);
  });
});
