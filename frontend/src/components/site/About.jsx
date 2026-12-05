import { useContent } from '../../data/site';
import SectionHead from './SectionHead';

export default function About() {
  const { about, glance, toolkit } = useContent();
  const principles = about.principles || [];
  const skills = toolkit.filter((g) => !g.learning).flatMap((g) => g.items).slice(0, 14);
  return (
    <section id="about" className="s-section" aria-labelledby="about-title" data-field="0.5">
      <div className="s-container">
        <SectionHead id="about-title" eyebrow="About" title={['The part before the ', { em: 'screens' }]} />
        <div className="s-about">
          <div className="s-about__text" data-reveal>
            {about.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
            <ul className="s-chips s-about__skills" aria-label="Tools I use">
              {skills.map((s) => <li key={s} className="s-chip">{s}</li>)}
            </ul>
          </div>
          <dl className="s-card s-glance" data-reveal style={{ '--d': '0.08s' }}>
            {glance.map((g) => (
              <div key={g.k}><dt>{g.k}</dt><dd>{g.v}</dd></div>
            ))}
          </dl>
        </div>
        {principles.length > 0 && (
          <ul className="s-principles" aria-label="How I work">
            {principles.map((x, i) => (
              <li key={x.title} className="s-card" data-reveal style={{ '--d': `${0.06 * i}s` }}>
                <span className="s-principles__n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <h3>{x.title}</h3>
                <p>{x.body}</p>
                {x.proof && <p className="s-principles__proof">{x.proof}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
