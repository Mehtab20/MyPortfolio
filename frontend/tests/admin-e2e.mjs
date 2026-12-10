/*
 * Admin end-to-end suite against a real Postgres and a stand-in for Neon Auth
 * (tests/lib/fake-auth.mjs): sign-in, non-admin refusal, drafts, publish,
 * banned-claim block, version restore, reorder, search and shortcuts, error
 * reports, new items, inbox, unsaved-edit recovery, sign-out, phone layout.
 *
 *   npm run build
 *   TEST_DATABASE_URL=postgres://postgres@127.0.0.1:5432/postgres node tests/admin-e2e.mjs
 *
 * Visitors see published changes on their next page load, so site checks reload.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { serve } from './lib/serve.mjs';
import { launch } from './lib/browser.mjs';
import { hasTestDb, testDb } from './lib/db.mjs';
import { fakeAuth } from './lib/fake-auth.mjs';

if (!hasTestDb()) { console.error('Set TEST_DATABASE_URL (a local Postgres the tests may create databases on).'); process.exit(2); }
const EMAIL = 'owner@example.com';
const PASSWORD = 'test-only password';
const NEW_PASSWORD = 'a brand new password';
const db = await testDb();
const auth = await fakeAuth({ users: [{ email: EMAIL, password: PASSWORD }, { email: 'visitor@example.com', password: PASSWORD }] });
process.env.NEON_AUTH_BASE_URL = auth.base;
await db.query('insert into admins (user_id, email) values ($1, $2)', [auth.user(EMAIL).id, EMAIL]);
const SHOTS = process.env.SHOTS_DIR || path.join(os.tmpdir(), 'admin-shots');
fs.mkdirSync(SHOTS, { recursive: true });
const site_ = await serve(undefined, { api: true });
const B = site_.url;
const b = await launch();
const res = []; const ok = (n, c) => res.push(`${c ? 'PASS' : 'FAIL'}  ${n}`);
const errs = [];
const CSPV = [];
const _np = b.newPage.bind(b), _nc = b.newContext.bind(b);
const watch = (pg) => { pg.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) CSPV.push(m.text().slice(0, 160)); }); return pg; };
b.newPage = async (o) => watch(await _np(o));
b.newContext = async (o) => { const c = await _nc(o); const n = c.newPage.bind(c); c.newPage = async () => watch(await n()); return c; };
const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
const admin = await ctx.newPage(); const site = await ctx.newPage();
for (const p of [admin, site]) { p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404') && !m.text().includes('fonts.g')) errs.push(m.text()); }); }
admin.on('dialog', (d) => d.accept());
const TAG = `Realtime test ${Date.now()}: published from the admin.`;
const waitFor = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };
// Reload the public page (it fetches /api/content after it renders) until `fn` holds.
const reloadSite = async (url) => {
  const loaded = site.waitForResponse((r) => r.url().endsWith('/api/content'), { timeout: 5000 }).catch(() => {});
  await (url ? site.goto(url) : site.reload());
  await loaded; await site.waitForTimeout(150);
};
const siteShows = (fn, ms = 10000) => waitFor(async () => { await reloadSite(); return fn(); }, ms);
const signIn = async (page, email, password) => { await page.fill('#adm-email', email); await page.fill('#adm-pw', password); await page.click('button:has-text("Sign in")'); };

await admin.goto(B + '/admin'); await admin.waitForSelector('#adm-pw');
ok('login page asks for email and password', (await admin.locator('#adm-email').count()) === 1);
// First sign-in: create an account from the login page; it isn't an admin until listed.
await admin.click('text=First time here? Create the admin account');
await admin.fill('#adm-email', 'new-owner@example.com'); await admin.fill('#adm-pw', 'a long new password');
await admin.click('button:has-text("Create account")');
ok('creating an account explains the admins step', await waitFor(async () => (await admin.locator('.adm-msg[role=status]').count()) === 1 && (await admin.locator('.adm-msg[role=status]').innerText()).includes('admins table')));
ok('after creating, the form is back on Sign in', (await admin.locator('h1').innerText()) === 'Sign in');
const loginTargets = await admin.evaluate(() => [...document.querySelectorAll('.adm-login button, .adm-login a, .adm-login input')].filter((e) => e.getBoundingClientRect().height < 44).length);
ok('login page targets are at least 44 px', loginTargets === 0);
await signIn(admin, EMAIL, 'nope');
ok('wrong password refused', await waitFor(async () => (await admin.locator('.adm-msg[role=alert]').innerText()).includes('don’t match')));
await signIn(admin, 'visitor@example.com', PASSWORD);
ok('an account that is not an admin is refused', await waitFor(async () => (await admin.locator('.adm-msg[role=alert]').innerText()).includes('isn’t an admin')));
// The browser logs that refusal (403) and the wrong password (401); both were expected.
errs.splice(0, errs.length, ...errs.filter((e) => !/status of (401|403)/.test(e)));
await signIn(admin, EMAIL, PASSWORD);
ok('signs in to overview', await waitFor(async () => (await admin.locator('h1').innerText()) === 'Overview'));
ok('overview shows unread count', /^\d+$/.test(await admin.locator('.adm-stat >> nth=0 >> strong').innerText()));
const waiting = await admin.locator('#adm-waiting li a').allInnerTexts();
const offSite = await admin.locator('section[aria-labelledby=adm-hidden-t] li a').allInnerTexts();
ok('hidden items are listed apart from unpublished changes', offSite.every((t) => !waiting.includes(t)));

await reloadSite(B + '/');
const tag0 = await site.locator('.s-hero__tag').innerText();
await admin.click('.adm-side nav >> text=Profile');
ok('profile opens its editor', await waitFor(async () => (await admin.locator('label:has-text("Tagline")').count()) === 1));
const taglineFor = await admin.locator('label:has-text("Tagline")').getAttribute('for');
const tagline = admin.locator(`[id="${taglineFor}"]`);
await tagline.fill(TAG);
await admin.click('text=Save draft'); await admin.waitForTimeout(800);
await reloadSite();
ok('draft not visible on site', (await site.locator('.s-hero__tag').innerText()) === tag0);
await admin.click('.adm-actions >> text=Publish');
ok('published edit shows on the site after a reload', await siteShows(async () => (await site.locator('.s-hero__tag').innerText()) === TAG));

await tagline.fill('We are 92% accurate.'); await admin.click('.adm-actions >> text=Publish');
ok('banned claim blocks publish', await waitFor(async () => (await admin.locator('.adm-toast').innerText()).includes('92%')));
await admin.click('text=Discard changes'); await admin.waitForTimeout(500);
await reloadSite();
ok('site unchanged after blocked publish', (await site.locator('.s-hero__tag').innerText()) === TAG);

const nVersions = await admin.locator('.adm-list li').count();
ok(`versions listed (${nVersions})`, nVersions >= 1);
await admin.locator('.adm-list li >> text=Restore').last().click(); await admin.waitForTimeout(600);
await admin.click('.adm-actions >> text=Publish');
ok('restore an older version + publish reverts site', await siteShows(async () => (await site.locator('.s-hero__tag').innerText()) !== TAG));

// Profile photo: upload (cropped in the browser), publish, then back to the original.
const heroSrc = () => site.locator('.s-photo img').getAttribute('src');
const builtIn = await heroSrc();
ok('profile editor has a photo control', (await admin.locator('legend:has-text("Profile photo")').count()) === 1);
await admin.setInputFiles('#adm-photo-file', new URL('../public/icons/icon-512.png', import.meta.url).pathname);
ok('photo uploads and previews', await waitFor(async () => (await admin.locator('.adm-photo .adm-msg').innerText()).includes('New photo ready'), 10000)
  && /^\/api\/media\//.test(await admin.locator('.adm-photo__img').getAttribute('src')));
await admin.click('.adm-actions >> button:has-text("Publish")');
ok('new photo shows on the site', await siteShows(async () => /^\/api\/media\//.test(await heroSrc())));
ok('nav avatar uses it too', /^\/api\/media\//.test(await site.locator('.s-avatar').first().getAttribute('src')));
const shown = await site.evaluate(() => { const i = document.querySelector('.s-photo img'); return i.complete && i.naturalWidth; });
ok(`uploaded photo loads (${shown}px wide)`, shown > 0 && shown <= 640);
await admin.click('text=Use the original photo');
await admin.click('.adm-actions >> button:has-text("Publish")');
ok('back to the original photo', await siteShows(async () => (await heroSrc()) === builtIn));

await admin.click('.adm-side nav >> text=Projects'); await admin.waitForSelector('.adm-rowitem');
const nProjects = await admin.locator('.adm-rowitem').count();
ok('projects list', nProjects >= 2);
// Move the second project up, check the site's order, then put it back.
const second = (await admin.locator('.adm-rowitem >> nth=1 >> .adm-rowitem__title').innerText()).trim();
await admin.locator('.adm-rowitem >> nth=1 >> [aria-label="Move up"]').click();
ok('reorder shows on site', await siteShows(async () => (await site.locator('.s-project h3 >> nth=0').innerText()).includes(second)));
ok('reorder offers Undo', await waitFor(async () => (await admin.locator('.adm-toast__act').count()) === 1));
await admin.click('.adm-toast__act');
ok('reorder back', await siteShows(async () => (await site.locator('.s-project h3 >> nth=1').innerText()).includes(second)));

// Search, shortcuts, help (Phase D)
await admin.fill('#adm-search', 'Gohar');
ok('search filters the list', await waitFor(async () => (await admin.locator('.adm-rowitem').count()) === 1));
await admin.fill('#adm-search', 'zzz-no-match');
ok('no-match state offers to clear', (await admin.locator('.adm-empty >> text=Clear search').count()) === 1);
await admin.click('.adm-empty >> text=Clear search');
ok('clearing shows every item', await waitFor(async () => (await admin.locator('.adm-rowitem').count()) === nProjects));
await admin.click('h1'); await admin.keyboard.press('/');
ok('/ jumps to search', await admin.evaluate(() => document.activeElement?.id === 'adm-search'));
await admin.keyboard.type('?');
ok('? typed in a field stays text (no shortcut)', (await admin.locator('.adm-sheet').count()) === 0 && (await admin.inputValue('#adm-search')) === '?');
await admin.fill('#adm-search', ''); await admin.click('h1'); await admin.keyboard.press('Shift+?');
ok('? opens the shortcuts sheet as a dialog', (await admin.locator('.adm-sheet[role=dialog][aria-modal=true]').count()) === 1);
await admin.keyboard.press('Escape');
ok('Esc closes the sheet', (await admin.locator('.adm-sheet').count()) === 0);
ok('help link points at the admin guide', ((await admin.locator('.adm-help').first().getAttribute('href')) || '').includes('docs/ADMIN.md#'));
await admin.locator('.adm-rowitem__title >> nth=0').click(); await admin.waitForSelector('.adm-editor');
const slugFor = await admin.locator('label:has-text("Slug")').getAttribute('for');
ok('non-obvious fields carry a hint linked to the input', (await admin.locator(`[id="${slugFor}"]`).getAttribute('aria-describedby')) === `${slugFor}-hint` && (await admin.locator(`[id="${slugFor}-hint"]`).innerText()).includes('/work/'));
await admin.keyboard.press('ControlOrMeta+s');
ok('Ctrl/Cmd+S with nothing changed says so', await waitFor(async () => (await admin.locator('.adm-toast').innerText()).includes('Nothing to save')));
const kindFor = await admin.locator('label:has-text("Category")').getAttribute('for');
const kindBox = admin.locator(`[id="${kindFor}"]`);
const kind0 = await kindBox.inputValue();
await kindBox.fill(kind0 + ' (draft check)'); await admin.keyboard.press('ControlOrMeta+s');
ok('Ctrl/Cmd+S saves a draft while typing', await waitFor(async () => (await admin.locator('.adm-toast').innerText()).includes('Draft saved')));
await admin.click('text=Discard changes'); await admin.waitForTimeout(600);
ok('discard restores the published text', (await kindBox.inputValue()) === kind0);
const small = await admin.evaluate(() => [...document.querySelectorAll('.adm button, .adm a.adm-btn, .adm-help, .adm input:not([type=checkbox]), .adm-side nav a')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44).map((e) => e.outerHTML.slice(0, 60)));
ok('admin targets are at least 44 px' + (small.length ? `: ${small.join(' | ')}` : ''), small.length === 0);

// Client error reporting (Phase E): a script error on the public site shows up in admin.
{
  const marker = `E2E error ${Date.now()}`;
  await site.goto(B + '/'); await site.waitForTimeout(800);
  await site.evaluate((m) => setTimeout(() => { throw new Error(m); }), marker);
  await site.waitForTimeout(1200);
  await admin.click('.adm-side nav >> text=Site errors');
  ok('a visitor script error reaches admin › Site errors', await waitFor(async () => (await admin.locator('.adm-errrow strong', { hasText: marker }).count()) === 1, 8000));
  errs.splice(0, errs.length, ...errs.filter((e) => !e.includes(marker)));
}

await admin.click('.adm-side nav >> text=Experience'); await admin.waitForSelector('.adm-rowitem');
await admin.click('text=+ New');
ok('new item opens as not on site', await waitFor(async () => (await admin.locator('.adm-head .adm-pill').innerText()).includes('Not on site') || (await admin.locator('.adm-head .adm-pill').innerText()).includes('changes')));
const tfor = await admin.locator('label:has-text("Title") >> nth=0').getAttribute('for');
await admin.locator(`[id="${tfor}"]`).fill('Test role from admin');
await admin.click('.adm-actions >> text=Publish');
ok('new item appears on site', await siteShows(async () => (await site.locator('.s-timeline').innerText()).includes('Test role from admin')));
await admin.click('text=Delete…'); await admin.click('text=Confirm delete');
ok('deleted item leaves site', await siteShows(async () => !(await site.locator('.s-timeline').innerText()).includes('Test role from admin')));

await site.goto(B + '/#contact'); await site.waitForTimeout(3200);
await site.fill('#c-name', 'Sara'); await site.fill('#c-email', 'sara@example.com'); await site.fill('#c-message', 'Hi Mehtab, are you open to a Flutter role?');
await site.click('button[type=submit]');
ok('contact form saves to inbox', await waitFor(async () => (await site.locator('.s-form__status').innerText()).includes('sent')));
await admin.click('.adm-side nav >> text=Messages');
ok('inbox shows the new message', await waitFor(async () => (await admin.locator('.adm-msgrow:has-text("Sara")').count()) === 1));
await admin.click('.adm-msgrow:has-text("Sara")');
ok('opening marks read', await waitFor(async () => !(await admin.locator('.adm-msgrow:has-text("Sara")').getAttribute('class')).includes('is-unread')));
await admin.click('.adm-inbox__view >> text=Archive');
ok('archive moves it out of inbox', await waitFor(async () => (await admin.locator('.adm-msgrow:has-text("Sara")').count()) === 0));
await admin.click('.adm-tabs >> text=Archived');
ok('archived message is in Archived', await waitFor(async () => (await admin.locator('.adm-msgrow:has-text("Sara")').count()) >= 1));
const saraArchived = await admin.locator('.adm-msgrow:has-text("Sara")').count();
await admin.locator('.adm-msgrow:has-text("Sara")').first().click();
await admin.click('.adm-inbox__view >> text=Delete…');
ok('deleting a message asks in a dialog', await waitFor(async () => (await admin.locator('[role=dialog] >> text=Delete this message?').count()) === 1));
await admin.click('[role=dialog] >> text=Delete for good');
ok('deleted message is gone', await waitFor(async () => (await admin.locator('.adm-msgrow:has-text("Sara")').count()) === saraArchived - 1));
await admin.click('.adm-tabs >> text=Unread');
ok('Unread folder shows only unread messages', (await admin.locator('.adm-msgrow:not(.is-unread)').count()) === 0);
await admin.click('.adm-tabs >> text=Inbox');
await admin.screenshot({ path: path.join(SHOTS, 'adm-inbox.png') });
// Unsaved edits survive a reload and can be restored.
await admin.click('.adm-side nav >> text=Profile'); await admin.waitForSelector('label:has-text("Tagline")');
await tagline.fill('Unsaved backup check'); await admin.waitForTimeout(700);
await admin.reload(); await admin.waitForSelector('.adm-banner', { timeout: 8000 }).catch(() => {});
ok('unsaved edits offered after reload', (await admin.locator('.adm-banner').count()) === 1);
await admin.click('.adm-banner >> text=Restore them');
ok('restored edits back in the form', await waitFor(async () => (await admin.locator('textarea, input').evaluateAll((els) => els.some((e) => e.value === 'Unsaved backup check')))));
await admin.click('.adm-banner >> text=Discard').catch(() => {});
await admin.click('text=Save draft'); await admin.waitForTimeout(500); await admin.click('text=Discard changes'); await admin.waitForTimeout(500);
ok('success feedback shown', (await admin.locator('.adm-toast').innerText()).length > 0);


await admin.click('.adm-side nav >> text=Projects'); await admin.click('.adm-rowitem >> nth=1 >> .adm-rowitem__title'); await admin.waitForTimeout(800);
ok('project editor opens on the Card tab with a live preview', (await admin.locator('[role=tab][aria-selected=true]').innerText()).startsWith('Card') && (await admin.locator('.adm-preview .s-project h3').count()) === 1);
const titleFor = await admin.locator('label:has-text("Title") >> nth=0').getAttribute('for');
const t0 = await admin.locator(`[id="${titleFor}"]`).inputValue();
await admin.locator(`[id="${titleFor}"]`).fill(t0 + ' preview');
ok('preview follows typing', (await admin.locator('.adm-preview .s-project h3').innerText()) === t0 + ' preview');
await admin.locator(`[id="${titleFor}"]`).fill('');
await admin.click('.adm-actions button.adm-btn:text-is("Publish")');
ok('publishing with no title is stopped in the browser', await waitFor(async () => (await admin.locator('.adm-issues[role=alert]').innerText()).includes('Add a title')));
await admin.click('.adm-side nav >> text=Overview');
ok('leaving with unsaved edits asks first', await waitFor(async () => (await admin.locator('[role=dialog] >> text=Leave without saving?').count()) === 1));
await admin.keyboard.press('Escape');
ok('Esc keeps editing', (await admin.locator('[role=dialog]').count()) === 0 && (await admin.locator('.adm-ptabs').count()) === 1);
await admin.click('.adm-side nav >> text=Overview'); await admin.click('text=Discard edits'); await admin.waitForTimeout(500);
ok('discard leaves without saving', (await admin.locator('h1').innerText()) === 'Overview');
await admin.click('.adm-side nav >> text=Projects'); await admin.click('.adm-rowitem >> nth=1 >> .adm-rowitem__title'); await admin.waitForTimeout(800);
ok('the discarded title never reached the server', (await admin.locator(`[id="${titleFor}"]`).inputValue()) === t0);
await admin.locator('[role=tab]', { hasText: 'Case study' }).click();
const tabsText = await admin.locator('#adm-tabpanel legend').allInnerTexts();
ok('case study sections are in page order', tabsText.findIndex((t) => t.startsWith('Problem')) < tabsText.findIndex((t) => t.startsWith('Approach')) && tabsText.findIndex((t) => t.startsWith('Approach')) < tabsText.findIndex((t) => t.startsWith('Next')));
await admin.locator('.adm-item >> nth=0').evaluate((d) => (d.open = true));
await admin.screenshot({ path: path.join(SHOTS, 'adm-editor.png') });
await admin.click('.adm-side nav >> text=Overview'); await admin.waitForTimeout(600);
await admin.screenshot({ path: path.join(SHOTS, 'adm-overview.png') });
// Account: change the password, then sign in with the new one.
await admin.click('.adm-side nav >> text=Account'); await admin.waitForSelector('#acc-current');
await admin.fill('#acc-current', 'wrong one'); await admin.fill('#acc-new', 'a brand new password'); await admin.fill('#acc-again', 'a brand new password');
await admin.click('button:has-text("Change password")');
ok('wrong current password refused', await waitFor(async () => (await admin.locator('.adm-account .adm-msg[role=status]').innerText()).includes('isn’t right')));
errs.splice(0, errs.length, ...errs.filter((e) => !/status of 400/.test(e))); // that refusal was expected
await admin.fill('#acc-again', 'a different password');
ok('mismatched new passwords caught before sending', (await admin.locator('.adm-account [role=alert]').innerText()).includes('don’t match'));
await admin.fill('#acc-current', PASSWORD); await admin.fill('#acc-again', 'a brand new password');
await admin.click('button:has-text("Change password")');
ok('password changed', await waitFor(async () => (await admin.locator('.adm-account .adm-msg[role=status]').innerText()).includes('Password changed')));

await admin.click('text=Sign out');
ok('sign out returns to login', await waitFor(async () => (await admin.locator('#adm-pw').count()) === 1));

const m = await b.newPage({ viewport: { width: 390, height: 844 } });
await m.goto(B + '/admin'); await m.waitForSelector('#adm-pw');
await signIn(m, EMAIL, NEW_PASSWORD);
ok('signs in on a phone', await waitFor(async () => (await m.locator('h1').innerText()) === 'Overview'));
auth.endSessions(); // the session is revoked (signed out elsewhere, or expired)
await m.reload();
ok('an ended session → login (mobile)', await waitFor(async () => (await m.locator('#adm-pw').count()) === 1));
ok('session cookie is first-party and HttpOnly', (await m.context().cookies()).some((c) => c.name.endsWith('session_token') && c.httpOnly && c.path === '/api/auth'));
ok('no horizontal overflow on mobile admin', await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
ok('no runtime errors' + (errs.length ? ': ' + [...new Set(errs)].join(' | ') : ''), errs.length === 0);
console.log(res.join('\n'));
await b.close();
site_.close();
await auth.close();
await db.close();
const failed = res.filter((r) => r.startsWith('FAIL')).length;
console.log(`${failed ? '✗' : '✓'} admin e2e: ${res.length - failed}/${res.length} pass, CSP violations ${CSPV.length}`);
if (failed || CSPV.length) process.exit(1);
