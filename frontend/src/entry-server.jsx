/* Server entry used only at build time to pre-render public pages to HTML. */
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import Landing from './pages/Landing';
import CaseStudy from './pages/CaseStudy';
import Resume from './pages/Resume';
import Privacy from './pages/Privacy';
import Projects from './pages/Projects';
import ServicesPage from './pages/ServicesPage';
import AboutPage from './pages/AboutPage';

export { pageMeta, prerenderRoutes, llmsTxt, sitemapXml, SITE_URL } from './seo';

export function render(url) {
  return renderToString(
    <StaticRouter location={url}>
      <ThemeProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/work/:slug" element={<CaseStudy />} />
          <Route path="/resume" element={<Resume />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/about" element={<AboutPage />} />
        </Routes>
      </ThemeProvider>
    </StaticRouter>,
  );
}
