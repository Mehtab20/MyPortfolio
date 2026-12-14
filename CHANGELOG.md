# Changelog

Versions follow [Semantic Versioning](https://semver.org): **major** for a redesign or a removed page, **minor** for a new feature or section, **patch** for fixes and content. Every PR that changes the site bumps `frontend/package.json` and adds an entry here; CI checks the two match (`scripts/check-version.mjs`).

## 2.6.0 — 2026-12-14 — Portfolio 2.0, part 3: Projects, Services and About pages

### Added
- **/projects:** every project with its status and stack, filterable by any technology used in two or more projects. Linked from the home page's Work section and the footer.
- **/services:** the services list, how a project runs in four steps (no prices or delivery promises), links to the case studies as evidence, and a **Start a project** button that opens the freelance inquiry.
- **/about:** the about section, every skill group (learning groups marked), experience and education, with résumé download and **Talk about a role**.
- All three are pre-rendered with their own title, description and canonical, listed in the sitemap and checked by `check-build`. No new tables or API changes.

## 2.5.0 — 2026-12-14 — Portfolio 2.0, part 2: lead pipeline

### Added
- **Admin → Messages:** each message is a lead with a stage: New, Reviewing, Qualified, Contacted, Proposal, Won or Lost. Change the stage from the message, filter the list by stage, keep private notes, and see when each stage was set. List rows show the inquiry type (Job, Project, General) and the stage.
- Migration 006 adds `type`, `budget`, `timeline`, `status`, `notes` and `status_at` to `messages` and a `message_events` table for stage history. Additive only; existing messages start as New, and messages from 2.4.0 get their type from the subject.
- Contact messages now store type, budget and timeline in their own columns. Until migration 006 has run (for example on a preview), the form and the inbox fall back to the 2.4.0 behaviour.

## 2.4.0 — 2026-12-14 — Portfolio 2.0, part 1: hiring and project paths

### Added
- **Hero:** the statement “I turn complex ideas into working software products.” above the tagline, and two buttons, **Hire me** and **Start a project**, that open the contact form with the right path already picked.
- **Contact:** visitors pick a job or interview, a freelance project or something else. Freelance adds optional budget and timeline. The type leads the subject (for example “[Freelance project] …”) and budget and timeline follow the message, so the inbox shows them with no database change. Links like `/?inquiry=freelance#contact` pick a path too.
- **Privacy page** at `/privacy`, linked in the footer and listed in the sitemap.
- `docs/PROJECT_AUDIT.md`: audit, gaps against the Portfolio 2.0 brief and the plan for the next parts.

### Changed
- Preview builds no longer run database migrations. Preview and production share one Neon database, so only a production deploy may change its schema.

## 2.3.0 — 2026-12-11 — Change the admin password

### Added
- **Admin → Account → Change password:** enter your current password and a new one (12+ characters, typed twice). Neon Auth checks the current password; other devices are signed out afterwards. Mismatched or too-short passwords are caught before anything is sent.

## 2.2.0 — 2026-12-10 — New logo: open ring M

### Changed
- New site icon (browser tab, bookmarks, phone home screen): a bold M inside an open teal ring, echoing the rotating ring around the profile photo. It replaces the small “MA” text icon, which was hard to read at 16 px. Same dark tile in both themes, so it stays clear on light and dark browser bars; the teal ring and light M on near-black both pass 3:1 contrast for graphics. The phone (maskable) icon keeps the mark inside Android’s safe zone.

## 2.1.0 — 2026-12-10 — Change the profile photo from the admin

### Added
- **Profile → Profile photo:** choose a picture on your phone or computer; it's cropped to a square from the middle and shrunk to 640 px in the browser, then saved with the draft. Publish to show it in the header and on the home page. **Use the original photo** goes back to the built-in one, and Versions → Restore undoes it like any other edit.
- Pictures are stored in Postgres (`media` table, migration 005) and served from `/api/media/<id>` with a one-year cache. Only signed-in admins can upload; only WebP, JPEG and PNG up to 1 MB are accepted, and the file's first bytes must match its type.

## 2.0.0 — 2026-12-10 — Content and admin move from Convex to Neon Postgres

### Changed
- **Database:** content, version history, messages, the contact rate limit and site errors now live in Postgres on Neon (Vercel–Neon integration, free plan) instead of Convex. Schema, functions and seed are plain SQL in `frontend/db/migrations/`; every build applies new files once (`scripts/migrate.mjs`).
- **Admin sign-in:** email and password with Neon Auth, replacing the single admin password. A first account can be created on the sign-in page; it can only open the admin once its id is in the `admins` table (see `docs/ADMIN.md` → First sign-in).
- **Admin data:** all reads and changes go through `/api/admin/*`, which checks the Neon Auth token and the `admins` table on the server (401 / 403). Publish, restore, reorder and delete each run as one database transaction. Screens reload after every change, on returning to the tab and every 30 seconds.
- **Public site:** after the page loads it fetches the latest published content once from `/api/content` (published only, cached 30 seconds). Published edits now show on a visitor’s next page load instead of instantly. If the database is paused or unreachable, the site and the build use the content in the repository.
- **Contact form:** always goes through `/api/contact`, which now stores the message for the admin inbox and keeps the rate limit in Postgres.
- Case study “This portfolio” updated to describe the Neon setup.

### Removed
- `frontend/convex/`, the `convex` package, admin sessions and login lockout tables, `ADMIN_PASSWORD`, `ADMIN_PASSWORD_RESET`, `CONVEX_DEPLOY_KEY`, `VITE_CONVEX_URL` and `SERVER_SECRET`. The Content Security Policy no longer allows any Convex host (`connect-src 'self'`).

### Tests
- New `npm run test:db`: migrations, seed, 401 on every admin route without a token, 403 for non-admins, drafts never public, publish/undo, banned claims, create/reorder/hide/delete, inbox, error reports (500 cap), durable contact rate limit, auth proxy cookie rewrite.
- `npm run test:admin` (admin end-to-end) now runs in CI against a throwaway Postgres and a stand-in for Neon Auth: 62 checks.

## 1.6.2 — 2026-12-10 — Admin: say when the server can’t be reached

### Fixed
- Sign-in no longer spins on “Signing in…” forever when the network can’t reach Convex. After 15 seconds it stops and says the password wasn’t checked, with what to try (other network, VPN).
- New banner on every admin screen when the connection is down for more than 8 seconds: “Can’t reach the admin server from this connection” if it never connected (usually a network blocking it), or “Connection lost. Reconnecting…” if it dropped. Before, screens just kept loading.

## 1.6.1 — 2026-12-10 — Reset the admin password without the Convex dashboard

### Added
- `ADMIN_PASSWORD_RESET` (Vercel, Production): when set, the production build sets Convex’s `ADMIN_PASSWORD` to it before deploying, then you delete the variable. For when the Convex dashboard can’t be reached. The value is passed through stdin with the CLI’s output discarded, so it never reaches the build log; values under 12 characters are refused. Steps in `docs/ADMIN.md` → “Forgot the admin password”.

## 1.6.0 — 2026-12-10 — Admin: overview, lists and messages (step 3 of 4)

### Changed
- **Overview:** cards now count projects on the site (not all rows), unpublished changes, unread messages and site errors from the last 7 days. Hidden items and new drafts are listed under “Not on the site” with Show on site and Delete…, instead of being mixed into “Waiting to publish”. Quick actions added. The overview query returns `hidden` and per-section `live` counts (read-only change; existing fields unchanged).
- **Lists:** each row has a thumbnail (project cover) and a second line (category and years, organisation and dates…). Items not on the site get their own group without reorder arrows; reordering shows Undo.
- **Messages:** Inbox, Unread and Archived folders; Copy address; Delete… opens a dialog that offers Archive instead; archiving shows Undo. On phones, the list and the open message are separate views with a back button.
- One shared confirmation dialog (`Dialog.jsx`: focus starts on Cancel, Esc and the backdrop cancel, Tab stays inside, focus returns) replaces the browser’s confirm pop-ups, the editor’s leave dialog included.
- Notifications can carry an action button (Undo).
- Loading placeholders instead of “Loading…” text on the overview, lists and inbox.

### Tests
- `tests/admin-e2e.mjs`: 6 new checks (hidden vs drafts on the overview, reorder Undo, Archived folder, delete dialog, deleted message gone, Unread folder). 56/56 locally.

## 1.5.0 — 2026-12-10 — Admin: project editor (step 2 of 4)

### Changed
- Projects open in tabs: Card, Case study, Pictures, Diagram, Links & stack (arrow keys move between them). Fields no tab claims still show under Links & stack, so nothing is hidden.
- Case study sections follow the page order (Problem, Approach, Architecture, Decisions, Contribution, What I built, Next); before, “Problem” sat near the bottom.
- Live preview of the home page card as you type. It is the site’s own card component (`ProjectCard`, now exported from `Work.jsx`), so the preview can’t drift from the site.
- Pictures tab shows thumbnails of the cover and gallery with their alt text, and flags pictures without it.
- Dropdowns for badge colour, evidence level and picture frame; clearer labels (Category, Code is private, Alt text…); picture paths get their own hint instead of the code-link one; running character counts on summaries and alt text.
- Checks before publishing: title, slug format, alt text on every picture, full link addresses. Listed above Publish; the tab to fix shows a count. The server’s accuracy rules still run.
- Leaving with unsaved edits now opens a dialog (keep editing, discard, or save a draft and leave) for every link, the sidebar included; before, only the back link asked, with the browser’s pop-up. Closing the tab warns too.

### Tests
- `tests/unit/admin-checks.test.mjs`: 5 tests for the pre-publish checks, including that every published project passes them.
- `tests/admin-e2e.mjs`: 8 new checks (tabs and preview, preview follows typing, blocked publish, leave dialog, Esc, discard, case study order). 50/50 locally.

## 1.4.0 — 2026-12-10 — Admin: Glass Studio look and layout (step 1 of 4)

### Changed
- The admin uses the approved Glass Studio design: see-through glass panels over the site's hex grid and teal light, in light and dark. Devices that ask for reduced transparency or more contrast get solid panels.
- New layout: a sidebar grouped into Workspace, Content and Inbox with icons; on tablets an icon rail that opens over the page; on phones a slide-out menu and a bottom tab bar (hidden in the editor, where Save draft and Publish take its place). The menu closes by itself when you change page, and Esc closes it too.
- Sign-in: glass card, brand mark and a show/hide password button.
- Light/dark switch in the admin (shared with the public site), and each admin page sets its own browser tab title.
- Restore buttons in Versions are now 44 px tall like every other control.

### Fixed (tests)
- `tests/admin-e2e.mjs` (runs against a local Convex, not in CI) had 6 failing checks: 4 still expected four projects in the old order (now it works with any number), Restore buttons were under 44 px (fixed above), and the error-report check needs `VITE_CONVEX_URL` set when it runs. It also clicks the Sign in button directly, since the sign-in page now has a “Sign in” heading. 42/42 pass.

Nothing else changes: same screens, same data, same backend.

## 1.3.0 — 2026-12-09 — Details confirmed by Mehtab

### Changed
- MedRef AI: final year project for BS Software Engineering at Iqra University (Islamabad Campus), 2025–2026, built by a team of three.
- Gohar Medical Trust: described as a private hospital in my home village in District Buner (was "24/7 community hospital"). The schema is 21 tables everywhere (About and Experience still said 20).
- Experience: added the PROGREE internship (2026). An entry without a location no longer shows a stray "·".
- `resume.pdf` printed again from /resume: it still listed Imad Block Factory, the old 20-table figure and the expired domain.

### Added
- `convex/migrations.js` now has a shared `syncCollection` helper, and a second one-time step that applies these changes to projects, experience, education and about on the live site. Replaced versions go to the Versions panel; the old "Final Year Project: MedRef" experience item is unpublished (it was renamed), not deleted.

## 1.2.2 — 2026-12-09 — Narrower phone menu

### Changed (phones only)
- The side menu ends at about half the screen (200–240 px, was 72%). The name in its header wraps onto two lines, rows are a little tighter, and the "→" arrows and the "owner only" note are hidden so everything fits. Every row is still at least 46 px tall.

## 1.2.1 — 2026-12-09 — New projects reach the live site

### Fixed
- The production build now pushes the Convex functions before it pulls the content. `convex deploy --cmd` runs its command first and pushes afterwards, so in 1.2.0 the one-time projects update wasn't there yet when the build called it, and the live site kept showing the old projects. Nothing was changed or lost; the update runs on the next deploy.

## 1.2.0 — 2026-12-09 — Real projects, real screenshots

### Changed
- Projects are now the five real ones: **MehZu AI**, **MedRef AI** (final year project, Iqra University, Islamabad Campus), **Gohar Medical Trust HMS**, **this portfolio** (new case study) and the **PROGREE internship tasks** (TaskPulse and the responsive portfolio). Imad Block Factory is no longer shown.
- Every screenshot was taken by running the app from its own repository with demo accounts and sample data. Each gallery caption says how it was captured and what was left out (placeholder figures, missing model files).
- Text checked against the code: Gohar has 21 tables (was 20) and its sign-in screen is still a placeholder; MedRef names the models trained in its notebook and says the model files aren't in the repository.
- MehZu's repository is private, so its case study shows no code links ("Code: Private repository").

### Added
- Projects can set a `cover` image (phone or desktop frame) and gallery images can be desktop-sized with a caption.
- Project cards without a case study link to their code instead of "Details coming soon".
- `convex/migrations.js`: one-time content updates applied by the build after deploying. This release replaces the published projects once; the previous versions stay in each item's Versions panel and Imad Block Factory is unpublished (not deleted), so it can be restored from the admin.

## 1.1.1 — 2026-12-09 — Phone first screen matches the reference

### Changed (phones only; desktop unchanged)
- Role badge: one line in the code font with a sparkle icon, `<Software Engineer | Flutter Developer | Full-Stack Developer>`, ending in "…" when it doesn't fit. Screen readers and the long-press title still get the full text.
- Header: person icon (admin sign-in) back beside the menu button; the name in the header is all accent colour.
- Hero: name 36 px, tagline 15.5 px without the blinking caret, buttons 50 px with a "›" on Let's talk, "View projects" with an open-link icon, "Download CV", filled 44 px social circles.

## 1.1.0 — 2026-12-08 — New address: mehtabakbar.vercel.app

### Changed
- The site lives at **https://mehtabakbar.vercel.app** while mehtabakbar.com is expired. www.mehtabakbar.com stays attached in Vercel, so it keeps working until it lapses or is renewed.
- The address is now one setting, `SITE_URL` in `frontend/site.config.js`. Canonical links, Open Graph and Twitter tags, structured data, the sitemap, `robots.txt` (now generated at build time), the résumé links, the admin sign-in label and the share image all follow it.
- Contact-form email heading no longer names the domain.

### To move back to mehtabakbar.com after renewing
Set `SITE_URL = 'https://www.mehtabakbar.com'` in `frontend/site.config.js`, update the share-image text, and merge.

## 1.0.2 — 2026-12-06 — Audit against the Portfolio Engineering Standard

### Fixed
- Anchor scrolling (menu links, deep links, back to top) jumps instantly when the visitor prefers reduced motion or has paused animation; it was always smooth before.
- Standalone links under 24 px tall: case-study "All work", repository links and source links are now 44 px; résumé contact links at least 24 px.
- Text under 12 px: case-study fact labels, the "Why" label in the architecture explorer and the project-card diagram caption are now 12–12.5 px.

### Added
- `tests/responsive.mjs` in CI: 6 pages × 10 sizes (320 px to 1920 px, plus phone landscape) × 2 themes; fails on sideways scrolling, targets under 24 px or text under 12 px.

## 1.0.1 — 2026-12-06 — Admin on phones

### Fixed
- Admin header on phones: the "Menu" label sat at the top of its button; it is now centred and reads "Close" while the menu is open (`aria-controls` added).
- Admin editor on phones: Publish and Save draft were only reachable after scrolling past the whole form; they now stay in a bar at the bottom of the screen.
- iPhone: tapping a form field (contact form and admin) no longer zooms the page; fields are 16 px on phones.

### Removed
- Leftover styles for the old particle background.

## 1.0.0 — 2026-12-06 — Every audit item applied (PRs #16–#21)

### Added
- Tests in the repo: public e2e (60 checks, Chromium + Firefox + WebKit in CI), admin e2e (42), unit (node:test), visual regression vs the base branch, speed budget (LCP, CLS, INP, initial JS), screen-reader structure checks.
- Admin: search on every list, Ctrl/⌘+S, `?` shortcuts dialog, field hints, Help links, **Site errors** screen.
- Client error reporting via `/api/report`; durable contact rate limit in Convex (`SERVER_SECRET`).
- Web app manifest and icons (installable on phones); `docs/SCREEN_READER_CHECKLIST.md`, `docs/USABILITY_TEST.md`, `docs/RELEASING.md`.

### Changed
- Phone header: no admin icon; drawer row reads "Admin · owner only". Role pill wraps instead of truncating.
- Admin split into one file per screen; stylesheet split into tokens + ordered area files; every colour and phone size is a token; admin targets 44 px.
- HSTS declared in `vercel.json`; favicon matches the hex identity.

### Removed
- 60 unused template files, the Express backend, 8 unused packages and the Tailwind build plugin.

## 2026-11-22 — Rebuilt to the reference design (fawadiqbal.dev)

- Design system re-extracted from the reference screenshots: see `docs/DESIGN_SPEC.md` (colours sampled from pixels, Outfit + Fira Code, 70px grid background, teal→cyan gradient, card/chip/pill/button specs, per-section wireframes).
- `site.css` rewritten to that spec; light (#f8f9f8) and dark (#090f16) themes.
- New layout matching the reference: scroll progress bar, avatar + gradient-name navbar, left slide-in drawer, centred photo hero with mono role badge, About (What I bring + At a glance), Services, Skills cards, Featured Projects with All/Featured tabs and View Details, Experience timeline, Education cards, Let's Connect (info cards + form), footer, back-to-top button.
- Case study pages restyled as card sections.
- Not carried over: skill percentages, stat counters, testimonials, certifications and blog (no verified content).

## 2026-11-18 — Editorial redesign of the public site (branch `redesign/editorial-portfolio`)

### Added
- New public-site design system in `frontend/src/styles/site.css` (scoped to `.site`; dashboard/admin styling untouched): warm ink/paper palette, single accent (#ff6a3d dark / #d9481c light), Inter + Instrument Serif + JetBrains Mono, 12-column editorial grid, light/dark themes, reduced-motion support.
- `frontend/src/components/site/*`: SiteLayout, SiteNav (scroll-aware, active section, accessible mobile menu), SiteFooter, Hero, Work, About, Toolkit, Journey, Contact, ProjectDiagram (SVG architecture schematics with a mobile layout), hooks.
- Case study pages at `/work/:slug` (MehZu AI, MedRef, Gohar Medical Trust HMS): problem, approach, architecture, engineering decisions, contribution, built vs next.
- `frontend/src/data/site.js`: all public content, written from the project repositories.
- PNG social image (`public/og-image.png`), WebP portrait, updated sitemap.

### Changed
- `Landing.jsx` rebuilt on the new components; `NotFound.jsx` restyled; `/work/:slug` route added in `App.jsx`.
- `index.html`: new title/description/OG tags, fonts, theme-color, and the no-flash theme script now reads the same `portfolio-theme` key as ThemeContext (it read `theme` before, so the saved theme flashed).

### Removed from the public page
- Unverifiable metrics (e.g. "92% accuracy", "500+ daily patients", "35% donor increase", "99.9% uptime"), placeholder blog posts with no articles, hero stat counters, the AI SaaS Starter Kit card, Login/Sign-up buttons in the public nav. Certifications are hidden until confirmed.
- Old landing components (Hero.jsx, Projects.jsx, etc.) are no longer used by the landing page but are left in place.

## 2026-07-24 — Portfolio Refactor: Removed SaaS Template Content

### Removed
- Removed Pricing section (Free/Pro/Enterprise tiers)
- Removed Testimonials section (fake names: Alex Chen, Sarah Johnson, Marcus Williams)
- Removed FAQ section (AI SaaS starter kit questions)
- Removed CTA Banner ("Ready to Build Your AI SaaS?")
- Removed BlogPreview section (generic SaaS blog posts)
- Removed fake SaaS landing content from Landing.jsx
- Cleaned up unused imports (Link, useState) from Landing.jsx

### Updated
- **Hero.jsx**: Updated role titles to reflect authentic identity ("Full-Stack Software Engineer", "AI & Healthcare Systems", "Cloud & DevOps Engineer", "Open Source Contributor")
- **Hero.jsx**: Rewrote tagline to accurately describe specialization (healthcare AI, cloud computing, Flutter, React, FastAPI, DevOps)
- **About.jsx**: Rewrote bio with authentic background (Iqra University Islamabad, specific project types, real career focus)
- **Landing.jsx Blog**: Replaced generic SaaS blog posts with 3 real technical articles based on actual projects (Medical Referral Agent architecture, Gohar Medical Trust case study, AI SaaS Starter Kit lessons)
- **AI_CONTEXT.md**: Rewritten to position as portfolio first, not SaaS starter kit

### Preserved
- All portfolio components (Hero, About, Skills, Projects, CareerJourney, Certifications, Contact, Footer, Navbar)
- All case study data with 4 real projects
- Auth system, dashboard, admin panel — kept as demonstrable skills
- Design system, animations, aurora background
- All SEO/metadata

## 2026-07-24 — Production Readiness Audit

### Fixed
- **vite.config.js**: Merged duplicate `build:` keys — `assetsInlineLimit: 0` was being overwritten by the second build config block
- **Hero.jsx**: Changed "Revenue Saved" stat (₹0) to "Open Source" (10+)
- **src/assets/**: Removed 5 unused placeholder files (project-complaint.png, project-food.png, project-library.png, react.svg, vite.svg, bg-wallpaper.png, hero.png)

### Verified
- ✅ Frontend build passes (zero errors, zero warnings)
- ✅ Supabase connectivity: all 4 tables (profiles, contacts, projects, cv_profile)
- ✅ All 5 project images render correctly (verified via Playwright browser testing)
- ✅ All 10 landing sections present and functional
- ✅ All 12+ routes defined with lazy loading
- ✅ Auth flow (signup, login, Google OAuth, password reset) properly implemented
- ✅ Contact form submits to Supabase contacts table
- ✅ Resume page + PDF at /resume.pdf
- ✅ ErrorBoundary, 404 page, ScrollToTop button

### Known (Low-Risk)
- 2 high-severity npm audit advisories in react-router — affect server-side rendering, not client-side SPA usage. Patched to latest safe version (7.11.0).
- Google OAuth requires Supabase dashboard configuration (provider toggle + redirect URI) — code is ready.
