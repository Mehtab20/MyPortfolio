/*
 * A form for any JSON value, built from its shape: strings become inputs or
 * text areas, lists can be added to, removed from and reordered, and objects
 * become groups. One editor therefore covers every collection, including the
 * nested case studies and architecture diagrams.
 */

const LONG_KEYS = /^(body|summary|detail|d|why|note|tagline|intro|lede|about|caption|problem|approach|text)$/i;

// Convex returns object keys sorted, so put the fields people look for first:
// identity, then short facts, then text, then nested groups and lists.
const FIRST = ['title', 'name', 'degree', 'layer', 't', 'label', 'skill', 'k', 'slug', 'index', 'kind', 'role', 'org', 'school', 'where', 'when', 'year', 'status', 'tone', 'featured', 'positioning', 'tagline', 'intro', 'summary', 'body', 'detail', 'd', 'why', 'note', 'proof', 'v', 'ev', 'evidence', 'src', 'source', 'href'];
const rank = (k, v) => {
  const i = FIRST.indexOf(k);
  const nested = v && typeof v === 'object' ? 1000 : 0;
  return nested + (i === -1 ? 500 : i);
};
export const orderedEntries = (obj) => Object.entries(obj).sort(([a, x], [b, y]) => rank(a, x) - rank(b, y) || a.localeCompare(b));

const label = (key) =>
  String(key)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());

/** A blank copy with the same shape, used for "Add". */
export function blankLike(v) {
  if (Array.isArray(v)) return [];
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blankLike(x)]));
  if (typeof v === 'number') return 0;
  if (typeof v === 'boolean') return false;
  if (v === null) return null;
  return '';
}

const titleOf = (o, i) => {
  if (!o || typeof o !== 'object') return `Item ${i + 1}`;
  return o.title || o.name || o.label || o.layer || o.t || o.degree || o.skill || o.k || `Item ${i + 1}`;
};

function Scalar({ name, value, onChange, id }) {
  if (value === null) {
    return <p className="adm-null">{label(name)}: not set</p>;
  }
  if (typeof value === 'boolean') {
    return (
      <label className="adm-check">
        <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /> {label(name)}
      </label>
    );
  }
  if (typeof value === 'number') {
    return (
      <div className="adm-field">
        <label htmlFor={id}>{label(name)}</label>
        <input id={id} type="number" value={value} onChange={(e) => onChange(Number(e.target.value))} />
      </div>
    );
  }
  const text = value ?? '';
  const long = LONG_KEYS.test(String(name)) || String(text).length > 90 || String(text).includes('\n');
  return (
    <div className="adm-field">
      <label htmlFor={id}>{label(name)}</label>
      {long ? (
        <textarea id={id} rows={Math.min(8, Math.max(3, Math.ceil(String(text).length / 90)))} value={text} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} value={text} onChange={(e) => onChange(e.target.value)} />
      )}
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
      {value.map((item, i) =>
        objects ? (
          <details key={i} className="adm-item">
            <summary>
              <span>{titleOf(item, i)}</span>
              <span className="adm-item__tools">
                <button type="button" onClick={(e) => { e.preventDefault(); move(i, -1); }} aria-label={`Move ${titleOf(item, i)} up`}>↑</button>
                <button type="button" onClick={(e) => { e.preventDefault(); move(i, 1); }} aria-label={`Move ${titleOf(item, i)} down`}>↓</button>
                <button type="button" onClick={(e) => { e.preventDefault(); remove(i); }} aria-label={`Remove ${titleOf(item, i)}`}>✕</button>
              </span>
            </summary>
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
              <FieldEditor value={v} onChange={set} path={id} />
            </fieldset>
          );
        }
        return <Scalar key={k} name={k} value={v} onChange={set} id={id} />;
      })}
    </div>
  );
}
