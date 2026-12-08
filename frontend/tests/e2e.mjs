/*
 * Public-site end-to-end suite: navigation, theme, case studies, diagram and
 * layer explorers, contact form errors, keyboard, phone menu, overflow at
 * 375/820/1440 px, reduced motion, runtime errors and CSP violations.
 *
 *   npm run build && node tests/e2e.mjs                 (Chromium)
 *   BROWSER=firefox node tests/e2e.mjs                    (or webkit)
 */
import { serve } from './lib/serve.mjs';
import { launch, BROWSER } from './lib/browser.mjs';

const site = await serve();
const B = site.url;
const b = await launch();
const res = []; const ok = (n, c) => res.push(`${c ? 'PASS' : 'FAIL'}  ${n}`);
const errs = [];
const near = (p, id, tol = 90) => p.evaluate(([i, t]) => Math.abs(document.getElementById(i).getBoundingClientRect().top) < t, [id, tol]);
const CSPV = [];
const _np = b.newPage.bind(b), _nc = b.newContext.bind(b);
const watch = (pg) => { pg.on('console', (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) CSPV.push(m.text().slice(0, 160)); }); return pg; };
b.newPage = async (o) => watch(await _np(o));
b.newContext = async (o) => { const c = await _nc(o); const n = c.newPage.bind(c); c.newPage = async () => watch(await n()); return c; };
let p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !m.text().includes('TUNNEL') && !m.text().includes('404')) errs.push(m.text()); });
await p.goto(B + '/', { waitUntil: 'load' }); await p.waitForTimeout(800);
ok('home title', (await p.title()).includes('Flutter Developer'));
ok('light theme by default', (await p.evaluate(() => document.documentElement.dataset.theme)) === 'light');
ok('one h1', (await p.locator('h1').count()) === 1);
ok('5 project cards', (await p.locator('.s-project').count()) === 5);
ok('4 case-study links + internship code link', (await p.locator('a.s-project__go[href^="/work/"]').count()) === 4 && (await p.locator('a.s-project__go[href^="https://github.com/"]').count()) === 1);
ok('every card has a real screenshot', (await p.locator('.s-project .s-thumb--shot img').count()) === 5);
await p.click('.s-filter button >> text=Featured'); await p.waitForTimeout(150);
ok('featured filter', (await p.locator('.s-project').count()) === 4);
await p.click('.s-filter button >> text=All');
ok('sections present', await p.evaluate(() => ['about', 'work', 'experience', 'contact'].every(id => document.getElementById(id))));
await p.click('.s-nav__links >> text=About'); await p.waitForTimeout(1300);
ok('nav scrolls to About', await near(p, 'about'));
await p.waitForTimeout(300);
ok('active nav item', (await p.locator('.s-nav__link[aria-current=true]').innerText()) === 'About');
const before = await p.evaluate(() => document.documentElement.dataset.theme);
await p.click('.s-theme button[aria-pressed=false]'); await p.waitForTimeout(200);
const after = await p.evaluate(() => document.documentElement.dataset.theme);
ok(`theme toggles (${before} → ${after})`, before !== after && (await p.evaluate(() => localStorage.getItem('portfolio-theme'))) === after);
ok('theme bg applied', ['rgb(3, 5, 7)', 'rgb(246, 249, 251)'].includes(await p.evaluate(() => getComputedStyle(document.querySelector('.site')).backgroundColor)));
ok('theme switch reflects state', (await p.locator('.s-theme button[aria-pressed=true]').count()) === 1);
ok('hexagon grid background applied', await p.evaluate(() => getComputedStyle(document.querySelector('.site')).backgroundImage.includes('svg')));
await p.click('.s-theme button[aria-pressed=false]');
await p.click('a.s-project__go >> nth=0'); await p.waitForTimeout(600);
ok('project card links to case study', p.url().endsWith('/work/mehzu-ai'));
ok('case study title', (await p.title()).includes('MehZu AI') && (await p.locator('h1').innerText()).includes('MehZu'));
ok('gallery has 7 real screens with alt + labels', (await p.locator('.s-gallery img[alt]').count()) === 7 && (await p.locator('.s-gallery figcaption').count()) === 7);
ok('private repo: no code links', (await p.locator('.s-explorer__src, .s-diagram__panel .s-explorer__src').count()) === 0 && (await p.locator('text=Private repository').count()) === 1);
await p.goto(B + '/work/medref'); await p.waitForTimeout(600);
ok('diagram explorer opens on a hot node', (await p.locator('.s-diagram__panel h3').innerText()) === 'NLP service');
ok('diagram nodes are buttons', (await p.locator('.pv-hit[role=button]').count()) === 8);
await p.click('.pv-hit:has-text("Suggested contacts")'); await p.waitForTimeout(150);
ok('click selects node + shows partial grade', (await p.locator('.s-diagram__panel h3').innerText()) === 'Suggested contacts' && (await p.locator('.s-diagram__panel .s-grade--partial').count()) === 1);
ok('selected node pressed + edges lit', (await p.locator('.pv-hit[aria-pressed=true]').count()) === 1 && (await p.locator('.pv-edge--on').count()) >= 1);
await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150);
ok('arrow key moves diagram selection + focus', (await p.locator('.s-diagram__panel h3').innerText()) === 'Saved history' && (await p.evaluate(() => document.activeElement.getAttribute('data-node'))) !== null);
ok('node source link', (await p.locator('.s-diagram__panel .s-explorer__src').getAttribute('href')).endsWith('api/history.py'));
ok('explorer lists 6 layers', (await p.locator('.s-layer').count()) === 6);
await p.click('.s-layer >> text=NLP'); await p.waitForTimeout(150);
ok('explorer selects layer', (await p.locator('.s-explorer__panel h3').innerText()) === 'NLP' && (await p.locator('.s-explorer__panel .s-grade--verified').count()) === 1);
ok('explorer source link', (await p.locator('.s-explorer__panel .s-explorer__src').getAttribute('href')).includes('nlp_service.py'));
await p.keyboard.press('ArrowDown'); await p.waitForTimeout(150);
ok('arrow key moves selection', (await p.locator('.s-explorer__panel h3').innerText()) === 'Models');
ok('no stale MedRef claims', !(await p.evaluate(() => /spaCy \+ classifier|Nearby specialists|NLP and CNN models analyse/.test(document.body.innerText))));
await p.click('.s-cs__next'); await p.waitForTimeout(400);
ok('next case study link', p.url().endsWith('/work/gohar-hms'));
await p.click('text=All work'); await p.waitForTimeout(1600);
ok('back to /#work scrolls', p.url().endsWith('/#work') && await near(p, 'work', 120));
await p.goto(B + '/#projects'); await p.waitForTimeout(1600);
ok('old #projects link lands on work', await near(p, 'work', 120));
await p.goto(B + '/work/gohar-hms'); await p.waitForTimeout(500);
ok('desktop gallery frames', (await p.locator('.s-gallery figure.is-desktop').count()) === 6);
await p.goto(B + '/work/progree-internship'); await p.waitForTimeout(500);
ok('no case study redirects home', new URL(p.url()).pathname === '/');
await p.goto(B + '/nope'); await p.waitForTimeout(400);
ok('404 page', (await p.locator('h1').innerText()).includes('isn’t'));
await p.goto(B + '/resume'); await p.waitForTimeout(400);
ok('résumé renders', (await p.locator('.s-cv__name').innerText()) === 'Mehtab Akbar');
await p.goto(B + '/#contact'); await p.waitForTimeout(900);
await p.click('button[type=submit]'); await p.waitForTimeout(200);
ok('form validation: per-field errors linked to inputs', (await p.locator('.s-form__status').innerText()).includes('highlighted') && (await p.locator('#c-email[aria-invalid="true"]').count()) === 1 && (await p.locator('#c-email').getAttribute('aria-describedby')) === 'c-email-err' && (await p.locator('#c-email-err').innerText()).length > 0);
ok('focus moves to first invalid field', await p.evaluate(() => ['c-name', 'c-email', 'c-message'].includes(document.activeElement?.id)));
await p.fill('#c-name', 'Test'); await p.fill('#c-email', 'a@b.co'); await p.fill('#c-message', 'Hello there, testing the form.');
await p.click('button[type=submit]'); await p.waitForTimeout(600);
ok('submit reaches inbox (or falls back to email)', /sent|email me directly/.test(await p.locator('.s-form__status').innerText()));
await p.goto(B + '/'); await p.waitForTimeout(400); await p.keyboard.press('Tab');
ok('skip link first in tab order', (await p.evaluate(() => document.activeElement.textContent)) === 'Skip to content');
ok('all images have alt', await p.evaluate(() => [...document.images].every(i => i.hasAttribute('alt'))));
await p.close();
p = await b.newPage({ viewport: { width: 375, height: 740 } });
p.on('pageerror', e => errs.push(e.message));
await p.goto(B + '/'); await p.waitForTimeout(600);
ok('no horizontal overflow (375)', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await p.click('.s-nav__menu-btn'); await p.waitForTimeout(600);
ok('menu opens + locks scroll', (await p.locator('.s-menu.is-open').count()) === 1 && (await p.evaluate(() => document.body.style.overflow)) === 'hidden');
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
ok('Escape closes menu', (await p.locator('.s-menu.is-open').count()) === 0);
await p.click('.s-nav__menu-btn'); await p.waitForTimeout(500);
await p.click('.s-menu__item >> text=Experience'); await p.waitForTimeout(3500);
ok('menu link navigates + closes', (await p.locator('.s-menu.is-open').count()) === 0 && await near(p, 'experience'));
for (const path of ['/work/mehzu-ai', '/work/medref', '/work/gohar-hms', '/work/portfolio', '/resume']) { await p.goto(B + path); await p.waitForTimeout(400); ok(`no overflow ${path}`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
await p.close();
p = await b.newPage({ viewport: { width: 820, height: 1180 } }); await p.goto(B + '/'); await p.waitForTimeout(500);
ok('no overflow (tablet 820)', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await p.close();
p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); await p.goto(B + '/'); await p.waitForTimeout(300);
ok('reduced motion shows content at once', (await p.evaluate(() => getComputedStyle(document.querySelector('.s-hero__name')).opacity)) === '1');
await p.click('.s-nav__links >> text=Work'); await p.waitForTimeout(60);
ok('reduced motion: menu links jump instantly (no smooth scroll)', await near(p, 'work'));
await p.close();
// Installability: manifest linked, valid, icons load.
p = await b.newPage(); await p.goto(B + '/'); await p.waitForTimeout(300);
const man = await p.evaluate(async () => {
  const href = document.querySelector('link[rel=manifest]')?.getAttribute('href');
  if (!href) return null;
  const m = await (await fetch(href)).json();
  const sizes = await Promise.all(m.icons.map(async (i) => { const r = await fetch(i.src); return r.ok && (await r.blob()).type === 'image/png'; }));
  return { m, iconsOk: sizes.every(Boolean) };
});
ok('web app manifest: name, start_url /, standalone, 192 + 512 + maskable icons that load', Boolean(man && man.m.name && man.m.short_name && man.m.start_url === '/' && man.m.display === 'standalone' && ['192x192', '512x512'].every((s) => man.m.icons.some((i) => i.sizes === s)) && man.m.icons.some((i) => i.purpose === 'maskable') && man.iconsOk));
await p.close();
// Screen-reader structure (what TalkBack and VoiceOver read out).
for (const path of ['/', '/work/medref', '/resume']) {
  p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await p.goto(B + path); await p.waitForTimeout(500);
  const sr = await p.evaluate(() => {
    const levels = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter((h) => h.offsetParent !== null).map((h) => +h.tagName[1]);
    const skips = levels.some((l, i) => i > 0 && l > levels[i - 1] + 1);
    const nameOf = (el) => (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') && document.getElementById(el.getAttribute('aria-labelledby'))?.textContent || el.textContent || el.querySelector('img')?.alt || el.title || '').trim();
    const unnamed = [...document.querySelectorAll('a[href], button, [role=button], input, textarea, select')].filter((el) => el.offsetParent !== null && !el.closest('[inert]'))
      .filter((el) => (el.matches('input, textarea, select') ? !(el.labels?.length || el.getAttribute('aria-label')) : !nameOf(el)));
    return { landmarks: ['header', 'nav', 'main', 'footer'].every((t) => document.querySelector(t)), mains: document.querySelectorAll('main').length, firstH1: levels[0] === 1, skips, unnamed: unnamed.map((e) => e.outerHTML.slice(0, 80)) };
  });
  ok(`SR ${path}: header, nav, main, footer landmarks; one main`, sr.landmarks && sr.mains === 1);
  ok(`SR ${path}: headings start at h1 and never skip a level`, sr.firstH1 && !sr.skips);
  ok(`SR ${path}: every control has an accessible name` + (sr.unnamed.length ? `: ${sr.unnamed.join(' | ')}` : ''), sr.unnamed.length === 0);
  await p.close();
}
p = await b.newPage({ viewport: { width: 375, height: 740 } });
await p.goto(B + '/'); await p.waitForTimeout(400);
const btn = p.locator('.s-nav__menu-btn');
const closedState = await btn.getAttribute('aria-expanded');
await btn.click(); await p.waitForTimeout(400);
ok('SR: menu button announces expanded state and the menu is a named modal dialog', closedState === 'false' && (await btn.getAttribute('aria-expanded')) === 'true' && (await p.locator('#site-menu[role=dialog][aria-modal=true][aria-label=Menu]').count()) === 1);
await p.close();
ok('no runtime errors' + (errs.length ? ': ' + errs.join(' | ') : ''), errs.length === 0);
console.log(res.join('\n'));
await b.close();
site.close();
const failed = res.filter((r) => r.startsWith('FAIL')).length;
console.log(`${failed ? '✗' : '✓'} e2e (${BROWSER}): ${res.length - failed}/${res.length} pass, CSP violations ${CSPV.length}`);
if (failed || CSPV.length) process.exit(1);
