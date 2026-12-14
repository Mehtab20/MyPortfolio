import { useState } from 'react';
import { Link } from 'react-router-dom';
import SiteLayout from '../components/site/SiteLayout';
import { ProjectCard } from '../components/site/Work';
import { useReveal, usePageMeta } from '../components/site/hooks';
import { useContent } from '../data/site';

/* Every project, filterable by technology. Filters come from the projects themselves. */
export default function Projects() {
  const { work, profile } = useContent();
  const [tech, setTech] = useState('all');
  usePageMeta({
    title: `Projects — ${profile.name}`,
    description: `All projects by ${profile.name}, with their status, technologies and case studies.`,
    path: '/projects',
  });
  useReveal([tech]);
  // Technologies used in two or more projects make useful filters; one-offs would only add noise.
  const counts = {};
  work.forEach((p) => (p.stack || []).forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
  const techs = Object.keys(counts).filter((t) => counts[t] > 1).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  const list = tech === 'all' ? work : work.filter((p) => p.stack?.includes(tech));
  return (
    <SiteLayout>
      <section className="s-section s-page" aria-labelledby="projects-title">
        <div className="s-container">
          <header className="s-head">
            <p className="s-eyebrow">Projects</p>
            <h1 id="projects-title" className="s-display">All <em>projects</em></h1>
            <p>Each one shows where it stands today. Case studies separate what’s built from what’s planned.</p>
          </header>
          {techs.length > 0 && (
            <div className="s-filter s-filter--wrap" role="group" aria-label="Filter by technology">
              {['all', ...techs].map((t) => (
                <button key={t} type="button" aria-pressed={tech === t} onClick={() => setTech(t)}>{t === 'all' ? `All (${work.length})` : t}</button>
              ))}
            </div>
          )}
          <p className="s-sr" role="status">{list.length} {list.length === 1 ? 'project' : 'projects'} shown</p>
          <div className="s-projects">
            {list.map((p, i) => <ProjectCard key={p.slug} p={p} i={i} />)}
          </div>
          <p className="s-page__next">Hiring or have a project in mind? <Link to="/?inquiry=employment#contact">Talk about a role</Link> or <Link to="/?inquiry=freelance#contact">start a project</Link>.</p>
        </div>
      </section>
    </SiteLayout>
  );
}
