# Releasing

## Versions
Semantic versioning, starting at **1.0.0** (6 Dec 2026):

| Change | Bump | Example |
|---|---|---|
| Redesign, removed page or URL | major | 2.0.0 |
| New feature or section | minor | 1.1.0 |
| Fix, content or copy | patch | 1.0.1 |

In every PR that changes the site: bump `frontend/package.json` and add a `## x.y.z — date — summary` entry at the top of `CHANGELOG.md`. CI (`npm run check:version`) fails if they don't match.

After merging, tag the merge commit (GitHub → Releases → Draft a new release → tag `v1.0.0` on `main`). Tags can't be pushed from Claude's session, so this is yours.

## Branch protection (GitHub settings, yours to switch on)
GitHub → Mehtab20/MyPortfolio → Settings → Branches → Add branch ruleset for `main`:
1. Require a pull request before merging.
2. Require status checks to pass: **Build, lint, unit, e2e (Chromium), quality**, **End-to-end (firefox)**, **End-to-end (webkit)**, and **Visual regression vs base branch** (skipped automatically when a PR has the `visual-change` label).
3. Block force pushes.

## Deploys
Merging to `main` deploys production on Vercel. Every PR gets a preview deploy. Nothing is deployed without your merge.

A new case study published from admin is live at once; its pre-rendered page (for search engines) is added on the next deploy. This is a deliberate limit: an automatic rebuild on publish would deploy without your approval.
