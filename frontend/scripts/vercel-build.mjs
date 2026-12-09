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
 *
 * Password reset without the Convex dashboard: set ADMIN_PASSWORD_RESET in
 * Vercel (Production), redeploy, then delete it. The build hands the value to
 * Convex as ADMIN_PASSWORD through stdin; it is never printed or logged.
 */
import { spawnSync } from 'node:child_process';

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: false });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

function resetAdminPassword() {
  const value = process.env.ADMIN_PASSWORD_RESET;
  if (!value) return;
  if (value.length < 12) {
    console.error('[admin] ADMIN_PASSWORD_RESET is shorter than 12 characters, so the admin password was NOT changed.');
    return;
  }
  // stdout/stderr are swallowed so nothing the CLI might echo can reach the build log.
  const r = spawnSync('npx', ['convex', 'env', 'set', 'ADMIN_PASSWORD'], { input: value, stdio: ['pipe', 'ignore', 'ignore'], shell: false });
  console.log(r.status === 0
    ? '[admin] Admin password changed from ADMIN_PASSWORD_RESET. Delete that variable in Vercel now.'
    : '[admin] Could not change the admin password (convex env set failed). The old password still works.');
}

if (process.env.CONVEX_DEPLOY_KEY) {
  resetAdminPassword();
  run('npx', ['convex', 'deploy', '--typecheck=disable']);
  run('npx', ['convex', 'deploy', '--typecheck=disable', '--cmd-url-env-var-name', 'VITE_CONVEX_URL', '--cmd', 'node scripts/pull-content.mjs && npm run build']);
} else {
  console.log('[build] No CONVEX_DEPLOY_KEY: building from repository content (preview).');
  run('npm', ['run', 'build']);
}
