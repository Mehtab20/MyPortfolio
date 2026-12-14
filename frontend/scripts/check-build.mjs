/*
 * Post-build smoke test (no dependencies). Run after `npm run build`.
 * Checks that every public route was pre-rendered with real text and its own
 * metadata, that crawler files exist, and that no secret-looking value leaked
 * into public pages.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SITE_URL as CONFIGURED } from '../site.config.js';

// Expected public address: VITE_SITE_URL if set (as in the build), else site.config.js.
const SITE_URL = (process.env.VITE_SITE_URL || CONFIGURED).replace(/\/$/, '');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const errors = [];
const read = (p) => fs.readFileSync(path.join(dist, p), 'utf8');
const textOf = (html) => (html.split('<div id="root">')[1] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const routes = { 'index.html': 'Mehtab Akbar', 'resume/index.html': 'Experience', 'work/mehzu-ai/index.html': 'MehZu AI', 'work/medref/index.html': 'MedRef', 'work/gohar-hms/index.html': 'Gohar', 'projects/index.html': 'All projects', 'services/index.html': 'How a project', 'about/index.html': 'Skills by' };
for (const [file, must] of Object.entries(routes)) {
  if (!fs.existsSync(path.join(dist, file))) { errors.push(`missing ${file}`); continue; }
  const html = read(file);
  const text = textOf(html);
  if (text.length < 1500) errors.push(`${file}: only ${text.length} chars of pre-rendered text`);
  if (!text.includes(must)) errors.push(`${file}: expected "${must}" in pre-rendered text`);
  if (!html.includes(`<link rel="canonical" href="${SITE_URL}`)) errors.push(`${file}: canonical missing or not ${SITE_URL}`);
  if (html.includes('%VITE_SITE_URL%')) errors.push(`${file}: site address placeholder not replaced`);
  if (!html.includes('application/ld+json')) errors.push(`${file}: JSON-LD missing`);
}
// Short pages: present, titled and canonical, without the length rule.
for (const [file, must] of Object.entries({ 'privacy/index.html': 'Privacy' })) {
  if (!fs.existsSync(path.join(dist, file))) { errors.push(`missing ${file}`); continue; }
  const html = read(file);
  if (!textOf(html).includes(must)) errors.push(`${file}: expected "${must}" in pre-rendered text`);
  if (!html.includes(`<link rel="canonical" href="${SITE_URL}/privacy`)) errors.push(`${file}: canonical missing`);
}
for (const f of ['llms.txt', 'sitemap.xml', 'robots.txt', 'app.html']) if (!fs.existsSync(path.join(dist, f))) errors.push(`missing ${f}`);

// No server secrets in client assets.
for (const f of fs.readdirSync(path.join(dist, 'assets')).filter((n) => n.endsWith('.js'))) {
  const js = fs.readFileSync(path.join(dist, 'assets', f), 'utf8');
  if (/re_[A-Za-z0-9]{20,}|service_role|RESEND_API_KEY|sk-[A-Za-z0-9]{20,}/.test(js)) errors.push(`assets/${f}: secret-looking value`);
}

if (errors.length) { console.error(errors.map((e) => `✗ ${e}`).join('\n')); process.exit(1); }
console.log(`✓ build OK (${Object.keys(routes).length} pre-rendered routes)`);
