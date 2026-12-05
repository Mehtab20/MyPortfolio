/** Search box for admin lists. Press / anywhere (outside a field) to jump here. */
export default function SearchBox({ value, onChange, what }) {
  return (
    <div className="adm-search">
      <label htmlFor="adm-search">Search {what}</label>
      <input
        id="adm-search"
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.stopPropagation(); onChange(''); } }}
        placeholder="Type to filter. Shortcut: /"
        autoComplete="off"
      />
    </div>
  );
}

/** Shown when a search leaves nothing in the list. */
export function NoMatches({ query, onClear }) {
  return (
    <p className="adm-muted adm-empty">
      Nothing matches “{query}”. <button type="button" className="adm-link" onClick={onClear}>Clear search</button>
    </p>
  );
}
