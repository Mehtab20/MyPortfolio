# Mehtab Akbar portfolio

Live at https://mehtabakbar.vercel.app. The address is one setting, `SITE_URL` in `site.config.js`; change it there (and attach the domain in Vercel) to move domains.

Mehtab Akbar's portfolio: React 19 + Vite, content and admin on Convex, hosted on Vercel.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173 (uses src/content/*.json when VITE_CONVEX_URL is unset)
npm run build      # client build + server render + pre-rendered pages in dist/
```

## Checks (all run in CI)

```bash
npm run lint
node scripts/check-content.mjs     # no fabricated claims, evidence grades present
node scripts/check-build.mjs       # every route pre-rendered with SEO tags
node scripts/test-contact.mjs      # contact API scenarios
node scripts/check-quality.mjs     # axe WCAG 2.2 AA, CSP, security headers
```

## Docs

- `../AI_CONTEXT.md` – project overview, stack, folder map, work log
- `../docs/DESIGN_SPEC.md` – tokens, hex grid, profile rings, phone layouts
- `../docs/QUALITY.md` – principles mapped to evidence
- `../docs/ADMIN.md` – using the admin panel
