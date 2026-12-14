/*
 * How the admin talks to its server: Neon Auth sign-in through /api/auth/*
 * (a same-origin proxy) and every read and change through /api/admin/*.
 *
 * useQuery / useMutation keep the shape the screens already use. There is no
 * realtime: a query loads once, then reloads after every change made here,
 * when the tab regains focus, and every POLL_MS while the tab is visible.
 */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

const POLL_MS = 30000;

/* ── Sign-in (Neon Auth) ──────────────────────────────── */

let jwt = null; // { value, exp } — short-lived (15 min), kept in memory only

const expOf = (token) => {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part)).exp * 1000;
  } catch {
    return 0;
  }
};

/** Reasons a call can fail, as error messages the screens check for. */
export const UNAUTHORIZED = 'UNAUTHORIZED';
export const OFFLINE = 'OFFLINE';

async function authFetch(path, init) {
  let r;
  try {
    r = await fetch(`/api/auth/${path}`, { credentials: 'same-origin', ...init });
  } catch {
    setOnline(false);
    throw new Error(OFFLINE);
  }
  if (r.status >= 502) { setOnline(false); throw new Error(OFFLINE); }
  setOnline(true);
  return r;
}

/**
 * The current session's token, refreshed when it is about to expire. Null when
 * signed out. get-session answers 200 either way (no session = null) and sends
 * the JWT in a set-auth-jwt header; /token is the fallback.
 */
export async function getToken(force = false) {
  if (!force && jwt && jwt.exp - Date.now() > 60000) return jwt.value;
  jwt = null;
  const r = await authFetch('get-session', { method: 'GET' });
  if (!r.ok) return null;
  const session = await r.json().catch(() => null);
  if (!session?.session) return null;
  let value = r.headers.get('set-auth-jwt');
  if (!value) {
    const t = await authFetch('token', { method: 'GET' });
    value = t.ok ? (await t.json().catch(() => ({})))?.token : null;
  }
  if (!value) return null;
  jwt = { value, exp: expOf(value) };
  return value;
}

/**
 * Sign in with email and password. Resolves to { ok: true } or
 * { ok: false, error: 'wrong' | 'not_admin' | 'too_many' | 'unreachable' | 'failed' }.
 */
export async function signIn(email, password) {
  let r;
  try {
    r = await authFetch('sign-in/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, rememberMe: true }),
    });
  } catch {
    return { ok: false, error: 'unreachable' };
  }
  if (r.status === 429) return { ok: false, error: 'too_many' };
  if (!r.ok) return { ok: false, error: r.status === 401 || r.status === 400 || r.status === 403 ? 'wrong' : 'failed' };
  try {
    const me = await adminFetch('me');
    return me ? { ok: true } : { ok: false, error: 'failed' };
  } catch (e) {
    if (e.message === UNAUTHORIZED) {
      await signOut();
      return { ok: false, error: 'not_admin' };
    }
    return { ok: false, error: e.message === OFFLINE ? 'unreachable' : 'failed' };
  }
}

/**
 * Create an account (only while sign-ups are on in Neon Auth). Resolves to
 * { ok: true, admin } or { ok: false, error: 'exists' | 'weak' | 'closed' | 'unreachable' | 'failed' }.
 */
export async function signUp(email, password) {
  let r;
  try {
    r = await authFetch('sign-up/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name: email.split('@')[0] }),
    });
  } catch {
    return { ok: false, error: 'unreachable' };
  }
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const code = String(body?.code || '');
    if (/EXIST/.test(code)) return { ok: false, error: 'exists' };
    if (/PASSWORD_TOO/.test(code)) return { ok: false, error: 'weak' };
    if (/DISABLED|NOT_ALLOWED/.test(code) || r.status === 403) return { ok: false, error: 'closed' };
    return { ok: false, error: 'failed' };
  }
  try {
    await adminFetch('me');
    return { ok: true, admin: true };
  } catch {
    await signOut();
    return { ok: true, admin: false };
  }
}

/**
 * Change the signed-in account's password (Neon Auth needs the current one).
 * Other devices are signed out. Resolves to { ok: true } or { ok: false, error: 'wrong' | 'weak' | 'unreachable' | 'failed' }.
 */
export async function changePassword(currentPassword, newPassword) {
  let r;
  try {
    r = await authFetch('change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword, revokeOtherSessions: true }),
    });
  } catch {
    return { ok: false, error: 'unreachable' };
  }
  if (r.ok) { jwt = null; return { ok: true }; }
  const code = String((await r.json().catch(() => ({})))?.code || '');
  if (/PASSWORD_TOO/.test(code)) return { ok: false, error: 'weak' };
  if (/INVALID_PASSWORD|INVALID_EMAIL_OR_PASSWORD/.test(code) || r.status === 401) return { ok: false, error: 'wrong' };
  return { ok: false, error: 'failed' };
}

export async function signOut() {
  jwt = null;
  try { await authFetch('sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); } catch { /* already gone */ }
}

/** True when this browser still has a signed-in admin session. */
export async function checkSession() {
  try {
    if (!(await getToken())) return false;
    await adminFetch('me');
    return true;
  } catch (e) {
    if (e.message === UNAUTHORIZED) return false;
    throw e;
  }
}

/* ── Admin API ─────────────────────────────────────────── */

/** GET /api/admin/<path>, or POST it with `body`. Retries once with a fresh token on 401. */
export async function adminFetch(path, { body, query } = {}, retried = false) {
  const token = await getToken(retried);
  if (!token) throw new Error(UNAUTHORIZED);
  const qs = query ? `?${new URLSearchParams(query)}` : '';
  let r;
  try {
    r = await fetch(`/api/admin/${path}${qs}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
  } catch {
    setOnline(false);
    throw new Error(OFFLINE);
  }
  if (r.status >= 502) { setOnline(false); throw new Error(OFFLINE); }
  setOnline(true);
  if (r.status === 401 && !retried) return adminFetch(path, { body, query }, true);
  if (r.status === 401 || r.status === 403) throw new Error(UNAUTHORIZED);
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.error || `HTTP ${r.status}`);
  return data;
}

/* ── Connection state (for the banner) ─────────────────── */

let conn = { online: true, everOnline: false };
const connListeners = new Set();
function setOnline(online) {
  if (conn.online === online && (!online || conn.everOnline)) return;
  conn = { online, everOnline: conn.everOnline || online };
  connListeners.forEach((f) => f());
}
const subscribeConn = (f) => { connListeners.add(f); return () => connListeners.delete(f); };
export const useConnection = () => useSyncExternalStore(subscribeConn, () => conn, () => conn);

/* ── Queries and mutations ─────────────────────────────── */

const reloaders = new Set();
/** Reload every open query; resolves when they have all answered. */
export const reloadAll = () => Promise.all([...reloaders].map((f) => f()));

const read = (path, args = (a) => a) => ({ kind: 'read', path, args });
const write = (path) => ({ kind: 'write', path });

export const api = {
  content: {
    overview: read('overview'),
    adminList: read('content', ({ collection }) => ({ collection })),
    versions: read('versions', ({ id }) => ({ id })),
    saveDraft: write('save-draft'),
    publish: write('publish'),
    discardDraft: write('discard'),
    unpublish: write('unpublish'),
    create: write('create'),
    remove: write('remove'),
    move: write('move'),
    restore: write('restore'),
  },
  messages: {
    list: read('messages', ({ archived }) => ({ archived: String(Boolean(archived)) })),
    update: write('message-update'),
    setStatus: write('message-status'),
    setNotes: write('message-notes'),
    remove: write('message-remove'),
  },
  errors: {
    list: read('errors', () => ({})),
    clear: write('errors-clear'),
  },
};

/**
 * Data for `ref` with `args` (or 'skip'). Undefined while loading. A signed-out
 * session, or a first load that fails, is thrown to the nearest AdminBoundary.
 */
export function useQuery(ref, args) {
  const skip = args === 'skip';
  const query = skip ? null : ref.args(args ?? {});
  const key = skip ? null : `${ref.path}?${new URLSearchParams(query)}`;
  const [state, setState] = useState({ key: null, data: undefined, error: null });

  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    const load = () => adminFetch(ref.path, { query }).then(
      (data) => { if (alive) setState({ key, data, error: null }); },
      (error) => { if (alive) setState((s) => (s.key === key && s.data !== undefined && error.message !== UNAUTHORIZED ? s : { key, data: undefined, error })); },
    );
    load();
    reloaders.add(load);
    const onFocus = () => document.visibilityState === 'visible' && load();
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), POLL_MS);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      alive = false;
      reloaders.delete(load);
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
    // `query` is derived from `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ref.path]);

  if (skip || state.key !== key) return undefined;
  if (state.error) throw state.error;
  return state.data;
}

/** A function that runs the change, then waits for open screens to reload before resolving. */
export function useMutation(ref) {
  return useCallback(async (args) => {
    const result = await adminFetch(ref.path, { body: args ?? {} });
    await reloadAll().catch(() => {});
    return result;
  }, [ref]);
}
