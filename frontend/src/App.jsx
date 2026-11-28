import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import Landing from './pages/Landing';
import CaseStudy from './pages/CaseStudy';
import ErrorBoundary from './components/ErrorBoundary';

import { ContentProvider } from './data/site';

/*
 * Public site plus the Convex-backed admin at /admin (its own lazy chunk).
 *
 * The old template's auth, dashboard, admin and CMS pages (pages/auth,
 * pages/dashboard, pages/admin, context/AuthContext, supabase.js…) are DORMANT:
 * still in the repo, not routed. See docs/LEGACY.md.
 */
const Resume = lazy(() => import('./pages/Resume'));
const Admin = lazy(() => import('./admin/AdminApp'));
const NotFound = lazy(() => import('./pages/NotFound'));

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
