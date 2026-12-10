# Quality: rulebook → implementation → evidence

This maps the HCI + SQE + SQA master rulebook to what the portfolio actually does,
and to the check that proves it. A rule only counts as met when it has evidence that
runs again on every change.

**Gates on every pull request** (`.github/workflows/ci.yml`):

| Gate | Command | Fails when |
|---|---|---|
| Content accuracy | `node scripts/check-content.mjs` | a banned claim (fabricated metric, "production-ready", testimonials, certifications) or a missing evidence grade |
| Build integrity | `node scripts/check-build.mjs` | a route isn't pre-rendered, the canonical isn't the site address (`site.config.js`), or SEO tags are missing |
| Contact API | `node scripts/test-contact.mjs` | spam, rate-limit or validation scenarios regress |
| Dependencies | `npm audit --omit=dev --audit-level=high` | a high or critical vulnerability ships to visitors |
| Quality gate | `node scripts/check-quality.mjs` | any axe WCAG 2.2 A/AA or best-practice violation on 6 routes × 2 themes × 2 widths; a weak or missing security header; any CSP violation or JS error; contact errors not tied to their field |
| Database and API | `npm run test:db` (throwaway Postgres in CI) | migrations or seed break; any `/api/admin/*` route answers without a valid token (401) or to a non-admin (403); publish, undo, reorder, delete, inbox, error reports, contact rate limit or the auth proxy regress |
| Admin end-to-end | `npm run test:admin` (Postgres + a stand-in for Neon Auth, in CI) | sign-in, first account, non-admin refusal, drafts, publish, banned-claim block, versions, reorder, inbox, unsaved-edit recovery, ended session, phone layout |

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
| Reliability | Contact form: `/api/contact` (email + inbox) → mailto fallback; build and site never fail if the database is down (built-in content is used) | `scripts/pull-content.mjs`, `scripts/vercel-build.mjs`, test-contact |
| Functional suitability | Every architecture claim on a case study carries an evidence grade and source | check-content |

## Security (OWASP Top 10:2025)

| Risk | Implementation | Evidence |
|---|---|---|
| A01 Broken access control | Every `/api/admin/*` call verifies the Neon Auth token and the `admins` table on the server before anything else (401/403); the browser never connects to the database; `/admin` is `noindex` and `no-store` | `api/_auth.js`, `api/admin.js`, `tests/db/api.test.mjs` |
| A02 Security misconfiguration | CSP (`script-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options, COOP, HSTS (Vercel) | Quality gate, header step |
| A03 Supply chain | Lockfile, `npm ci`, audit gate | `npm audit` = 0 vulnerabilities (runtime and dev) |
| A04 Cryptographic failures | Passwords and sessions are handled by Neon Auth; admin tokens are EdDSA-signed JWTs checked against Neon's public keys with issuer, audience and 15-minute expiry; the session cookie is HttpOnly, Secure, SameSite=Strict | `api/_auth.js`, `api/auth.js` |
| A05 Injection | React escaping; no `dangerouslySetInnerHTML` with user input; parameterised SQL only; ids checked as UUIDs; table checks on every column | `api/admin.js`, `db/migrations/001_schema.sql` |
| A07 Authentication failures | Neon Auth (Better Auth) handles sign-in and its rate limiting; sign-ups switched off after the owner's account exists; a new account gets nothing until listed in `admins` | `docs/ADMIN.md`, `tests/db/api.test.mjs` |
| A09 Logging | Vercel function logs (errors logged without personal data); contact rate limit 5 per 10 minutes per hashed IP | Vercel dashboard |

## SQA (ISO 9001:2026, IEEE 730-2026, IEEE 1012-2024)

- **Process:** work happens on a branch, CI must pass, the owner merges. Nothing reaches production without a review of the Vercel preview.
- **Verification vs validation:** the gates above verify; the owner validates on the preview before merging.
- **Traceability:** this file. Add a row when a rule gets a new implementation or check.
- **Known gaps (not yet met):**
  - The admin e2e uses a stand-in for Neon Auth; the real sign-in is checked by hand on the Vercel preview.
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
| Contact rate limit | `/api/contact` keeps its per-IP limit (5 per 10 min) in Postgres (`rate_hits`, keyed by a SHA-256 of the IP) so restarts don't reset it; in-memory fallback without a database. | `tests/db/api.test.mjs`: 5 allowed, 6th limited, still limited after a cold start |
| Error tracking | Error boundary, `window.onerror` and unhandled rejections → `/api/report` (same origin, CSP unchanged) → Postgres `client_errors` (newest 500) → admin **Site errors**. | `tests/admin-e2e.mjs`: a thrown error on the site appears in admin |
| Uptime | Recommended: a free external monitor (e.g. UptimeRobot or Better Stack) pinging the live address (`site.config.js`, now `https://mehtabakbar.vercel.app`) every 5 minutes with email alerts. Needs no site change. | Owner sets it up |


## Re-audit: 104 items (6 Dec 2026, after PRs #16–#21)

**99 Applied, 4 applied in code with one owner step left, 1 N/A.** Statuses come from the code, the CI checks and the local runs named in each row.

| Area | Item | Status | Evidence |
|---|---|---|---|
| HCI · Nielsen | 1 Visibility of system status | Applied | Active menu row, "Sending…" + live status line, admin Live/Unpublished pills and toasts |
| HCI · Nielsen | 2 Match with the real world | Applied | Plain verb labels ("Let's talk", "Download résumé"); familiar icons |
| HCI · Nielsen | 3 User control and freedom | Applied | Esc/✕ close menu, back-to-top, Pause animation, admin discard + 20-version restore |
| HCI · Nielsen | 4 Consistency and standards | Applied | All colours are tokens (`00-tokens.css`, `--adm-*`); one ring recipe; one button system; favicon matches identity |
| HCI · Nielsen | 5 Error prevention | Applied | Per-field validation, submit locked while sending, publish blocked on invalid content, confirm delete, unsaved-edit warning |
| HCI · Nielsen | 6 Recognition rather than recall | Applied | Text label on every icon; menu lists all sections; current section marked |
| HCI · Nielsen | 7 Flexibility and efficiency | Applied | Admin search on every list, `/`, Ctrl/⌘+S, `?` dialog (admin e2e); skip link, filter, diagram arrow keys |
| HCI · Nielsen | 8 Aesthetic and minimalist design | Applied | One job per element on phone; facts row hidden on phone; only ring + caret move |
| HCI · Nielsen | 9 Recognise, diagnose, recover from errors | Applied | Field errors linked + focus; email fallback; 404; error boundary; admin offline drafts |
| HCI · Nielsen | 10 Help and documentation | Applied | Admin field hints (aria-describedby), empty states, Help links to `docs/ADMIN.md` sections |
| HCI · Shneiderman | 1 Strive for consistency | Applied | Same header, buttons, cards, tokens on every page |
| HCI · Shneiderman | 2 Seek universal usability | Applied | WCAG 2.2 AA gate, two themes, reduced motion, print résumé, 360–1440 px, three browser engines |
| HCI · Shneiderman | 3 Offer informative feedback | Applied | Form states; admin save/publish toasts; "Nothing to save" on Ctrl/⌘+S |
| HCI · Shneiderman | 4 Design dialogs that yield closure | Applied | "Message sent"; "Draft saved. Not on the site yet." → Publish |
| HCI · Shneiderman | 5 Prevent errors | Applied | See Nielsen 5 |
| HCI · Shneiderman | 6 Permit easy reversal | Applied | Version restore, discard, theme and motion toggles |
| HCI · Shneiderman | 7 Keep users in control | Applied | Pause animation; no autoplay or pop-ups; new-tab links announced |
| HCI · Shneiderman | 8 Reduce short-term memory load | Applied | Six menu items; labels everywhere; shortcuts sheet in admin |
| HCI · Norman | Affordances | Applied | Filled/outlined buttons; ≥ 44 px targets site and admin (e2e + admin e2e) |
| HCI · Norman | Signifiers | Applied | Arrows, external-link notices, underlined résumé links |
| HCI · Norman | Mapping | Applied | Menu order = page order; theme icon shows target theme |
| HCI · Norman | Feedback | Applied | Pressed states, focus rings, status messages |
| HCI · Norman | Constraints | Applied | Inert + scroll-locked page behind menu; typed inputs; locked submit |
| HCI · Norman | Conceptual model | Applied | One-page portfolio + case studies; Draft → Publish in admin |
| HCI · Norman | Discoverability | Applied | No admin door in the public header; drawer row says "Admin · owner only" |
| HCI · Gestalt | Proximity | Applied | Grouped cards; tighter spacing inside groups |
| HCI · Gestalt | Similarity | Applied | Same shape/colour per element kind |
| HCI · Gestalt | Closure | Applied | Ring reads as a full circle |
| HCI · Gestalt | Continuity | Applied | Timeline line and section order |
| HCI · Gestalt | Figure–ground | Applied | Lit hex behind portrait; AA contrast both themes |
| HCI · Gestalt | Common region | Applied | Cards, drawer panel, boxed theme row |
| HCI · Laws | Fitts's law | Applied | 56 px full-width phone buttons; ≥ 44 px everywhere |
| HCI · Laws | Hick's law | Applied | Two main hero actions; six menu items |
| HCI · Laws | Miller's law | Applied | ≤ 7 items per menu/list; grouped skills |
| HCI · Laws | Jakob's law | Applied | Logo home top-left, menu top-right, standard drawer |
| HCI · Laws | Doherty threshold | Applied | INP 120 ms (home) / 72 ms (case study) under 4× CPU; budget ≤ 200 ms in CI (`tests/speed.mjs`) |
| HCI · Laws | Tesler's law | Applied | Validation, publishing, history live in admin, not in front of visitors |
| HCI · WCAG 2.2 | Perceivable | Applied | Alt on every image (e2e); axe AA contrast both themes |
| HCI · WCAG 2.2 | Operable | Applied | Keyboard, skip link, focus, 44 px, Pause (2.2.2), reduced motion |
| HCI · WCAG 2.2 | Understandable | Applied | `lang="en"`, labelled fields, described errors, consistent nav |
| HCI · WCAG 2.2 | Robust | Applied · owner step | Automated: 10 SR structure checks in e2e + axe 0 violations. Owner: run `docs/SCREEN_READER_CHECKLIST.md` with TalkBack/VoiceOver once |
| Quality · ISO 25010 | Functional suitability | Applied | e2e 60/60, admin e2e 42/42 |
| Quality · ISO 25010 | Performance efficiency | Applied | LCP 884 / 1,256 ms, CLS 0, JS 100 KB gzip; budget enforced in CI |
| Quality · ISO 25010 | Compatibility | Applied | e2e runs on Chromium, Firefox and WebKit in CI |
| Quality · ISO 25010 | Interaction capability | Applied | All usability rows below applied |
| Quality · ISO 25010 | Reliability | Applied · owner step | Error boundary, email fallback, durable rate limit and error reporting in code and tested locally. On automatically with the Neon connection. Owner: add an uptime monitor |
| Quality · ISO 25010 | Security | Applied | CSP `script-src 'self'`, HSTS declared + gated, X-Frame DENY, nosniff, Referrer/Permissions, hashed sessions, lockout, server validation, `npm audit` |
| Quality · ISO 25010 | Maintainability | Applied | All five sub-rows below applied |
| Quality · ISO 25010 | Flexibility | Applied | 360 px → desktop; content edited in admin; installable |
| Quality · ISO 25010 | Safety | Applied | No risky visitor actions; motion pausable; contact data only to the inbox |
| Quality · Usability | Appropriateness recognisability | Applied | First screen states role and offers the two main actions |
| Quality · Usability | Learnability | Applied | Standard patterns |
| Quality · Usability | Operability | Applied | Keyboard, touch, mouse; 44 px |
| Quality · Usability | User error protection | Applied | Validation, confirmations, versions |
| Quality · Usability | User engagement | Applied | Calm hex ground, rotating ring, consistent palette |
| Quality · Usability | Inclusivity | Applied | WCAG 2.2 AA, two themes, reduced motion; English-only recorded as a scope decision (`DESIGN_SPEC.md`) |
| Quality · Usability | User assistance | Applied | Admin hints, empty states, Help links, shortcuts sheet |
| Quality · Usability | Self-descriptiveness | Applied | Role pill wraps, never truncates; labelled admin row; "(PDF)", new-tab notices |
| Quality · Nielsen 5 | Learnability | Applied | Familiar layout |
| Quality · Nielsen 5 | Efficiency | Applied | Two taps to contact or résumé; admin shortcuts |
| Quality · Nielsen 5 | Memorability | Applied | Same layout and menu everywhere |
| Quality · Nielsen 5 | Errors | Applied | Few error paths, each with recovery |
| Quality · Nielsen 5 | Satisfaction | Applied · owner step | Instrument ready: `docs/USABILITY_TEST.md` (5 tasks, SUS, target ≥ 80). Owner: run it with 3–5 people |
| Quality · Adaptability | Adaptability | Applied | Phone/tablet/desktop, dark/light/print; no sideways scroll (e2e) |
| Quality · Adaptability | Scalability | Applied | New content via admin; pre-render-after-deploy limit documented and shown in admin |
| Quality · Adaptability | Installability | Applied | `manifest.webmanifest`, 192/512/maskable icons (e2e checks they load) |
| Quality · Adaptability | Replaceability | Applied | All content reads go through `ContentProvider`; pure `shape.js` |
| Quality · Maintainability | Modularity | Applied | One component per section; one admin file per screen |
| Quality · Maintainability | Reusability | Applied | Shared SectionHead, Icons, SearchBox, HelpLink, tokens |
| Quality · Maintainability | Analysability | Applied | Only live code (60 dead files removed); docs match code |
| Quality · Maintainability | Modifiability | Applied | Tokens file + 12 ordered area stylesheets; 4 runtime packages only |
| Quality · Maintainability | Testability | Applied | Unit (21), e2e (60), admin e2e (42), visual (18), speed, quality gate; pure modules for logic |
| Engineering · Design | S — Single responsibility | Applied | Admin 477 → 54-line shell + per-screen files (largest 142) |
| Engineering · Design | O — Open/closed | Applied | New collections edited by generic FieldEditor |
| Engineering · Design | L — Liskov substitution | N/A | No class hierarchies (React function components; one ErrorBoundary class) |
| Engineering · Design | I — Interface segregation | Applied | Small, specific props |
| Engineering · Design | D — Dependency inversion | Applied | Components depend on ContentProvider, not the database or API |
| Engineering · Design | DRY | Applied | One implementation per section; shared validation in `api/_validate.js` |
| Engineering · Design | KISS | Applied | Plain CSS + tokens; no UI framework |
| Engineering · Design | YAGNI | Applied | Stripe, AI chat, dashboard, Supabase auth, Express backend removed |
| Engineering · Design | Separation of concerns | Applied | Content / data / view / styles / API / SQL separate |
| Engineering · Design | High cohesion, low coupling | Applied | Sections depend only on provider + shared UI |
| Engineering · Design | Composition over inheritance | Applied | Composed function components |
| Engineering · Design | Law of Demeter | Applied | No deep reach-through chains |
| Engineering · Design | Single source of truth | Applied | Tokens, constants and content each defined once; spec matches code |
| Engineering · Design | Least astonishment | Applied | No admin door for visitors; no truncated identity |
| Engineering · Code | Clear naming | Applied | `useLocalBackup`, `diagramLayout`, `requireAdmin` |
| Engineering · Code | Small functions | Applied | Diagram layout split into pure functions + NodeShape; admin per screen |
| Engineering · Code | No magic numbers | Applied | Colours and phone sizes are tokens; breakpoints listed once in `00-tokens.css` |
| Engineering · Code | Consistent style and linting | Applied | ESLint 0 errors 0 warnings; CI step |
| Engineering · Code | Boy Scout rule | Applied | Legacy cleared; stale comments fixed |
| Engineering · Code | Fail fast, meaningful errors | Applied | Early validation with codes; expected outcomes not logged as errors |
| Engineering · Security | Least privilege | Applied | Unused Supabase client and key removed; `DATABASE_URL` only server-side; every admin function checks the token and `admins` |
| Engineering · Security | Defence in depth | Applied | CSP + headers + validation + rate limits + lockout |
| Engineering · Security | Secure by default | Applied | Strict CSP; error reports same-origin; durable features off until a secret is set |
| Engineering · Security | Validate all input | Applied | Contact, report and admin API inputs validated (unit and database tests) |
| Engineering · Security | Never expose secrets | Applied | Names only in code and docs; `ADMIN_TEST_PASSWORD` read from env |
| Engineering · Process | Version control, branches, PRs | Applied | PRs #16–#21, one per phase |
| Engineering · Process | Code review | Applied · owner step | Every change via PR with evidence. Owner: add the `main` branch ruleset in `docs/RELEASING.md` so CI must pass |
| Engineering · Process | Testing pyramid | Applied | Unit → scenario → e2e → visual/accessibility/speed |
| Engineering · Process | CI quality gates | Applied | Lint, version, unit, build, contact, audit, WCAG, e2e ×3 engines, visual, speed |
| Engineering · Process | Semantic versioning | Applied | 1.0.0; CHANGELOG in step, checked in CI; tagging steps in `docs/RELEASING.md` |
| Engineering · Process | Documentation | Applied | README, AI_CONTEXT, ADMIN, DESIGN_SPEC, QUALITY, RELEASING, checklists — all current |
| Engineering · Process | No deploy without approval | Applied | Previews only; production on your merge; no auto-rebuild |
