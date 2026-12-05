#!/usr/bin/env node
/*
 * Quality gate for the public site (see docs/QUALITY.md).
 *
 *   1. Security headers in vercel.json are present and strict.
 *   2. Every pre-rendered route passes axe-core WCAG 2.2 A/AA rules,
 *      in light and dark themes, on desktop and phone widths.
 *   3. Pages run under the production CSP with no violations or JS errors.
 *   4. The contact form reports errors per field, linked to its input.
 *
 * Needs a built dist/ and a Chrome binary (CHROME_PATH, default /usr/bin/google-chrome).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const fail = [];
const pass = (m) => console.log(`✓ ${m}`);

/* 1. Headers ------------------------------------------------------------ */
const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const all = vercel.headers.find((h) => h.source === '/(.*)');
const H = Object.fromEntries((all?.headers || []).map((h) => [h.key.toLowerCase(), h.value]));
const csp = H['content-security-policy'] || '';
const need = {
  'x-content-type-options': /^nosniff$/,
  'referrer-policy': /strict-origin/,
  'permissions-policy': /camera=\(\)/,
  'content-security-policy': /default-src 'self'/,
  'x-frame-options': /^DENY$/,
  'strict-transport-security': /max-age=(3153[6-9]\d{3}|315[4-9]\d{4}|31[6-9]\d{5}|3[2-9]\d{6}|[4-9]\d{7}|\d{9,})/, // ≥ 1 year
};
for (const [k, re] of Object.entries(need)) if (!re.test(H[k] || '')) fail.push(`header ${k} missing or weak`);
const scriptSrc = (csp.match(/script-src ([^;]+)/) || [])[1] || '';
if (/unsafe-inline|unsafe-eval|\*/.test(scriptSrc)) fail.push(`CSP script-src too loose: ${scriptSrc}`);
if (!/frame-ancestors 'none'/.test(csp)) fail.push('CSP frame-ancestors must be none');
if (!/object-src 'none'/.test(csp)) fail.push("CSP object-src must be 'none'");
if (!fail.length) pass('security headers');

/* Static server that applies the production headers -------------------- */
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.txt': 'text/plain', '.xml': 'application/xml', '.pdf': 'application/pdf', '.woff2': 'font/woff2' };
const localCsp = csp.replace('; upgrade-insecure-requests', '');
const server = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u.startsWith('/api/')) { s.writeHead(404); return s.end(); }
  let f = path.join(DIST, u);
  if (!f.startsWith(DIST)) { s.writeHead(400); return s.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) f = path.join(DIST, 'app.html');
  s.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Content-Security-Policy': localCsp });
  fs.createReadStream(f).pipe(s);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://127.0.0.1:${server.address().port}`;

/* 2–4. Browser checks --------------------------------------------------- */
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' });
const routes = ['/', '/work/mehzu-ai', '/work/medref', '/work/gohar-hms', '/resume', '/no-such-page'];
const views = [
  { name: 'desktop', width: 1366, height: 900 },
  { name: 'phone', width: 390, height: 844 },
];
let checked = 0;
const runtime = [];

for (const theme of ['light', 'dark']) {
  for (const v of views) {
    // Axe is injected, so this context skips CSP; the context below enforces it.
    const ctx = await browser.newContext({ viewport: v, reducedMotion: 'reduce', bypassCSP: true });
    await ctx.addInitScript((t) => localStorage.setItem('portfolio-theme', t), theme);
    const page = await ctx.newPage();
    for (const r of routes) {
      await page.goto(BASE + r, { waitUntil: 'networkidle' });
      await page.addScriptTag({ content: axeSource });
      const res = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } }));
      for (const x of res.violations) fail.push(`axe ${x.id} (${x.impact}) on ${r} [${theme} ${v.name}]: ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`);
      checked++;
    }
    await ctx.close();
  }
}
pass(`axe WCAG 2.2 AA: ${checked} page/theme/viewport combinations checked`);

const strict = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const sp = await strict.newPage();
sp.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|404/.test(m.text())) runtime.push(m.text().slice(0, 200)); });
sp.on('pageerror', (e) => runtime.push(e.message));
for (const r of routes) { await sp.goto(BASE + r, { waitUntil: 'networkidle' }); await sp.waitForTimeout(200); }
if (runtime.length) for (const e of new Set(runtime)) fail.push(`runtime/CSP: ${e}`);
else pass('pages run under the production CSP with no errors');

await sp.goto(BASE + '/#contact', { waitUntil: 'networkidle' });
await sp.fill('#c-email', 'not-an-email');
await sp.click('.s-form button[type=submit]');
const form = await sp.evaluate(() => {
  const e = document.getElementById('c-email');
  const err = document.getElementById(e.getAttribute('aria-describedby') || '');
  return { invalid: e.getAttribute('aria-invalid'), msg: err?.textContent || '', focus: document.activeElement?.id };
});
if (form.invalid !== 'true' || !form.msg) fail.push('contact form: email error is not linked to its field');
else if (!['c-name', 'c-email', 'c-message'].includes(form.focus)) fail.push('contact form: focus does not move to the first invalid field');
else pass('contact form errors are per field and announced');

await browser.close();
server.close();

if (fail.length) {
  console.error(`\n✗ ${fail.length} quality problem(s):\n  - ${fail.join('\n  - ')}`);
  process.exit(1);
}
console.log('\n✓ quality gate passed');
