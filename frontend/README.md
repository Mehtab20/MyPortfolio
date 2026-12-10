# Mehtab Akbar portfolio

Live at https://mehtabakbar.vercel.app. The address is one setting, `SITE_URL` in `site.config.js`; change it there (and attach the domain in Vercel) to move domains.

Mehtab Akbar's portfolio: React 19 + Vite, content in Postgres on Neon behind small Vercel functions, admin sign-in with Neon Auth, hosted on Vercel.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173 (uses src/content/*.json; /api needs `vercel dev`)
npm run build      # client build + server render + pre-rendered pages in dist/
```

## Checks (all run in CI)

```bash
npm run lint
node scripts/check-content.mjs     # no fabricated claims, evidence grades present
node scripts/check-build.mjs       # every route pre-rendered with SEO tags
node scripts/test-contact.mjs      # contact API scenarios
node scripts/check-quality.mjs     # axe WCAG 2.2 AA, CSP, security headers
TEST_DATABASE_URL=postgres://… npm run test:db     # database + API (throwaway local Postgres)
TEST_DATABASE_URL=postgres://… npm run test:admin  # admin end-to-end (after npm run build)
```

## Database

SQL migrations live in `db/migrations/` and run on every Vercel build
(`scripts/migrate.mjs`, with `DATABASE_URL_UNPOOLED`). Regenerate the seed
from `src/content/*.json` with `npm run db:seed-sql`. Environment variable
names (values only in Vercel, set by the Neon integration): `DATABASE_URL`,
`DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, plus
`RESEND_API_KEY` and `TURNSTILE_SECRET_KEY` for the contact form.

## Docs

- `../AI_CONTEXT.md` – project overview, stack, folder map, work log
- `../docs/DESIGN_SPEC.md` – tokens, hex grid, profile rings, phone layouts
- `../docs/QUALITY.md` – principles mapped to evidence
- `../docs/ADMIN.md` – using the admin panel
