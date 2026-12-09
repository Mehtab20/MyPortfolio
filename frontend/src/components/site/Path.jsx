import { Link } from 'react-router-dom';
import { useContent } from '../../data/site';
import SectionHead from './SectionHead';

export default function Path() {
  const { experience, education } = useContent();
  const items = [
    ...experience.map((x) => ({ key: x.title, when: x.when, title: x.title, org: [x.org, x.where].filter(Boolean).join(' · '), body: x.body, href: x.href })),
    ...education.map((e) => ({ key: e.degree, when: e.when, title: e.degree, org: e.school, body: e.body })),
  ];
  return (
    <section id="experience" className="s-section" aria-labelledby="exp-title" data-field="0.55">
      <div className="s-container">
        <SectionHead id="exp-title" eyebrow="Journey" title={['Experience & ', { em: 'education' }]} />
        <ol className="s-timeline">
          {items.map((it) => (
            <li key={it.key} data-reveal>
              <p className="s-when">{it.when}</p>
              <h3>{it.href ? <Link to={it.href}>{it.title}</Link> : it.title}</h3>
              <p className="s-org">{it.org}</p>
              <p className="s-body">{it.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
