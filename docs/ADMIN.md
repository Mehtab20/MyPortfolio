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

Search engines see published changes after the next production build. A new
case study is live at once as a normal page; its pre-rendered copy (better for
search engines) is added on the next approved deploy, and the editor says so.

## Forgot the admin password

The password is `ADMIN_PASSWORD` in the Convex production deployment (Settings → Environment Variables). If you can’t open the Convex dashboard, set a new one through Vercel instead:

1. Vercel → my-portfolio → Settings → Environment Variables: add `ADMIN_PASSWORD_RESET` for **Production**, value = the new password (at least 12 characters).
2. Deployments → the latest production deployment → ⋯ → **Redeploy**. The build log says “Admin password changed”.
3. Delete `ADMIN_PASSWORD_RESET` again, then sign in with the new password.

The value goes from the build to Convex through standard input and is never printed.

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

- Contact-form messages arrive here within a second. Unread ones have a dot.
- **Reply by email** opens your mail app; **Archive** moves a message out of the inbox; **Delete** removes it for good (asks first).
- Search covers name, email, subject and message text.

Folders: **Inbox**, **Unread** and **Archived**. **Copy address** copies the sender’s email. **Delete…** asks first and offers *Archive instead*; archiving shows Undo. On a phone, the list and the open message are separate views, with “← All messages” to go back.

## Site errors

Script errors that visitors' browsers hit on the public site (render crashes caught by the error boundary, uncaught errors, unhandled promise rejections) are sent to `/api/report` on the same origin and stored in Convex (newest 500). Open **Site errors** to read them; **Clear all** empties the list. Needs `SERVER_SECRET` set to the same value in Vercel and Convex; without it reports are dropped.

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

- One admin, password stored only in Convex's environment; 8 failed attempts lock sign-in for 15 minutes.
- Sessions are random 256-bit tokens, stored hashed, valid 14 days.
- Every admin function checks the session on the server. The public can only read published content, submit the contact form and run the one-time seed.

## Files

- `frontend/convex/` functions: `content.js`, `messages.js`, `auth.js`, `schema.js`, `lib.js`
- `frontend/src/admin/` UI, one file per screen: `AdminApp.jsx` (sign-in gate), `Login`, `Shell` (menu + shortcuts), `Overview`, `Collection`, `Editor` (+ `Versions`, `useLocalBackup`), `Messages`; shared parts `FieldEditor` (one form for any content shape), `fields.js` (hints), `Search`, `Help`, `Shortcuts`, `Feedback`, `shared.js`; styles `admin.css`
- `frontend/src/data/site.js` + `live.js` content provider and realtime subscription
- `frontend/scripts/vercel-build.mjs`, `pull-content.mjs` build steps
