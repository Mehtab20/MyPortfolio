import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { looksValid, mergeLive, shapeContent } from '../../src/data/shape.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../../src/content/${f}.json`, import.meta.url), 'utf8'));
const RAW = { profile: read('profile'), about: read('about'), services: read('services'), skills: read('skills'), experience: read('experience'), education: read('education'), projects: read('projects') };

test('built-in content is valid and shapes into what pages read', () => {
  assert.equal(looksValid(RAW), true);
  const c = shapeContent(RAW);
  for (const k of ['profile', 'about', 'glance', 'services', 'experience', 'education', 'toolkit', 'work']) assert.ok(c[k], k);
  assert.ok(c.about.paragraphs.length > 0);
});

test('getProject finds by slug and returns undefined for unknown slugs', () => {
  const c = shapeContent(RAW);
  const first = RAW.projects[0];
  assert.equal(c.getProject(first.slug), first);
  assert.equal(c.getProject('no-such-project'), undefined);
});

test('project slugs are unique and URL-safe', () => {
  const slugs = RAW.projects.map((p) => p.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const s of slugs) assert.match(s, /^[a-z0-9-]+$/);
});

test('live data missing required fields is rejected', () => {
  assert.equal(looksValid(null), false);
  assert.equal(looksValid({ ...RAW, profile: {} }), false);
  assert.equal(looksValid({ ...RAW, projects: null }), false);
});

test('empty live collections keep the built-in copy', () => {
  const merged = mergeLive(RAW, { projects: null, services: [{ title: 'New' }] });
  assert.equal(merged.projects, RAW.projects);
  assert.deepEqual(merged.services, [{ title: 'New' }]);
});
