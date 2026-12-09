/*
 * Admin end-to-end suite (needs a local Convex backend, so it runs locally,
 * not in CI): sign-in and lockout, drafts, realtime publish, banned-claim
 * block, version restore, reorder, inbox, unsaved-edit recovery, session
 * expiry, phone layout.
 *
 *   npx convex dev                      (local backend on 127.0.0.1:3210)
 *   npm run build                       (with VITE_CONVEX_URL pointing at it)
 *   ADMIN_TEST_PASSWORD=... node tests/admin-e2e.mjs
 *
 * ADMIN_TEST_PASSWORD is the ADMIN_PASSWORD of your *local* deployment only.
 */
import { serve } from './lib/serve.mjs';
import { launch } from './lib/browser.mjs';

const PASSWORD = process.env.ADMIN_TEST_PASSWORD;
if (!PASSWORD) { console.error('Set ADMIN_TEST_PASSWORD (local deployment only).'); process.exit(2); }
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

await admin.goto(B + '/admin'); await admin.waitForSelector('#adm-pw');
ok('login page', true);
await admin.fill('#adm-pw', 'nope'); await admin.click('button:has-text("Sign in")');
ok('wrong password refused', await waitFor(async () => (await admin.locator('.adm-msg[role=alert]').innerText()).includes('isn’t right')));
await admin.fill('#adm-pw', PASSWORD); await admin.click('button:has-text("Sign in")');
ok('signs in to overview', await waitFor(async () => (await admin.locator('h1').innerText()) === 'Overview'));
ok('overview shows unread count', /^\d+$/.test(await admin.locator('.adm-stat >> nth=0 >> strong').innerText()));
const waiting = await admin.locator('#adm-waiting li a').allInnerTexts();
const offSite = await admin.locator('section[aria-labelledby=adm-hidden-t] li a').allInnerTexts();
ok('hidden items are listed apart from unpublished changes', offSite.every((t) => !waiting.includes(t)));

await site.goto(B + '/'); await site.waitForTimeout(1500);
const tag0 = await site.locator('.s-hero__tag').innerText();
await admin.click('.adm-side nav >> text=Profile');
ok('profile opens its editor', await waitFor(async () => (await admin.locator('label:has-text("Tagline")').count()) === 1));
const tagline = admin.locator('textarea#' + (await admin.locator('label:has-text("Tagline")').getAttribute('for')).replace(/([^\w-])/g, '\\$1') + ', input#' + (await admin.locator('label:has-text("Tagline")').getAttribute('for')).replace(/([^\w-])/g, '\\$1'));
await tagline.fill(TAG);
await admin.click('text=Save draft'); await admin.waitForTimeout(800);
ok('draft not visible on site', (await site.locator('.s-hero__tag').innerText()) === tag0);
await admin.click('.adm-actions >> text=Publish');
ok('published edit appears on open site without reload', await waitFor(async () => (await site.locator('.s-hero__tag').innerText()) === TAG));

await tagline.fill('We are 92% accurate.'); await admin.click('.adm-actions >> text=Publish');
ok('banned claim blocks publish', await waitFor(async () => (await admin.locator('.adm-toast').innerText()).includes('92%')));
await admin.click('text=Discard changes'); await admin.waitForTimeout(500);
ok('site unchanged after blocked publish', (await site.locator('.s-hero__tag').innerText()) === TAG);

const nVersions = await admin.locator('.adm-list li').count();
ok(`versions listed (${nVersions})`, nVersions >= 2);
await admin.locator('.adm-list li >> text=Restore').last().click(); await admin.waitForTimeout(600);
await admin.click('.adm-actions >> text=Publish');
ok('restore an older version + publish reverts site', await waitFor(async () => (await site.locator('.s-hero__tag').innerText()) !== TAG));

await admin.click('.adm-side nav >> text=Projects'); await admin.waitForSelector('.adm-rowitem');
const nProjects = await admin.locator('.adm-rowitem').count();
ok('projects list', nProjects >= 2);
// Move the second project up, check the site's order, then put it back.
const second = (await admin.locator('.adm-rowitem >> nth=1 >> .adm-rowitem__title').innerText()).trim();
await admin.locator('.adm-rowitem >> nth=1 >> [aria-label="Move up"]').click();
ok('reorder is live on site', await waitFor(async () => (await site.locator('.s-project h3 >> nth=0').innerText()).includes(second)));
ok('reorder offers Undo', await waitFor(async () => (await admin.locator('.adm-toast__act').count()) === 1));
await admin.click('.adm-toast__act');
ok('reorder back', await waitFor(async () => (await site.locator('.s-project h3 >> nth=1').innerText()).includes(second)));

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
if (process.env.SERVER_SECRET) {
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
ok('new item appears on site', await waitFor(async () => (await site.locator('.s-timeline').innerText()).includes('Test role from admin')));
await admin.click('text=Delete…'); await admin.click('text=Confirm delete');
ok('deleted item leaves site', await waitFor(async () => !(await site.locator('.s-timeline').innerText()).includes('Test role from admin')));

await site.goto(B + '/#contact'); await site.waitForTimeout(3200);
await site.fill('#c-name', 'Sara'); await site.fill('#c-email', 'sara@example.com'); await site.fill('#c-message', 'Hi Mehtab, are you open to a Flutter role?');
await site.click('button[type=submit]');
ok('contact form saves to inbox', await waitFor(async () => (await site.locator('.s-form__status').innerText()).includes('sent')));
await admin.click('.adm-side nav >> text=Messages');
ok('inbox shows new message live', await waitFor(async () => (await admin.locator('.adm-msgrow:has-text("Sara")').count()) === 1));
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
await admin.screenshot({ path: '/home/claude/shots/adm-inbox.png' });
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
await admin.screenshot({ path: '/home/claude/shots/adm-editor.png' });
await admin.click('.adm-side nav >> text=Overview'); await admin.waitForTimeout(600);
await admin.screenshot({ path: '/home/claude/shots/adm-overview.png' });
await admin.click('text=Sign out');
ok('sign out returns to login', await waitFor(async () => (await admin.locator('#adm-pw').count()) === 1));

const m = await b.newPage({ viewport: { width: 390, height: 844 } });
await m.addInitScript(() => localStorage.setItem('mehtab-admin-token', 'x'.repeat(64)));
await m.goto(B + '/admin'); await m.waitForSelector('#adm-pw');
ok('expired token → login with explanation (mobile)', (await m.locator('.adm-msg').first().innerText()).includes('session ended'));
ok('no horizontal overflow on mobile admin', await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
ok('no runtime errors' + (errs.length ? ': ' + [...new Set(errs)].join(' | ') : ''), errs.length === 0);
console.log(res.join('\n'));
await b.close();
site_.close();
const failed = res.filter((r) => r.startsWith('FAIL')).length;
console.log(`${failed ? '✗' : '✓'} admin e2e: ${res.length - failed}/${res.length} pass, CSP violations ${CSPV.length}`);
if (failed || CSPV.length) process.exit(1);
