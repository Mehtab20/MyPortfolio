/*
 * Responsive sweep: every public page at 10 sizes (320 px phone to 1920 px
 * desktop, plus phone landscape) in dark and light. Fails on sideways
 * scrolling, on standalone links or buttons under 24 px (WCAG 2.5.8; links
 * inside a sentence are exempt), and on text under 12 px.
 *
 *   npm run build && node tests/responsive.mjs
 */
import { serve } from './lib/serve.mjs';
import { launch } from './lib/browser.mjs';

const SIZES = [[320, 640], [375, 812], [430, 932], [600, 960], [768, 1024], [1024, 768], [1440, 900], [1920, 1080], [844, 390], [932, 430]];
const PAGES = ['/', '/work/mehzu-ai', '/work/medref', '/work/gohar-hms', '/resume', '/no-such-page'];
const site = await serve();
const browser = await launch();
const problems = [];

for (const [w, h] of SIZES) {
  for (const theme of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, isMobile: w < 1000, hasTouch: w < 1000 });
    const page = await ctx.newPage();
    for (const route of PAGES) {
      await page.goto(site.url + route, { waitUntil: 'networkidle' });
      await page.waitForTimeout(200);
      const r = await page.evaluate(() => {
        const shown = (e) => e.offsetParent && !e.closest('.s-menu, [aria-hidden="true"], .s-hp');
        const inSentence = (e) => [...(e.parentElement?.childNodes || [])].some((n) => n.nodeType === 3 && n.textContent.trim());
        const name = (e) => (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 24);
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          small: [...document.querySelectorAll('.site a[href], .site button')].filter((e) => shown(e) && !inSentence(e) && e.getBoundingClientRect().height < 24).map(name),
          tiny: [...document.querySelectorAll('.site *')].filter((e) => shown(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(name),
        };
      });
      const where = `${w}×${h} ${theme} ${route}`;
      if (r.overflow > 0) problems.push(`${where}: scrolls sideways by ${r.overflow} px`);
      if (r.small.length) problems.push(`${where}: targets under 24 px: ${[...new Set(r.small)].join(', ')}`);
      if (r.tiny.length) problems.push(`${where}: text under 12 px: ${[...new Set(r.tiny)].join(', ')}`);
    }
    await ctx.close();
  }
}

await browser.close();
site.close();
const n = SIZES.length * 2 * PAGES.length;
if (problems.length) { console.error(`✗ responsive: ${problems.length} problems in ${n} page views\n  ${problems.join('\n  ')}`); process.exit(1); }
console.log(`✓ responsive: ${n} page views (10 sizes × 2 themes × ${PAGES.length} pages), no sideways scroll, targets ≥ 24 px, text ≥ 12 px`);
