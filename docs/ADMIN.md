# Admin dashboard (`/admin`)

Manage everything on the site in realtime. Content lives in Convex; the site
renders the content baked into the build first (so pre-rendered pages and SEO
stay intact), then subscribes to Convex and swaps in published changes live.

## Setup (once)

1. Vercel → my-portfolio → Settings → Environment Variables:
   `CONVEX_DEPLOY_KEY` = a **Production** deploy key (starts with `prod:`), Production only.
2. Convex dashboard → mehtabakbar-portfolio → **Production** → Settings →
   Environment Variables: `ADMIN_PASSWORD` = a password of 12+ characters.
3. Deploy (merge to main). The first production build seeds Convex from
   `frontend/src/content/*.json`.

## How it works

| Action | Effect |
|---|---|
| Edit + **Save draft** | Saved, not visible on the site |
| **Publish** | Live for every visitor within about a second. Blocked if the text contains an unverified claim (same rules as `scripts/check-content.mjs`) |
| **Versions → Restore** | Puts an earlier published version back as a draft |
| **Hide from site** / **Delete** | Removes an item (both keep a version for undo) |
| ↑ ↓ in a list | Reorders on the site immediately |
| **Messages** | Contact-form inbox: read, archive, reply by email |

Search engines see published changes after the next production build.

## Security

- One admin, password stored only in Convex's environment; 8 failed attempts lock sign-in for 15 minutes.
- Sessions are random 256-bit tokens, stored hashed, valid 14 days.
- Every admin function checks the session on the server. The public can only read published content, submit the contact form and run the one-time seed.

## Files

- `frontend/convex/` functions: `content.js`, `messages.js`, `auth.js`, `schema.js`, `lib.js`
- `frontend/src/admin/` UI: `AdminApp.jsx`, `FieldEditor.jsx` (one form for any content shape), `admin.css`
- `frontend/src/data/site.js` + `live.js` content provider and realtime subscription
- `frontend/scripts/vercel-build.mjs`, `pull-content.mjs` build steps
