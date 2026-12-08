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
| Content + admin | Convex (realtime content, drafts, publish, version history, admin sessions) at `/admin` |
| Contact | Vercel function `api/contact.js` (validation, rate limit, Turnstile, Resend email; optional Supabase REST storage when `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are set) |
| Hosting | Vercel (project `my-portfolio`), security headers and CSP in `frontend/vercel.json` |
| Quality | ESLint, `check-content`, `check-build`, `test-contact`, `check-quality` (axe WCAG 2.2 AA, CSP, headers), end-to-end suite |

Environment variable **names** (values live only in Vercel / Convex): `VITE_CONVEX_URL`, `CONVEX_DEPLOY_KEY`, `ADMIN_PASSWORD`, `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SERVER_SECRET` (same value in Vercel and Convex: durable contact rate limit and error reports).

## 3. Folder Structure

```
frontend/
  api/contact.js          contact form endpoint
  convex/                 schema, content, auth, messages
  public/                 theme-init.js, resume.pdf, images, robots.txt
  scripts/                build, prerender and quality checks
  src/
    App.jsx, main.jsx, entry-server.jsx
    admin/                AdminApp, FieldEditor, fields
    components/site/      one component per section + nav, hooks, motion
    content/*.json        fallback content (mirrors Convex)
    context/              ThemeContext + theme hook
    data/site.js          ContentProvider: the only place content is read
    pages/                Landing, CaseStudy, Resume, NotFound
    styles/site.css       tokens + all site styles
docs/                     ADMIN, DESIGN_SPEC, QUALITY, LEGACY
```

## 4. Routes

`/` landing · `/work/:slug` case study · `/resume` · `/admin/*` (Convex admin) · `*` 404.

## 5. Design System

See `docs/DESIGN_SPEC.md` (hex grid, gradient profile rings, tokens, phone layouts) and `docs/QUALITY.md` (principles → evidence).

## 6. Removed

The SaaS template (Supabase auth, dashboard, AI chat, Stripe, old CMS, Express backend) was removed in December 2026; see `docs/LEGACY.md`.

---

## 7. Work Log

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
