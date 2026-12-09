import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pictures, problems } from '../../src/admin/checks.js';

const projects = JSON.parse(fs.readFileSync(new URL('../../src/content/projects.json', import.meta.url)));

test('every published project passes the pre-publish checks', () => {
  for (const p of projects) assert.deepEqual(problems(p, 'projects'), [], p.slug);
});

test('a missing title and a bad slug are reported', () => {
  const r = problems({ title: ' ', slug: 'MedRef AI' }, 'projects');
  assert.equal(r.length, 2);
  assert.match(r[0], /title/);
  assert.match(r[1], /Slug/);
});

test('pictures without alt text are named', () => {
  const item = { title: 'X', slug: 'x', cover: { src: '/a.webp', alt: '' }, caseStudy: { gallery: { images: [{ src: '/b.webp', alt: 'B' }, { src: '/c.webp', alt: '' }] } } };
  assert.equal(pictures(item).length, 3);
  assert.deepEqual(problems(item, 'projects'), ['Cover needs alt text.', 'Gallery picture 2 needs alt text.']);
});

test('links need a full address, an email link or a site path', () => {
  const ok = { title: 'X', links: [{ label: 'Code', href: 'https://github.com/x/y' }, { label: 'Mail', href: 'mailto:a@b.co' }, { label: 'CV', href: '/resume' }] };
  assert.deepEqual(problems(ok, 'experience'), []);
  const bad = problems({ title: 'X', links: [{ label: 'Code', href: 'github.com/x' }] }, 'experience');
  assert.match(bad[0], /Code/);
});

test('slug is only checked for projects', () => {
  assert.deepEqual(problems({ title: 'BS Software Engineering' }, 'education'), []);
});
