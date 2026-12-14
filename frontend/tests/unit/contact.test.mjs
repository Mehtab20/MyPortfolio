import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMAIL_RE, MAX, MAX_BODY, formatInquiry, isSpam, parseBody, validateMessage } from '../../api/_validate.js';

const good = { name: 'Ali', email: 'ali@example.com', subject: 'Role', message: 'Hello Mehtab, we have a role.' };

test('a complete message passes and is trimmed', () => {
  const r = validateMessage({ ...good, name: '  Ali  ' });
  assert.equal(r.ok, true);
  assert.equal(r.message.name, 'Ali');
});

test('missing name, bad email or short message is "invalid"', () => {
  for (const bad of [{ name: '' }, { email: 'nope' }, { email: 'a@b' }, { message: 'too short' }]) {
    assert.deepEqual(validateMessage({ ...good, ...bad }), { ok: false, error: 'invalid' });
  }
});

test('email format', () => {
  assert.ok(EMAIL_RE.test('a.b+c@mail.example.pk'));
  assert.ok(!EMAIL_RE.test('a b@c.com'));
  assert.ok(!EMAIL_RE.test('a@b.c'));
});

test('fields are capped at their maximum length', () => {
  const r = validateMessage({ ...good, name: 'x'.repeat(500), message: 'y'.repeat(9000) });
  assert.equal(r.message.name.length, MAX.name);
  assert.equal(r.message.message.length, MAX.message);
});

test('empty subject gets a default', () => {
  assert.equal(validateMessage({ ...good, subject: ' ' }).message.subject, 'Portfolio enquiry');
});

test('bodies over the size limit are refused with too_large', () => {
  assert.throws(() => parseBody(' '.repeat(MAX_BODY + 1)), /too_large/);
  assert.deepEqual(parseBody(JSON.stringify(good)), good);
  assert.deepEqual(parseBody(''), {});
});

test('spam traps: honeypot field and filling faster than 2.5 s', () => {
  const now = 1_000_000;
  assert.equal(isSpam({ company: 'x' }, now), true);
  assert.equal(isSpam({ startedAt: now - 1000 }, now), true);
  assert.equal(isSpam({ startedAt: now - 10_000 }, now), false);
  assert.equal(isSpam({}, now), false);
});

test('inquiry type defaults to general and unknown types are refused', () => {
  assert.equal(validateMessage(good).message.type, 'general');
  assert.equal(validateMessage({ ...good, type: 'freelance' }).message.type, 'freelance');
  assert.equal(validateMessage({ ...good, type: 'toString' }).message.type, 'general');
});

test('formatInquiry labels the subject and adds budget and timeline', () => {
  const m = formatInquiry(validateMessage({ ...good, type: 'freelance', budget: ' $2k ', timeline: '6 weeks' }).message);
  assert.equal(m.subject, '[Freelance project] Role');
  assert.match(m.message, /Budget: \$2k\nTimeline: 6 weeks$/);
  assert.equal(formatInquiry(validateMessage(good).message).message, good.message);
});
