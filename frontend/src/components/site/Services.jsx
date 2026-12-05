import { useContent } from '../../data/site';
import { useSectionNav } from './SiteNav';
import SectionHead from './SectionHead';
import { Icon } from './Icons';

// Content uses emoji as a short key; the site draws a line icon instead.
const ICONS = { '💻': 'code', '🤖': 'sparkles', '📱': 'smartphone', '🏥': 'server' };

export default function Services() {
  const { services } = useContent();
  const goTo = useSectionNav();
  if (!services?.length) return null;
  return (
    <section id="services" className="s-section" aria-labelledby="services-title" data-field="0.5">
      <div className="s-container">
        <SectionHead id="services-title" eyebrow="Services" title={['What I can ', { em: 'build' }, ' for you']} subtitle="Four kinds of work I take on, each backed by a project on this page." />
        <ul className="s-services">
          {services.map((s, i) => (
            <li key={s.title} className="s-card s-service" data-reveal style={{ '--d': `${0.06 * i}s` }}>
              <div className="s-service__top">
                <span className="s-service__icon" aria-hidden="true"><Icon name={ICONS[s.emoji] || 'layers'} /></span>
                <span className="s-service__n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              </div>
              <h3>{s.title}</h3>
              <p className="s-body">{s.body}</p>
              <ul className="s-service__points">
                {s.points.map((pt) => <li key={pt}><Icon name="check" />{pt}</li>)}
              </ul>
              <a href="/#contact" className="s-service__go" onClick={(e) => goTo(e, 'contact')}>Start a project <span aria-hidden="true">→</span></a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
