/* Server entry used only at build time to pre-render public pages to HTML. */
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import Landing from './pages/Landing';
import CaseStudy from './pages/CaseStudy';
import Resume from './pages/Resume';
import Privacy from './pages/Privacy';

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
        </Routes>
      </ThemeProvider>
    </StaticRouter>,
  );
}
