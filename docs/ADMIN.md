# Admin dashboard (`/admin`)

Manage everything on the site. Content lives in Postgres on Neon. The browser
never connects to the database: the admin goes through `/api/admin/*` and
signs in with Neon Auth through `/api/auth/*`, both Vercel functions on this
site. Visitors get the content baked into the build first (so pre-rendered
pages and SEO stay intact), then the latest published content from
`/api/content` once the page has loaded.

## Setup (once)

1. **Connect Neon** (done December 2026): Vercel → my-portfolio → Storage →
   Neon database, connected to Production and Preview. That sets
   `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`,
   `NEON_AUTH_JWKS_URL` and `VITE_NEON_AUTH_URL`. Nobody pastes secrets.
2. **Tables and content:** every build runs `scripts/migrate.mjs`, which
   applies new files in `frontend/db/migrations/` once each and seeds the
   content from `frontend/src/content/*.json` into an empty database. To run
   it by hand: `DATABASE_URL_UNPOOLED=… npm run db:migrate`.
3. **Trusted domains:** Neon Auth only accepts sign-ins from sites on its list.
   Add `https://mehtabakbar.vercel.app` (and the preview address you test on)
   in the Neon Console under Auth settings, or with
   `neon neon-auth domain add https://mehtabakbar.vercel.app`.
4. **First sign-in:** see below.
5. **Switch sign-ups off** once your account works:
   `neon neon-auth config email-password update --disable-sign-up`
   (or the same setting in the Neon Console, or the Neon API field
   `disable_sign_up`). New accounts can't get into the admin anyway (only
   ids in `admins` can), but this stops strangers creating accounts at all.

## First sign-in

1. Open `/admin` → **First time here? Create the admin account** → your email
   and a password (12+ characters).
2. The page says the account isn't an admin yet. In the Neon Console → SQL
   Editor, run (with your email):

   ```sql
   insert into admins (user_id, email)
   select id::text, email from neon_auth."user" where email = 'you@example.com';
   ```
3. Sign in. Then switch sign-ups off (Setup, step 5).

## How it works

| Action | Effect |
|---|---|
| Edit + **Save draft** | Saved, not visible on the site |
| **Publish** | Live for visitors on their next page load (the public content is cached for up to 30 seconds). Blocked if the text contains an unverified claim (same rules as `scripts/check-content.mjs`). One database transaction: the replaced version goes to history in the same step |
| **Versions → Restore** | Puts an earlier published version back as a draft |
| **Hide from site** / **Delete** | Removes an item (both keep a version for undo) |
| ↑ ↓ in a list | Reorders on the site |
| **Messages** | Contact-form inbox: read, archive, reply by email |
| **Profile → Change photo** | Uploads a new profile photo (cropped square in the browser). Saved with the draft; Publish to use it. **Use the original photo** reverts |

Admin screens reload after every change you make, when you come back to the
tab, and every 30 seconds while it's open. There is no realtime push.

Search engines see published changes after the next production build. A new
case study is live at once as a normal page; its pre-rendered copy (better for
search engines) is added on the next deploy, and the editor says so.

If the database is paused or unreachable, the public site keeps working from
the content it was built with, and builds fall back to the repository content.

## Change the admin password

Admin → **Account** → Change password. You need your current password; other
devices are signed out afterwards.

## Forgot the admin password

Neon Auth keeps the password. Ways back in: reset it from the Neon Console
(Auth → Users) if your console offers it there, or create a fresh account
while sign-ups are briefly switched back on and put its id in `admins`
(First sign-in, step 2), then delete the old row.

## Getting around

- **Computer:** the sidebar lists every section, grouped into Workspace, Content and Inbox. At the bottom are View live site, Keyboard shortcuts, the light/dark switch and Sign out.
- **Tablet:** the sidebar shrinks to icons (each has its name as a tooltip and for screen readers). The menu button at the top opens it in full.
- **Phone:** the menu button opens the full list; the bar at the bottom jumps to Home, Content, Inbox and Errors. In the editor that bar is replaced by Save draft and Publish.
- **Light and dark** follow the same setting as the public site.
- The panels are see-through glass. If your device asks for reduced transparency or more contrast, they turn solid automatically.

## Editing a project

Projects open in tabs: **Card** (what the home page shows), **Case study** (sections in page order: Problem, Approach, Architecture, Decisions, Contribution, What I built, Next), **Pictures** (thumbnails of the cover and gallery, each with its alt text), **Diagram**, and **Links & stack** (plus any other field). Arrow keys move between tabs.

- The **Preview** on the right is the real home page card, updated as you type.
- Fixed choices are dropdowns: badge colour, evidence level, picture frame.
- Before publishing, the editor checks for a title, a valid slug, alt text on every picture and full link addresses. Problems are listed above the Publish button, and the tab that needs fixing shows a count. The server still runs its accuracy rules.
- Leaving with unsaved edits (any link, the sidebar included) asks whether to keep editing, discard, or save a draft first. Closing the tab warns too, and a copy stays in the browser.

## Lists and order

- The order of a list in admin is the order on the site; ↑ ↓ change it immediately.
- **+ New** copies the shape of the last item, blank, as a draft titled "Untitled".
- Type in **Search** (or press `/`) to filter a long list; clear it to see every item again.

Each row shows a picture (projects) and a second line (category and years, organisation and dates…). Items not on the site, new drafts and hidden items, are listed in their own group under “Not on the site”, without arrows. After moving an item, the message at the bottom offers **Undo** for a few seconds.

The **Overview** separates real *unpublished changes* (edits to something on the site) from items *not on the site*, which you can show again or delete from there. Its cards count projects on the site, unpublished changes, unread messages and site errors from the last 7 days.

## Messages

- Contact-form messages arrive here (the list reloads every 30 seconds and when you come back to the tab). Unread ones have a dot.
- **Reply by email** opens your mail app; **Archive** moves a message out of the inbox; **Delete** removes it for good (asks first).
- Search covers name, email, subject and message text.

Folders: **Inbox**, **Unread** and **Archived**. **Copy address** copies the sender’s email. **Delete…** asks first and offers *Archive instead*; archiving shows Undo. On a phone, the list and the open message are separate views, with “← All messages” to go back.

## Site errors

Script errors that visitors' browsers hit on the public site (render crashes caught by the error boundary, uncaught errors, unhandled promise rejections) are sent to `/api/report` on the same origin and stored in Postgres (newest 500). Open **Site errors** to read them; **Clear all** empties the list. Without `DATABASE_URL` reports are dropped.

## Keyboard shortcuts

| Keys | Does |
|---|---|
| Ctrl + S (⌘ + S on Mac) | Save draft in the editor, even while typing |
| `/` | Jump to the search box |
| `?` | Show the shortcuts list |
| Esc | Close the shortcuts list, or clear the search |

Single-key shortcuts never fire while you are typing in a field, so they don't clash with screen-reader keys in forms.

## Field guide

Fields whose meaning isn't obvious show one line of help under them in the editor (the text lives in `frontend/src/admin/fields.js`, `HINTS`). The most important:

| Field | Meaning |
|---|---|
| slug | Part of the page address `/work/<slug>`. Changing it breaks old links. |
| caseStudy | Gives the project its own page. |
| featured | Shown under the "Featured" filter. |
| tone | Badge colour: live, done or soon. |
| ev / evidence | Evidence grade: verified, implemented, partial or planned. Publishing is blocked without one. |
| src / source | Link to the exact file that proves the claim. |
| hot | Highlights a diagram node and animates its links. |
| alt | Image description for people who can't see it. Required. |

## Security

- Sign-in is Neon Auth (email and password). Its session cookie is set for this
  site only (`Path=/api/auth`, `HttpOnly`, `Secure`, `SameSite=Strict`), so
  browsers that block third-party cookies still work.
- Every `/api/admin/*` call carries a short-lived Neon Auth token (15 minutes).
  The function checks its signature (EdDSA, Neon's public keys), issuer,
  audience and expiry, then that the user id is in `admins`: otherwise 401
  (not signed in) or 403 (not an admin). Nothing is checked only in the browser.
- The auth proxy passes on only sign-in, sign-up, change-password, sign-out,
  get-session and token. Sign-up is there for the first account; switch it off afterwards.
- `DATABASE_URL` is used only by the Vercel functions and the build. The public
  can read published content (`/api/content`), send the contact form (rate
  limited per hashed IP in Postgres) and report errors.

## Files

- `frontend/db/migrations/`: `001_schema.sql` (tables), `002_functions.sql`
  (publish, undo, reorder… one transaction each), `003_seed.sql` (generated by
  `scripts/seed-sql.mjs`)
- `frontend/api/`: `admin.js` (admin API), `auth.js` (Neon Auth proxy),
  `content.js` (public content), `contact.js`, `report.js`; shared `_db.js`,
  `_auth.js` (token check), `_http.js`
- `frontend/src/admin/` UI, one file per screen: `AdminApp.jsx` (sign-in gate), `Login`, `Shell` (menu + shortcuts), `Overview`, `Collection`, `Editor` (+ `Versions`, `useLocalBackup`), `Messages`; shared parts `data.js` (sign-in, API calls, reloads), `FieldEditor` (one form for any content shape), `fields.js` (hints), `Search`, `Help`, `Shortcuts`, `Feedback`, `shared.js`; styles `admin.css`
- `frontend/src/data/site.js` + `live.js` content provider and the `/api/content` fetch
- `frontend/scripts/vercel-build.mjs`, `migrate.mjs`, `pull-content.mjs` build steps
