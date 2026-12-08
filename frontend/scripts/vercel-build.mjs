/*
 * Vercel build entry.
 *
 * Production (CONVEX_DEPLOY_KEY set): deploy the Convex functions, pull the
 * published content into src/content so pre-rendered pages match the admin,
 * then build. VITE_CONVEX_URL is set by `convex deploy` for the inner command.
 *
 * `convex deploy --cmd` runs the command BEFORE it pushes the functions, so a
 * first plain deploy pushes them; otherwise pull-content would call the
 * previous deployment's functions and miss new ones (such as a migration).
 *
 * Preview builds (no key): plain build from the content in the repository.
 */
import { spawnSync } from 'node:child_process';

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: false });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

if (process.env.CONVEX_DEPLOY_KEY) {
  run('npx', ['convex', 'deploy', '--typecheck=disable']);
  run('npx', ['convex', 'deploy', '--typecheck=disable', '--cmd-url-env-var-name', 'VITE_CONVEX_URL', '--cmd', 'node scripts/pull-content.mjs && npm run build']);
} else {
  console.log('[build] No CONVEX_DEPLOY_KEY: building from repository content (preview).');
  run('npm', ['run', 'build']);
}
