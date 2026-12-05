/* Shared admin constants, session storage and the feedback context. */
import { createContext, useContext } from 'react';
import { anyApi } from 'convex/server';

export const api = anyApi;
export const URL_ = import.meta.env.VITE_CONVEX_URL;
const TOKEN_KEY = 'mehtab-admin-token';

export const SECTIONS = [
  { id: 'profile', label: 'Profile', single: true },
  { id: 'about', label: 'About', single: true },
  { id: 'projects', label: 'Projects' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'services', label: 'Services' },
  { id: 'skills', label: 'Skills' },
];
export const sectionOf = (id) => SECTIONS.find((s) => s.id === id);
export const titleOf = (d, fallback) => d?.title || d?.name || d?.degree || d?.label || fallback;
export const recentTitle = (r) => (r.title && r.title !== r.collection ? r.title : sectionOf(r.collection)?.label || r.collection);
export const when = (t) => (t ? new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—');
export const STATE = { live: ['Live', 'adm-pill--live'], changes: ['Unpublished changes', 'adm-pill--draft'], unpublished: ['Not on site', 'adm-pill--off'] };

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
}
export function setStoredToken(t) {
  try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ }
}

export const isAuthError = (e) => /UNAUTHORIZED/.test(String(e?.message ?? e));
export const Ctx = createContext({ run: async (fn) => fn(), toast: () => {} });
export const useAdmin = () => useContext(Ctx);


/** Admin guide on GitHub; anchors match the headings in docs/ADMIN.md. */
export const HELP_URL = 'https://github.com/Mehtab20/MyPortfolio/blob/main/docs/ADMIN.md';

/** Case-insensitive search across a few text fields. */
export const matches = (query, ...fields) => {
  const q = query.trim().toLowerCase();
  return !q || fields.some((f) => String(f ?? '').toLowerCase().includes(q));
};

/** True while the user is typing in a field, where single-key shortcuts must not fire. */
export const isTyping = (el) => Boolean(el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)));
