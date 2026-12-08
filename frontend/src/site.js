/* The site's public address, set in frontend/site.config.js (see there). */
import { SITE_URL as CONFIGURED } from '../site.config.js';

export const SITE_URL = String(import.meta.env?.VITE_SITE_URL || CONFIGURED).replace(/\/$/, '');
/** Address shown as text, e.g. "mehtabakbar.vercel.app". */
export const SITE_HOST = new URL(SITE_URL).host.replace(/^www\./, '');
