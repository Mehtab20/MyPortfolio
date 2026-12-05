/*
 * Report client errors to /api/report (same origin, so CSP stays strict).
 * At most 5 distinct reports per page load; never throws.
 */
const sent = new Set();

export function reportError(error, where = '') {
  try {
    if (typeof window === 'undefined' || sent.size >= 5) return;
    const message = String(error?.message || error || 'Unknown error').slice(0, 500);
    const key = `${message}|${where}`;
    if (sent.has(key)) return;
    sent.add(key);
    const body = JSON.stringify({ message, where: `${location.pathname} ${where}`.trim(), stack: String(error?.stack || '').slice(0, 2000) });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/report', new Blob([body], { type: 'application/json' }));
    else fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch { /* reporting must never break the page */ }
}

/** Catch uncaught errors and unhandled promise rejections. Call once on the client. */
export function listenForErrors() {
  window.addEventListener('error', (e) => reportError(e.error || e.message, `${e.filename || ''}:${e.lineno || ''}`));
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason, 'unhandled promise'));
}
