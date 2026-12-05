/*
 * Local check that /api/contact's rate limit survives a restart when it is
 * kept in Convex. Needs a local Convex backend (npx convex dev) with
 * SERVER_SECRET set (npx convex env set SERVER_SECRET <value>).
 *
 *   CONVEX_URL=http://127.0.0.1:3210 SERVER_SECRET=<value> node tests/contact-durable.mjs
 */
import { Readable } from 'node:stream';
import assert from 'node:assert/strict';

if (!process.env.CONVEX_URL || !process.env.SERVER_SECRET) { console.error('Set CONVEX_URL and SERVER_SECRET.'); process.exit(2); }
const ip = `198.51.100.${Math.floor(Math.random() * 250)}-${Date.now()}`;
const body = { name: 'Ali', email: 'ali@example.com', message: 'Hello Mehtab, rate limit check.', startedAt: Date.now() - 10000 };
const realFetch = globalThis.fetch;
// Let Convex calls through; fake the email provider.
globalThis.fetch = (url, opts) => (String(url).startsWith(process.env.CONVEX_URL) ? realFetch(url, opts) : Promise.resolve({ ok: true, json: async () => ({}), text: async () => '' }));
process.env.RESEND_API_KEY = 'test';

async function call(fresh) {
  // A fresh import is a cold start: the in-memory map is empty.
  const { default: handler } = await import(`../api/contact.js?${fresh}`);
  const req = Readable.from([Buffer.from(JSON.stringify(body))]);
  req.method = 'POST';
  req.headers = { 'x-forwarded-for': ip };
  let status;
  await handler(req, { setHeader() {}, set statusCode(v) { status = v; }, end() {} });
  return status;
}

for (let i = 0; i < 5; i++) assert.equal(await call(`warm`), 200, `request ${i + 1} allowed`);
assert.equal(await call('warm'), 429, '6th request in 10 minutes is limited');
assert.equal(await call(`cold-${Date.now()}`), 429, 'still limited after a cold start');
console.log('✓ durable contact rate limit: 5 allowed, 6th limited, still limited after a restart');
