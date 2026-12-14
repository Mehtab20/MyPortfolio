import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import Landing from './pages/Landing';
import CaseStudy from './pages/CaseStudy';
import ErrorBoundary from './components/ErrorBoundary';

import { ContentProvider } from './data/site';

/* Public site plus the admin (Neon Postgres behind /api/admin) at /admin (its own lazy chunk). */
const Resume = lazy(() => import('./pages/Resume'));
const Admin = lazy(() => import('./admin/AdminApp'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Projects = lazy(() => import('./pages/Projects'));
const ServicesPage = lazy(() => import('./pages/ServicesPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ContentProvider>
        <BrowserRouter>
          <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/work/:slug" element={<CaseStudy />} />
              <Route path="/resume" element={<Resume />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/admin/*" element={<Admin />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        </ContentProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
