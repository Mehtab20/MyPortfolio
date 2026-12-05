/** A blank copy with the same shape, used for "Add". */
export function blankLike(v) {
  if (Array.isArray(v)) return [];
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blankLike(x)]));
  if (typeof v === 'number') return 0;
  if (typeof v === 'boolean') return false;
  if (v === null) return null;
  return '';
}

/**
 * One line of help under fields whose meaning isn't obvious from the name.
 * Keys are field names as they appear in the content.
 */
export const HINTS = {
  slug: 'Part of the page address: /work/<slug>. Lowercase letters, numbers and dashes only. Changing it breaks old links.',
  featured: 'Shown when visitors pick the "Featured" filter on the Work section.',
  caseStudy: 'Turn on to give this project its own page at /work/<slug>.',
  index: 'Number shown on the project card, e.g. 01. Display only; order comes from the list arrows.',
  kind: 'One short line under the title saying what the project is.',
  label: 'Short text shown on the badge or column header.',
  tone: 'Badge colour: live (in development), done (finished) or soon (coming soon).',
  positioning: 'One sentence that sums up what you do; used in search results and the hero.',
  timeZone: 'IANA time zone for the local clock in Contact, e.g. Asia/Karachi.',
  nowBuilding: 'What you are working on now; shown in About.',
  hot: 'Highlights this node and animates its links: use for the main path through the system.',
  ev: 'Evidence grade: verified (you ran it), implemented (in the code, not run), partial, or planned.',
  evidence: 'Evidence grade: verified, implemented, partial or planned. Publishing is blocked without one.',
  src: 'Link to the exact file in the repository that proves this node.',
  source: 'Link to the exact file in the repository that proves this claim.',
  s: 'Optional subtitle under the node name (wide screens only).',
  t: 'Node name, a few words.',
  d: 'What this node does, in one or two sentences. Shown when a visitor selects it.',
  proof: 'Where a visitor can check this principle in your work.',
  k: 'Label of the fact, e.g. "Based in".',
  v: 'Value of the fact, e.g. "Rawalpindi, Pakistan".',
  href: 'Full link starting with https:// (or mailto: for email).',
  alt: 'Describe the image for people who can’t see it. Required.',
  learning: 'Marks this skill group as "currently learning"; it is left out of the main toolkit.',
  icon: 'Icon name from the site’s icon set (e.g. code, layers, mail).',
  emoji: 'Shown only if no icon is set.',
  year: 'Year or range, e.g. 2025 or 2024–2025.',
  why: 'The reason behind this decision, in one or two sentences.',
  glance: 'Short facts shown beside About.',
};
