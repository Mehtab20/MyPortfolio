# AI Project Context — Mehtab Akbar Portfolio

> **Working Rule:** Before making any changes, read this file. After completing any meaningful task, update this file. Never remove historical work logs. Treat this as the single source of truth.

---

## 1. Project Overview

| Field | Value |
| :--- | :--- |
| **Project** | Mehtab Akbar portfolio. Live at https://mehtabakbar.vercel.app (set by `SITE_URL` in `frontend/site.config.js`); www.mehtabakbar.com still attached in Vercel until the domain is renewed or lapses |
| **Purpose** | Show real work (MehZu AI, MedRef, Gohar Medical Trust HMS, Imad Block Factory "Coming soon") with honest, evidence-graded case studies, and let visitors get in touch. |
| **Audience** | Recruiters, engineering managers, founders, collaborators |
| **Owner rules** | No fabricated employment, clients, users, metrics, certifications or deployment status. Authentic screenshots only. Secrets never in chat or the frontend. No production change without the owner; PRs are merged by the owner. |

## 2. Technology Stack

| Concern | Technology |
| :--- | :--- |
| UI | React 19, React Router DOM 7, plain CSS with design tokens (`src/styles/site.css`, scoped under `.site`) |
| Build | Vite 8, server-side pre-render (`scripts/prerender.mjs`) |
| Content + admin | Postgres on Neon (free plan, connected through the Vercel–Neon integration). Browser never touches the database: `api/content.js` (public, published only), `api/admin.js` (admin API, Neon Auth JWT + `admins` table → 401/403), `api/auth.js` (same-origin Neon Auth proxy). SQL in `frontend/db/migrations/`, applied on every build. Admin at `/admin` with drafts, publish, version history and undo |
| Contact | Vercel function `api/contact.js` (validation, durable rate limit in Postgres, Turnstile, Resend email, message stored in the `messages` table for the admin inbox) |
| Hosting | Vercel (project `my-portfolio`), security headers and CSP in `frontend/vercel.json` |
| Quality | ESLint, `check-content`, `check-build`, `test-contact`, `check-quality` (axe WCAG 2.2 AA, CSP, headers), end-to-end suite |

Environment variable **names** (values live only in Vercel): `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL` (all set by the Neon integration; it also adds `VITE_NEON_AUTH_URL`, `PG*`, `POSTGRES_*` and others the code doesn't use), plus `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY` (optional `CONTACT_TO`, `CONTACT_FROM`). Retired with Convex: `VITE_CONVEX_URL`, `CONVEX_DEPLOY_KEY`, `ADMIN_PASSWORD`, `ADMIN_PASSWORD_RESET`, `SERVER_SECRET`.

## 3. Folder Structure

```
frontend/
  api/                    contact, report, content (public), admin, auth (Neon Auth proxy); _db, _auth, _http helpers
  db/migrations/          SQL: schema, functions (publish/undo/reorder), seed
  public/                 theme-init.js, resume.pdf, images, robots.txt
  scripts/                build, prerender and quality checks
  src/
    App.jsx, main.jsx, entry-server.jsx
    admin/                AdminApp, FieldEditor, fields
    components/site/      one component per section + nav, hooks, motion
    content/*.json        fallback content (refreshed from the database at build)
    context/              ThemeContext + theme hook
    data/site.js          ContentProvider: the only place content is read
    pages/                Landing, CaseStudy, Resume, NotFound
    styles/site.css       tokens + all site styles
docs/                     ADMIN, DESIGN_SPEC, QUALITY, LEGACY
```

## 4. Routes

`/` landing · `/work/:slug` case study · `/resume` · `/admin/*` (admin, Neon) · `*` 404.

## 5. Design System

See `docs/DESIGN_SPEC.md` (hex grid, gradient profile rings, tokens, phone layouts) and `docs/QUALITY.md` (principles → evidence).

## 6. Removed

The SaaS template (Supabase auth, dashboard, AI chat, Stripe, old CMS, Express backend) was removed in December 2026; see `docs/LEGACY.md`.

---

## 7. Work Log

### 2026-12-10 — v2.0.0: Convex → Neon Postgres (branch `migrate/convex-to-neon`)
- Content, history, messages, rate limits and client errors moved from Convex to Postgres on Neon (free plan, region AWS US East 1, connected to the Vercel project with the Vercel–Neon integration). Plain SQL migrations in `frontend/db/migrations/`, applied by `scripts/migrate.mjs` on every build; seed generated from `src/content/*.json`.
- Publish, undo (restore), reorder, create and delete are Postgres functions, so each is one transaction.
- Admin sign-in is Neon Auth (email + password) through a same-origin proxy (`/api/auth/*`, first-party cookie). `/api/admin/*` verifies the JWT (EdDSA, JWKS, issuer/audience = auth origin) and the `admins` table: 401 / 403 otherwise. Sessions, login attempts and the old password were removed.
- Public site: built-in content first, then one fetch of `/api/content` (published only, cached 30 s at the edge). No realtime any more: visitors see published edits on their next page load. Build and site fall back to the repository content when the database is unreachable.
- Deleted `frontend/convex/` and the `convex` package. CSP `connect-src` is now `'self'` only.
- Tests: `tests/db/api.test.mjs` (12 groups) and the admin e2e now run in CI against a throwaway Postgres with a stand-in Neon Auth (`tests/lib/fake-auth.mjs`).
- Owner steps after merge: trusted domains in Neon Auth, create the admin account, add it to `admins`, switch sign-ups off, delete the retired Convex variables in Vercel. See `docs/ADMIN.md`.
- An abandoned first attempt on Supabase (project `my-portfolio`, Mumbai, empty tables) is not used by the code.

### 2026-12-06 — Clean-up (branch `chore/cleanup`)
- Removed 60 unused template files from `src/`, the Express `backend/`, 8 unused packages and the Tailwind build plugin. Proven unused by an import graph from all 15 entry points and a clean build without them.
- ESLint now passes with 0 errors and 0 warnings and runs in CI.
- DESIGN_SPEC describes the hex grid and rings; this file rewritten to match the code.

### 2026-11-18 — Editorial redesign (branch `redesign/editorial-portfolio`)
- Public site rebuilt with a scoped design system (`src/styles/site.css`) and components in `src/components/site/`. Content lives in `src/data/site.js`.
- Featured work is now MehZu AI, MedRef, Gohar Medical Trust HMS and Imad Block Factory, with case studies at `/work/:slug`.
- **Accuracy rule:** public content must match what the repositories show. The earlier Gohar/MedRef figures (500+ daily patients, 92% accuracy, production status, Node/Redis/Twilio stack) were not supported by the repos and were removed. The Gohar repo is React + TypeScript + Convex, in development (phase 3.1, lab system). MedRef is FastAPI + Flutter with optional trained models.
- The landing page no longer reads hero/about/certifications from the CMS (contact details still do). `resume.pdf` and `/resume` still contain the old figures and need updating.

| Date | Summary |
| :--- | :--- |
| 2026-07-14 | Created AI_CONTEXT.md, initialized Supabase |
| 2026-07-18 | SaaS conversion: React Router, auth, dashboard, admin, AI chat, analytics |
| 2026-07-18 | Premium UX: aurora background, animation hooks, redesigned hero |
| 2026-07-18 | AI provider system + SEO + admin CMS |
| 2026-07-18 | Security, validation, code-splitting, performance optimization |
| 2026-07-18 | Portfolio refinement (fawadiqbal.dev style) |
| 2026-07-18 | CTO audit — 18 issues fixed |
| 2026-07-22 | Projects redesign with 4 real projects + case studies |
| 2026-07-22 | UX polish: micro-interactions, scroll effects, loading states |
| **2026-07-24** | **Portfolio refactor: removed SaaS template content (pricing, testimonials, FAQ, fake blog). Updated Hero/About. Replaced generic blog with real technical articles.** |
| **2026-07-24** | **Production readiness audit: Fixed duplicate `build:` key in vite.config.js, removed old placeholder assets, fixed ₹0 stat → Open Source, cleaned src/assets/, verified all images/routes/auth/DB. Updated DOCS.md, CHANGELOG.md. 2 low-risk npm audit vulns noted.** |
| **2026-07-28** | **Built complete Portfolio CMS: 11 database tables with RLS, 10 admin management pages (Hero, About, Skills, Projects, Blog, Contact, Resume, SEO, Settings, Experience, Certifications) with full CRUD, image upload via Supabase Storage, draft/publish workflow. Route at /admin/cms. Build passes 1.08s zero errors.** |
| **2026-07-26** | **Lint cleanup: Fixed 10 lint errors across 8 portfolio component files. Hero.jsx: wrapped setState in setTimeout (fixed react-hooks/set-state-in-effect), wrapped roleList in useMemo (fixed exhaust-deps). Removed unused imports (motion from Contact.jsx) and unused loading variables (Hero, About, Projects, Skills). Fixed unused var warnings in AuroraBackground, LoadingScreen, CurrentlyBuilding, GitHubHighlights. Build passes 3.11s zero errors.** |
| **2026-07-27** | **Branding refresh + Premium background redesign. Updated index.html: refreshed title/OG/Twitter/Schema markup, added theme-color, apple-touch-icon, OpenGraph image dimensions, sameAs social links. New favicon (dark teal M monogram). Updated sitemap.xml (added /resume), robots.txt. Created BackgroundEffects.jsx: deep charcoal gradient (#05070A→#0B0F14→#111827), 60px technical grid (4% slate), golden radial hero glow, 45s ambient gradient animation, SVG noise texture (3.5% opacity), 25 floating canvas particles, cursor light reflection (desktop only). All GPU-accelerated, respects prefers-reduced-motion. Replaced AuroraBackground with BackgroundEffects in Landing.jsx. Streamlined Landing to 8 core sections. Added CSS utilities: .ambient-gradient, .noise-overlay, .cursor-reflection, .grid-pattern, .hero-glow, .bg-charcoal-deep. Build passes 1.04s zero errors.** |
