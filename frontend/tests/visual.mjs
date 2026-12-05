/*
 * Visual regression: screenshots of the public pages at 360, 768 and 1280 px
 * in dark and light, compared pixel by pixel with tests/visual-baseline/.
 *
 *   node tests/visual.mjs            compare (fails on any changed pixel beyond the tolerance)
 *   node tests/visual.mjs --update   write new baselines (only for intended design changes)
 *   DIST=../base/dist OUT=/tmp/base node tests/visual.mjs --update   shoot another build
 *   OUT=/tmp/base node tests/visual.mjs                              compare this build with it
 *   DIFF_OUT=dir   also save the changed screenshots there
 *
 * Motion is paused and the clock hidden so shots are repeatable. Chromium only:
 * font rendering differs between engines.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './lib/serve.mjs';
import { launch } from './lib/browser.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const UPDATE = process.argv.includes('--update');
const DIR = process.env.OUT || path.join(here, 'visual-baseline');
const TOLERANCE = 0.001; // share of pixels allowed to differ (anti-aliasing noise)
const PAGES = [['home', '/'], ['case', '/work/mehzu-ai'], ['resume', '/resume']];
const WIDTHS = [360, 768, 1280];
const THEMES = ['dark', 'light'];

const site = await serve(process.env.DIST ? path.resolve(process.env.DIST) : undefined);
const browser = await launch();
fs.mkdirSync(DIR, { recursive: true });
const failures = [];

for (const theme of THEMES) {
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce' });
    await ctx.addInitScript((t) => { try { localStorage.setItem('portfolio-theme', t); localStorage.setItem('portfolio-motion', 'off'); } catch { /* */ } }, theme);
    const page = await ctx.newPage();
    for (const [name, route] of PAGES) {
      await page.goto(site.url + route, { waitUntil: 'networkidle' });
      await page.addStyleTag({ content: '*{caret-color:transparent!important;animation:none!important;transition:none!important} .s-contact__time,[data-volatile]{visibility:hidden!important}' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      const file = path.join(DIR, `${name}-${width}-${theme}.png`);
      const shot = await page.screenshot({ fullPage: true });
      if (UPDATE || !fs.existsSync(file)) { fs.writeFileSync(file, shot); continue; }
      let diff = await compare(page, fs.readFileSync(file), shot);
      if (diff > TOLERANCE) { // one retry: rule out a frame caught mid-paint
        await page.waitForTimeout(800);
        diff = await compare(page, fs.readFileSync(file), await page.screenshot({ fullPage: true }));
      }
      if (diff > TOLERANCE && process.env.DIFF_OUT) { fs.mkdirSync(process.env.DIFF_OUT, { recursive: true }); fs.writeFileSync(path.join(process.env.DIFF_OUT, path.basename(file)), shot); }
      if (diff > TOLERANCE) failures.push(`${name} ${width}px ${theme}: ${(diff * 100).toFixed(2)}% of pixels changed`);
    }
    await ctx.close();
  }
}

/** Share of differing pixels, computed in the page with two canvases (no image library needed). */
async function compare(page, a, b) {
  const blank = await page.context().newPage();
  const r = await blank.evaluate(async ([x, y]) => {
    const load = (b64) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = `data:image/png;base64,${b64}`; });
    const [ia, ib] = await Promise.all([load(x), load(y)]);
    if (ia.width !== ib.width || ia.height !== ib.height) return 1;
    const px = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const da = px(ia); const db = px(ib); let n = 0;
    for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 24) n++;
    return n / (da.length / 4);
  }, [a.toString('base64'), b.toString('base64')]);
  await blank.close();
  return r;
}

await browser.close();
site.close();
if (UPDATE) console.log(`✓ wrote ${THEMES.length * WIDTHS.length * PAGES.length} screenshots to ${path.relative(process.cwd(), DIR)}`);
else if (failures.length) { console.error(`✗ visual diff:\n  ${failures.join('\n  ')}`); process.exit(1); }
else console.log(`✓ visual: ${THEMES.length * WIDTHS.length * PAGES.length} screenshots match the baseline`);
