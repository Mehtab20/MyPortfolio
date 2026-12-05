/*
 * Speed budget (Chromium, mobile-like throttling close to Lighthouse's
 * "Slow 4G": 150 ms RTT, 1.6 Mbps down, 4x CPU slowdown, 412 px wide).
 *
 *   node tests/speed.mjs     fails when a page exceeds the budget
 *
 * LCP and CLS come from PerformanceObserver; INP is the slowest of a few real
 * interactions (open menu, toggle theme, filter projects) from the Event
 * Timing API; initial JS is the transferred size of scripts on first load.
 * Each page is measured 3 times and the median is compared with the budget,
 * so one noisy run on a busy CI machine doesn't fail the build.
 */
import { serve } from './lib/serve.mjs';
import { launch } from './lib/browser.mjs';

export const BUDGET = { lcp: 2500, cls: 0.1, inp: 200, initialJsKb: 110 };
const PAGES = ['/', '/work/mehzu-ai'];

const site = await serve();
const browser = await launch();
const rows = [];
let failed = false;

const RUNS = 3;
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

async function measure(route) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  let jsBytes = 0;
  cdp.on('Network.loadingFinished', (e) => { if (scripts.has(e.requestId)) jsBytes += e.encodedDataLength; });
  const scripts = new Set();
  cdp.on('Network.responseReceived', (e) => { if (e.type === 'Script' && e.response.url.startsWith(site.url)) scripts.add(e.requestId); });
  await page.addInitScript(() => {
    window.__m = { lcp: 0, cls: 0, inp: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) window.__m.inp = Math.max(window.__m.inp, e.duration); }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
  });
  await page.goto(site.url + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const initialJsKb = Math.round(jsBytes / 1024);
  // Interactions a visitor makes in the first minute.
  await page.tap('.s-nav__menu-btn'); await page.waitForTimeout(400);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  if (route === '/') { await page.locator('.s-filter button').nth(1).tap(); await page.waitForTimeout(300); }
  await page.locator('.s-footer button').first().tap().catch(() => {}); await page.waitForTimeout(400);
  const m = await page.evaluate(() => window.__m);
  await ctx.close();
  return { lcp: Math.round(m.lcp), cls: Number(m.cls.toFixed(3)), inp: Math.round(m.inp), initialJsKb };
}

for (const route of PAGES) {
  const runs = [];
  for (let i = 0; i < RUNS; i++) runs.push(await measure(route));
  const r = { route };
  for (const k of Object.keys(BUDGET)) r[k] = median(runs.map((x) => x[k]));
  const over = Object.entries(BUDGET).filter(([k, v]) => r[k] > v).map(([k]) => k);
  if (over.length) failed = true;
  rows.push({ ...r, over });
}

await browser.close();
site.close();
console.log(`median of ${RUNS} runs`);
console.log('page              LCP ms  CLS    INP ms  initial JS KB');
for (const r of rows) console.log(`${r.route.padEnd(18)}${String(r.lcp).padEnd(8)}${String(r.cls).padEnd(7)}${String(r.inp).padEnd(8)}${r.initialJsKb}${r.over.length ? `   OVER: ${r.over.join(', ')}` : ''}`);
console.log(`budget            ≤${BUDGET.lcp}   ≤${BUDGET.cls}   ≤${BUDGET.inp}    ≤${BUDGET.initialJsKb}`);
if (failed) { console.error('✗ speed budget exceeded'); process.exit(1); }
console.log('✓ speed budget met');
