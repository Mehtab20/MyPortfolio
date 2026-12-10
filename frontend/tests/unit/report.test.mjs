import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import handler from '../../api/report.js';

const call = async (body, { method = 'POST', ip = '10.1.1.1' } = {}) => {
  const req = Readable.from([Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))]);
  req.method = method;
  req.headers = { 'x-forwarded-for': ip };
  let status;
  await handler(req, { setHeader() {}, set statusCode(v) { status = v; }, end() {} });
  return status;
};

test('only POST is accepted', async () => assert.equal(await call({}, { method: 'GET', ip: 'a' }), 405));
test('a report needs a message', async () => assert.equal(await call({ where: '/' }, { ip: 'b' }), 400));
test('oversized reports are refused', async () => assert.equal(await call({ message: 'x'.repeat(5000) }, { ip: 'c' }), 413));
test('without a database configured, reports are accepted and dropped', async () => assert.equal(await call({ message: 'boom', where: '/' }, { ip: 'd' }), 204));
test('more than 20 reports in 10 minutes from one IP are refused', async () => {
  let last;
  for (let i = 0; i < 21; i++) last = await call({ message: `e${i}` }, { ip: 'e' });
  assert.equal(last, 429);
});
