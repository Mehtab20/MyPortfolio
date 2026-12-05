# Quality: rulebook → implementation → evidence

This maps the HCI + SQE + SQA master rulebook to what the portfolio actually does,
and to the check that proves it. A rule only counts as met when it has evidence that
runs again on every change.

**Gates on every pull request** (`.github/workflows/ci.yml`):

| Gate | Command | Fails when |
|---|---|---|
| Content accuracy | `node scripts/check-content.mjs` | a banned claim (fabricated metric, "production-ready", testimonials, certifications) or a missing evidence grade |
| Build integrity | `node scripts/check-build.mjs` | a route isn't pre-rendered, the canonical isn't `https://www.mehtabakbar.com`, or SEO tags are missing |
| Contact API | `node scripts/test-contact.mjs` | spam, rate-limit or validation scenarios regress |
| Dependencies | `npm audit --omit=dev --audit-level=high` | a high or critical vulnerability ships to visitors |
| Quality gate | `node scripts/check-quality.mjs` | any axe WCAG 2.2 A/AA or best-practice violation on 6 routes × 2 themes × 2 widths; a weak or missing security header; any CSP violation or JS error; contact errors not tied to their field |

Admin end-to-end checks (login, drafts, realtime publish, banned-claim block, versions,
reorder, inbox, unsaved-edit recovery, session expiry, mobile layout) need a Convex
backend, so they run locally before each admin change rather than in CI.

## HCI

| Rule | Implementation | Evidence |
|---|---|---|
| WCAG 2.2 AA (ISO/IEC 40500:2025) | Semantic landmarks, one h1 per page, no skipped heading levels, labelled forms, named landmarks in admin, 4.5:1 contrast in both themes | Quality gate: 0 axe violations, 24 combinations |
| 2.1.1 / 2.4.7 Keyboard and visible focus | Diagram explorer is a roving-tabindex button group with arrow keys; `:focus-visible` rings | Local audit: 45 tab stops, 0 focus issues |
| 2.5.3 Label in name | Diagram nodes take their accessible name from the visible text | Quality gate (`label-content-name-mismatch`) |
| 4.1.2 Name, role, value | Admin list tools sit outside `<summary>`, so no nested controls | Quality gate (`nested-interactive`) |
| 3.3.1 / 3.3.3 Error identification and suggestion | Contact form: per-field message, `aria-invalid`, `aria-describedby`, focus on first invalid field; summary in a live region | Quality gate, form step |
| 1.4.12 / reduced motion | Animations respect `prefers-reduced-motion` | axe runs with reduced motion |
| Respect user settings | Theme follows `prefers-color-scheme` until the visitor picks one; choice is remembered | `public/theme-init.js` |
| Nielsen #1 Visibility of status | Admin toast for every save, publish, reorder, archive and delete; "Unsaved edits" pill | Admin e2e: "success feedback shown" |
| Nielsen #3 / Shneiderman #6 Undo | Drafts before publish, discard, version history with restore, delete needs confirming | Admin e2e: versions, restore, discard |
| Nielsen #5 Error prevention | Banned claims block publishing; leaving with unsaved edits asks first; closing the tab warns | Admin e2e: "banned claim blocks publish" |
| Nielsen #9 Recover from errors | Failed writes say what happened and keep the edits; unsaved edits are backed up in the browser and offered back; an expired session explains itself on the sign-in screen | Admin e2e: "unsaved edits offered after reload", "expired token → login with explanation" |
| Error boundary | Plain, token-only fallback with a way home; no dependency on legacy CSS | `src/components/ErrorBoundary.jsx` |

## SQE (ISO/IEC 25010:2023 characteristics)

| Characteristic | Implementation | Evidence |
|---|---|---|
| Performance efficiency | Pre-rendered HTML, lazy admin and résumé routes, live content client loaded after first paint, 82 KB unused legacy CSS removed from the public bundle | Lab, 390 px, 4× CPU, ~1.6 Mbps: LCP 1.87 s on `/`, 0.94 s on a case study; CLS 0 |
| Compatibility | Works without JS (pre-rendered); no inline scripts | Quality gate under production CSP |
| Maintainability | Content as JSON with one shape function; admin and site share tokens | Lint, check-content |
| Reliability | Contact form: Convex inbox → `/api/contact` → mailto fallback; build never fails if Convex is down | `scripts/pull-content.mjs`, test-contact |
| Functional suitability | Every architecture claim on a case study carries an evidence grade and source | check-content |

## Security (OWASP Top 10:2025)

| Risk | Implementation | Evidence |
|---|---|---|
| A01 Broken access control | Every admin query and mutation calls `requireAdmin`; `/admin` is `noindex` and `no-store` | `convex/lib.js`, `vercel.json` |
| A02 Security misconfiguration | CSP (`script-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options, COOP, HSTS (Vercel) | Quality gate, header step |
| A03 Supply chain | Lockfile, `npm ci`, audit gate | `npm audit` = 0 vulnerabilities (runtime and dev) |
| A04 Cryptographic failures | Session tokens are 256-bit random, stored only as SHA-256 hashes, 14-day expiry; constant-time password compare | `convex/lib.js` |
| A05 Injection | React escaping; no `dangerouslySetInnerHTML` with user input; Convex validators on every argument | Code review |
| A07 Authentication failures | 8 failed sign-ins in 15 minutes locks sign-in; password lives only in the Convex environment | Observed lockout during local testing |
| A09 Logging | Convex logs every function call; contact rate limit 30/hour | Convex dashboard |

## SQA (ISO 9001:2026, IEEE 730-2026, IEEE 1012-2024)

- **Process:** work happens on a branch, CI must pass, the owner merges. Nothing reaches production without a review of the Vercel preview.
- **Verification vs validation:** the gates above verify; the owner validates on the preview before merging.
- **Traceability:** this file. Add a row when a rule gets a new implementation or check.
- **Known gaps (not yet met):**
  - Admin e2e is local only; moving it to CI needs a throwaway Convex deployment.
  - Field-level validation inside the generic admin editor (it validates on publish only).
  - Real-user Core Web Vitals aren't collected; the numbers above are lab measurements.

## Speed (budget enforced by `tests/speed.mjs` in CI)

Measured 6 Dec 2026 on the pre-rendered build, Chromium at 412 px with Slow-4G-like throttling (150 ms RTT, 1.6 Mbps, 4× CPU), gzip as on Vercel.

| Page | LCP | CLS | INP (menu, filter, pause) | Initial JS (gzip) |
|---|---|---|---|---|
| `/` | 884 ms | 0 | 120 ms | 100 KB |
| `/work/mehzu-ai` | 1,256 ms | 0 | 72 ms | 100 KB |
| **Budget** | ≤ 2,500 ms | ≤ 0.1 | ≤ 200 ms | ≤ 110 KB |

INP ≤ 200 ms keeps every interaction under the 400 ms Doherty threshold. A Lighthouse score is not computed in CI (the Lighthouse package is not installed); run it from Chrome DevTools → Lighthouse → Mobile to confirm ≥ 90.

## Screen readers

Structure is checked on every PR (`tests/e2e.mjs`, "SR" checks: landmarks, one `main`, heading order, accessible names, menu dialog state). The spoken experience is checked by hand with `docs/SCREEN_READER_CHECKLIST.md` (TalkBack and VoiceOver).

## Operations

| Concern | What is in place | Check |
|---|---|---|
| HTTPS only | `Strict-Transport-Security: max-age=63072000` declared in `vercel.json` (the live site already sent it by Vercel default on 6 Dec 2026; now it can't silently disappear). `includeSubDomains` is left off until every subdomain is confirmed HTTPS. | `check-quality.mjs` fails if HSTS is missing or under 1 year |
| Contact rate limit | `/api/contact` keeps its per-IP limit (5 per 10 min) in Convex (`rateHits`, keyed by a SHA-256 of the IP) when `SERVER_SECRET` is set in Vercel and Convex, so restarts don't reset it; in-memory fallback otherwise. The Convex form path also caps the inbox at 30 messages per hour. | `tests/contact-durable.mjs` (local Convex): 5 allowed, 6th limited, still limited after a cold start |
| Error tracking | Error boundary, `window.onerror` and unhandled rejections → `/api/report` (same origin, CSP unchanged) → Convex `clientErrors` (newest 500) → admin **Site errors**. | `tests/admin-e2e.mjs`: a thrown error on the site appears in admin |
| Uptime | Recommended: a free external monitor (e.g. UptimeRobot or Better Stack) pinging `https://www.mehtabakbar.com` every 5 minutes with email alerts. Needs no site change. | Owner sets it up |
