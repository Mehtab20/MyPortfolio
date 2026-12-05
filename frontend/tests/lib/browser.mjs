/* Launch the browser named by BROWSER (chromium | firefox | webkit). */
import { chromium, firefox, webkit } from 'playwright-core';

export const BROWSER = process.env.BROWSER || 'chromium';

// Fixed text rendering so screenshots are repeatable.
const STABLE = ['--font-render-hinting=none', '--disable-lcd-text', '--disable-gpu', '--force-color-profile=srgb'];

export function launch() {
  if (BROWSER === 'firefox') return firefox.launch();
  if (BROWSER === 'webkit') return webkit.launch();
  return chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: STABLE });
}
