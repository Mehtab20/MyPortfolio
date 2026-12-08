/*
 * The site's public address, in one place. Set by VITE_SITE_URL (frontend/.env,
 * or a Vercel environment variable that overrides it). To move the site to
 * another domain, change that one value and redeploy.
 */
export const SITE_URL = String(import.meta.env.VITE_SITE_URL || 'https://mehtabakbar.vercel.app').replace(/\/$/, '');
/** Address shown as text, e.g. "mehtabakbar.vercel.app". */
export const SITE_HOST = new URL(SITE_URL).host.replace(/^www\./, '');
