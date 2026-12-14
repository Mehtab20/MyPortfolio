# Portfolio 2.0 — Audit, gaps and plan

Checked 14 Dec 2026 against `main` at f30eb8b (v2.3.0), the Vercel project `my-portfolio` and the Neon project "Myportfolio". This one file covers the audit, gap analysis, plan and status that the brief split across seven docs; existing docs (`AI_CONTEXT.md`, `docs/ADMIN.md`, `docs/DESIGN_SPEC.md`, `docs/QUALITY.md`) stay the detailed references.

## 1. What exists and works

| Area | State | Evidence |
| :-- | :-- | :-- |
| Stack | React 19 + Vite 8, plain CSS tokens, SSR pre-render, Vercel functions, Neon Postgres | `frontend/package.json`, `scripts/prerender.mjs` |
| Public routes | `/`, `/work/:slug` (MehZu AI, MedRef, Gohar HMS, Portfolio), `/resume`, 404 | `src/App.jsx` |
| Home sections | Hero, About (skills), Work, Path (experience + education), Services, Contact | `src/pages/Landing.jsx` |
| Case studies | Evidence-graded (built / partial / planned), diagrams, galleries | `src/pages/CaseStudy.jsx`, `content/projects.json` |
| Admin | Neon Auth sign-in, JWT + `admins` table (401/403 on server), drafts, publish, versions + undo, reorder, photo upload, inbox, banned-claim check, change password | `api/admin.js`, `src/admin/*` |
| Contact | Server validation, honeypot + time trap, Postgres rate limit on hashed IP, optional Turnstile, optional Resend, stored for the inbox | `api/contact.js`, `api/_validate.js` |
| SEO | Per-route title, description, canonical, JSON-LD, sitemap.xml, robots.txt, llms.txt | `src/seo.js` |
| Security | CSP and headers, no secrets in client bundle (build check) | `frontend/vercel.json`, `scripts/check-build.mjs` |
| Quality | ESLint, unit, DB/API tests on throwaway Postgres, e2e, admin e2e, axe WCAG 2.2 AA, responsive, speed — all in CI | `.github/workflows/ci.yml` |

Database: tables `content` (jsonb per item: profile, about, projects, experience, education, services, skills), `history`, `messages`, `rate_hits`, `client_errors`, `admins`, `media`, `schema_migrations`; migrations 001–005.

## 2. Problems found

1. **Preview builds changed the production schema.** Preview and production share `DATABASE_URL_UNPOOLED` (one Neon branch, `main`), and every build ran migrations. Fixed in 2.4.0: previews skip migrations.
2. **Contact email is off.** `RESEND_API_KEY` isn't set, so messages only reach the admin inbox. Owner step: add the key in Vercel.
3. **www.mehtabakbar.com** is still attached in Vercel though the domain has lapsed (per the owner). Harmless; remove when convenient.
4. **Retired Convex deployment** may still exist in the Convex dashboard (owner step).

## 3. Gaps against the Portfolio 2.0 brief

| Brief item | Status |
| :-- | :-- |
| Hero statement + employment and freelance CTAs | Done in 2.4.0 |
| Separate inquiry paths, budget, timeline | Done in 2.4.0 (stored in subject/message, no schema change) |
| Privacy page, sitemap entry | Done in 2.4.0 |
| Dedicated `/about`, `/skills`, `/projects` (with filters), `/services`, `/experience`, `/contact` pages | Missing — home sections only |
| Services: deliverables, workflow, suitable client, evidence | Partial — 4 services with short text |
| Lead pipeline NEW → REVIEWING → QUALIFIED → CONTACTED → PROPOSAL → WON / LOST, notes | Done in 2.5.0 (migration 006; runs on the production deploy) |
| Availability for work, set in admin | Missing |
| Résumé versions in admin | Missing — `public/resume.pdf` is fixed |
| Testimonials | Not built; only worth adding once real, authorized ones exist |
| Media library, SEO fields, site settings, audit log, roles | Missing (single admin; history table is a partial audit trail) |
| Lighthouse measured on production | Not measured yet (`tests/speed.mjs` covers local builds) |

## 4. Plan (small slices, each on its own branch and preview)

1. **2.4.0 (this branch):** hero statement and CTAs, inquiry paths, privacy page, preview-safe builds.
2. **2.5.0 Lead pipeline:** migration 006 adds `type`, `budget`, `timeline`, `status`, `notes` to `messages`; inbox gets a status filter and notes. Migration applies only on the production deploy.
3. **2.6.0 Pages (done):** `/projects` with technology filter, `/services` with deliverables and evidence, `/about` (skills grouped by area, education, experience). Same content collections, no new tables.
4. **2.7.0 Admin settings:** availability for work, résumé versions (uses existing `media` table pattern).
5. **Then:** production Lighthouse run, docs refresh.

## 5. Rules kept

No invented employment, clients, testimonials or metrics; existing data and admin keep working; no new dependencies; schema changes only through numbered migrations; production deploy only after the owner says yes.
