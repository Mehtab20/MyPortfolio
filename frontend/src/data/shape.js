/* Pure content helpers (no React), shared by the site and the unit tests. */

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

/** Live data is used only when it has the fields every page needs. */
export const looksValid = (raw) =>
  Boolean(raw && raw.profile?.name && raw.about?.paragraphs && Array.isArray(raw.projects) && Array.isArray(raw.experience));

/** Live collections override the built-in ones; empty collections keep the built-in copy. */
export const mergeLive = (base, live) => ({ ...base, ...Object.fromEntries(Object.entries(live).filter(([, v]) => v)) });
