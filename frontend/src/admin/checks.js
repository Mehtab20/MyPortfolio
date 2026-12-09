/*
 * Problems to fix before publishing, found in the browser so they show next to
 * the form. The server still runs its own accuracy rules on Publish.
 */

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ADDRESS = /^(https:\/\/\S+\.\S+|mailto:\S+@\S+|\/\S*)$/;

/** Every picture object (cover, gallery images) in a content item. */
export function pictures(item) {
  const out = [];
  if (item?.cover && typeof item.cover === 'object') out.push({ where: 'Cover', ...item.cover });
  (item?.caseStudy?.gallery?.images || []).forEach((im, i) => out.push({ where: `Gallery picture ${i + 1}`, ...im }));
  return out;
}

/** Plain-language problems, empty when the item is ready to publish. */
export function problems(item, collection) {
  if (!item || typeof item !== 'object') return [];
  const out = [];
  if ('title' in item && !String(item.title || '').trim()) out.push('Add a title.');
  if (collection === 'projects' && !SLUG.test(String(item.slug || ''))) out.push('Slug: use lowercase letters, numbers and dashes only (e.g. medref-ai).');
  for (const p of pictures(item)) {
    if (p.src && !String(p.alt || '').trim()) out.push(`${p.where} needs alt text.`);
  }
  const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== 'object') return;
    if (typeof v.href === 'string' && v.href && !ADDRESS.test(v.href)) out.push(`Link “${v.label || v.href}” needs a full address starting with https://`);
    Object.values(v).forEach(walk);
  };
  walk(item.links);
  return out;
}

/** Which tab each problem belongs to, so the tab can show a count. */
export function tabOfProblem(text) {
  if (/alt text/.test(text)) return 'pics';
  if (/^Link /.test(text)) return 'links';
  return 'card';
}
