/*
 * Public site content.
 *
 * The site first renders the content baked into the build (src/content/*.json,
 * which the Vercel build refreshes from Convex), so pre-rendered HTML and the
 * first paint always match. When VITE_CONVEX_URL is set, LiveContent then
 * subscribes to the published content in Convex and swaps it in, so edits
 * published from /admin appear for visitors within a second.
 *
 * Rule: everything shown must match what the project repositories actually
 * show. No invented metrics, clients, users or results.
 */
import { createContext, createElement, useContext, useEffect, useState } from 'react';
import profile from '../content/profile.json';
import aboutFile from '../content/about.json';
import services from '../content/services.json';
import skills from '../content/skills.json';
import experience from '../content/experience.json';
import education from '../content/education.json';
import projects from '../content/projects.json';

/** Shape raw collections ({ profile, about, projects, … }) into what components read. */
export function shapeContent(raw) {
  const work = raw.projects;
  return {
    profile: raw.profile,
    about: { paragraphs: raw.about.paragraphs, principles: raw.about.principles },
    glance: raw.about.glance,
    services: raw.services,
    experience: raw.experience,
    education: raw.education,
    toolkit: raw.skills,
    work,
    getProject: (slug) => work.find((p) => p.slug === slug),
  };
}

export const STATIC_RAW = { profile, about: aboutFile, services, skills, experience, education, projects };
const STATIC = shapeContent(STATIC_RAW);

// Static exports for build-time code (SEO, pre-rendering).
export { profile, services, experience, education };
export const about = STATIC.about;
export const glance = STATIC.glance;
export const toolkit = STATIC.toolkit;
export const work = STATIC.work;
export const getProject = STATIC.getProject;

const ContentContext = createContext(STATIC);
export const useContent = () => useContext(ContentContext);

const looksValid = (raw) =>
  raw && raw.profile?.name && raw.about?.paragraphs && Array.isArray(raw.projects) && Array.isArray(raw.experience);

/** Provides content; upgrades to live Convex data after the first render, when configured. */
export function ContentProvider({ children }) {
  const [value, setValue] = useState(STATIC);
  useEffect(() => {
    const url = import.meta.env.VITE_CONVEX_URL;
    if (!url) return undefined;
    let stop = () => {};
    let cancelled = false;
    // Loaded after hydration so visitors never wait for the realtime client.
    import('./live').then(({ subscribe }) => {
      if (cancelled) return;
      stop = subscribe(url, (raw) => {
        if (looksValid(raw)) setValue(shapeContent({ ...STATIC_RAW, ...Object.fromEntries(Object.entries(raw).filter(([, v]) => v)) }));
      });
    }).catch(() => {});
    return () => {
      cancelled = true;
      stop();
    };
  }, []);
  return createElement(ContentContext.Provider, { value }, children);
}
