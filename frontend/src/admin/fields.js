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

/** Fields with a fixed set of values get a dropdown instead of free typing. */
export const ENUMS = {
  tone: [['live', 'In development'], ['done', 'Finished'], ['soon', 'Coming soon']],
  ev: [['verified', 'Verified (ran it)'], ['implemented', 'Implemented (in the code)'], ['partial', 'Partial'], ['planned', 'Planned']],
  evidence: [['verified', 'Verified (ran it)'], ['implemented', 'Implemented (in the code)'], ['partial', 'Partial'], ['planned', 'Planned']],
  frame: [['phone', 'Phone screen'], ['desktop', 'Desktop screen']],
};

/** Plain-language labels where the content key isn't clear on its own. */
export const LABELS = {
  repoPrivate: 'Code is private (hide code links)',
  caseStudy: 'Case study',
  kind: 'Category',
  w: 'Width (px)',
  h: 'Height (px)',
  ev: 'Evidence',
  hot: 'Highlight this node',
  t: 'Name',
  s: 'Subtitle',
  d: 'What it does',
  alt: 'Alt text',
  href: 'Address',
  built: 'What I built',
};

/** Picture paths (cover and gallery) use `src` too, but mean a file, not a code link. */
export const isPicturePath = (id) => /-(cover|images-\d+)-src$/.test(id);
export const PICTURE_HINT = 'Picture file on the site, e.g. /work/medref/symptoms.webp. Uploading from here comes in a later update.';

/** Fields that show a running character count under them. */
export const COUNTED = new Set(['summary', 'kind', 'tagline', 'intro', 'alt', 'caption']);
