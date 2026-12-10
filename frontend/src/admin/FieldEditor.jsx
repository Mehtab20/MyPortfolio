/*
 * A form for any JSON value, built from its shape: strings become inputs or
 * text areas, lists can be added to, removed from and reordered, and objects
 * become groups. One editor therefore covers every collection, including the
 * nested case studies and architecture diagrams.
 */

import { COUNTED, ENUMS, HINTS, LABELS, PICTURE_HINT, blankLike, isPicturePath } from './fields';

const LONG_KEYS = /^(body|summary|detail|d|why|note|tagline|intro|lede|about|caption|problem|approach|text)$/i;

// The database (Postgres jsonb) returns object keys reordered, so put the fields people look for first:
// identity, then short facts, then text, then nested groups and lists.
// Case study sections follow the order they appear on the page.
const FIRST = ['title', 'name', 'degree', 'layer', 't', 'label', 'skill', 'k', 'slug', 'index', 'kind', 'role', 'org', 'school', 'where', 'when', 'year', 'status', 'tone', 'featured', 'repoPrivate', 'positioning', 'tagline', 'intro', 'summary', 'body', 'detail', 'd', 'why', 'note', 'proof', 'v', 'ev', 'evidence', 'src', 'alt', 'frame', 'source', 'href', 'problem', 'approach', 'architecture', 'decisions', 'contribution', 'built', 'next', 'gallery', 'images'];
const rank = (k, v) => {
  const i = FIRST.indexOf(k);
  const nested = v && typeof v === 'object' ? 1000 : 0;
  return nested + (i === -1 ? 500 : i);
};
const orderedEntries = (obj) => Object.entries(obj).sort(([a, x], [b, y]) => rank(a, x) - rank(b, y) || a.localeCompare(b));

const label = (key) =>
  LABELS[key] || String(key)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());


const titleOf = (o, i) => {
  if (!o || typeof o !== 'object') return `Item ${i + 1}`;
  return o.title || o.name || o.label || o.layer || o.t || o.degree || o.skill || o.k || `Item ${i + 1}`;
};

function Scalar({ name, value, onChange, id }) {
  if (value === null) {
    return <p className="adm-null">{label(name)}: not set</p>;
  }
  const picture = name === 'src' && isPicturePath(id);
  const count = COUNTED.has(name) && typeof value === 'string' ? `${value.length} characters` : '';
  const hint = [picture ? PICTURE_HINT : HINTS[name], count].filter(Boolean).join(' · ');
  const hintId = hint ? `${id}-hint` : undefined;
  const Hint = hint ? <p id={hintId} className="adm-hint">{hint}</p> : null;
  if (typeof value === 'boolean') {
    return (
      <div className="adm-field">
        <label className="adm-check">
          <input type="checkbox" checked={value} aria-describedby={hintId} onChange={(e) => onChange(e.target.checked)} /> {label(name)}
        </label>
        {Hint}
      </div>
    );
  }
  if (typeof value === 'number') {
    return (
      <div className="adm-field">
        <label htmlFor={id}>{label(name)}</label>
        <input id={id} type="number" value={value} aria-describedby={hintId} onChange={(e) => onChange(Number(e.target.value))} />
        {Hint}
      </div>
    );
  }
  const options = ENUMS[name];
  if (options && typeof value === 'string') {
    const list = options.some(([v]) => v === value) || !value ? options : [[value, value], ...options];
    return (
      <div className="adm-field">
        <label htmlFor={id}>{label(name)}</label>
        <select id={id} value={value} aria-describedby={hintId} onChange={(e) => onChange(e.target.value)}>
          {!value && <option value="">Choose…</option>}
          {list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {Hint}
      </div>
    );
  }
  const text = value ?? '';
  const long = LONG_KEYS.test(String(name)) || String(text).length > 90 || String(text).includes('\n');
  return (
    <div className="adm-field">
      <label htmlFor={id}>{picture ? 'Picture file' : label(name)}</label>
      {long ? (
        <textarea id={id} rows={Math.min(8, Math.max(3, Math.ceil(String(text).length / 90)))} value={text} aria-describedby={hintId} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} value={text} aria-describedby={hintId} onChange={(e) => onChange(e.target.value)} />
      )}
      {Hint}
    </div>
  );
}

function ListEditor({ name, value, onChange, path }) {
  const objects = value.some((x) => x && typeof x === 'object');
  const set = (i, x) => onChange(value.map((y, j) => (j === i ? x : y)));
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const remove = (i) => onChange(value.filter((_, j) => j !== i));
  const add = () => onChange([...value, value.length ? blankLike(value[value.length - 1]) : '']);

  return (
    <fieldset className="adm-group">
      <legend>{label(name)} <span className="adm-count">{value.length}</span></legend>
      {HINTS[name] && <p className="adm-hint">{HINTS[name]}</p>}
      {value.length === 0 && <p className="adm-hint">Empty. Use “+ Add” below to add the first one.</p>}
      {value.map((item, i) =>
        objects ? (
          <details key={i} className="adm-item">
            <summary>{titleOf(item, i)}</summary>
            <div className="adm-item__tools">
              <button type="button" onClick={() => move(i, -1)} aria-label={`Move ${titleOf(item, i)} up`}>↑</button>
              <button type="button" onClick={() => move(i, 1)} aria-label={`Move ${titleOf(item, i)} down`}>↓</button>
              <button type="button" onClick={() => remove(i)} aria-label={`Remove ${titleOf(item, i)}`}>✕</button>
            </div>
            <FieldEditor value={item} onChange={(x) => set(i, x)} path={`${path}-${i}`} />
          </details>
        ) : (
          <div key={i} className="adm-row">
            {String(item ?? '').length > 90 ? (
              <textarea aria-label={`${label(name)} ${i + 1}`} rows={Math.min(8, Math.ceil(String(item).length / 90) + 1)} value={item ?? ''} onChange={(e) => set(i, e.target.value)} />
            ) : (
              <input aria-label={`${label(name)} ${i + 1}`} value={item ?? ''} onChange={(e) => set(i, e.target.value)} />
            )}
            <button type="button" onClick={() => move(i, -1)} aria-label="Move up">↑</button>
            <button type="button" onClick={() => remove(i)} aria-label="Remove">✕</button>
          </div>
        ),
      )}
      <button type="button" className="adm-add" onClick={add}>+ Add {objects ? 'item' : 'line'}</button>
    </fieldset>
  );
}

export default function FieldEditor({ value, onChange, path = 'f' }) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return (
    <div className="adm-fields">
      {orderedEntries(value).map(([k, v]) => {
        const set = (x) => onChange({ ...value, [k]: x });
        const id = `${path}-${k}`;
        if (Array.isArray(v)) return <ListEditor key={k} name={k} value={v} onChange={set} path={id} />;
        if (v && typeof v === 'object') {
          return (
            <fieldset key={k} className="adm-group">
              <legend>{label(k)}</legend>
              {HINTS[k] && <p className="adm-hint">{HINTS[k]}</p>}
              <FieldEditor value={v} onChange={set} path={id} />
            </fieldset>
          );
        }
        return <Scalar key={k} name={k} value={v} onChange={set} id={id} />;
      })}
    </div>
  );
}
