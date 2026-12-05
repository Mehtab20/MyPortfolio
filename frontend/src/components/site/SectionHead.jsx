/**
 * Centred section header: eyebrow, title with one accent word, optional subtitle.
 * `title` is an array of parts; strings render plain, { em: 'word' } renders in the accent colour.
 */
export default function SectionHead({ id, eyebrow, title, subtitle }) {
  return (
    <header className="s-head" data-reveal data-glow="300,0.4,0.55">
      <p className="s-eyebrow">{eyebrow}</p>
      <h2 id={id} className="s-display">
        {title.map((part, i) => (typeof part === 'string' ? <span key={i}>{part}</span> : <em key={i}>{part.em}</em>))}
      </h2>
      {subtitle && <p>{subtitle}</p>}
    </header>
  );
}
