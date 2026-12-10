/*
 * Public site content.
 *
 * The site first renders the content baked into the build (src/content/*.json,
 * which the Vercel build refreshes from the database), so pre-rendered HTML
 * and the first paint always match. After that, ContentProvider asks
 * /api/content for the latest published content once and swaps it in, so
 * edits published from /admin show on a visitor's next page load. If that
 * request fails (database paused, offline), the built-in content stays.
 *
 * Rule: everything shown must match what the project repositories actually
 * show. No invented metrics, clients, users or results.
 */
import { createContext, createElement, useContext, useEffect, useState } from 'react';
import profile from '../content/profile.json';
import defaultPortrait from '../assets/portrait.webp';
import aboutFile from '../content/about.json';
import services from '../content/services.json';
import skills from '../content/skills.json';
import experience from '../content/experience.json';
import education from '../content/education.json';
import projects from '../content/projects.json';
import { looksValid, mergeLive, shapeContent } from './shape';

export { shapeContent };


export const STATIC_RAW = { profile, about: aboutFile, services, skills, experience, education, projects };
const STATIC = shapeContent(STATIC_RAW);

// Static exports for build-time code (SEO, pre-rendering).
export { profile, services, experience, education };

/** The profile photo: one uploaded from the admin (/api/media/<id>), or the one built into the site. */
export const photoOf = (p) => (typeof p?.photo === 'string' && /^\/api\/media\/[0-9a-f-]{36}$/i.test(p.photo) ? p.photo : defaultPortrait);
export const about = STATIC.about;
export const glance = STATIC.glance;
export const toolkit = STATIC.toolkit;
export const work = STATIC.work;
export const getProject = STATIC.getProject;

const ContentContext = createContext(STATIC);
export const useContent = () => useContext(ContentContext);


/** Provides content; upgrades to the latest published content after the first render. */
export function ContentProvider({ children }) {
  const [value, setValue] = useState(STATIC);
  useEffect(() => {
    let cancelled = false;
    // Loaded after hydration so visitors never wait for it.
    import('./live')
      .then(({ fetchPublished }) => fetchPublished())
      .then((raw) => {
        if (!cancelled && looksValid(raw)) setValue(shapeContent(mergeLive(STATIC_RAW, raw)));
      })
      .catch(() => { /* keep the built-in content */ });
    return () => {
      cancelled = true;
    };
  }, []);
  return createElement(ContentContext.Provider, { value }, children);
}
