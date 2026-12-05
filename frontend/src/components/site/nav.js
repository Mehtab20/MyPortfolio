import { useLocation, useNavigate } from 'react-router-dom';

/** 'smooth' unless the visitor asked for less motion (OS setting or the footer Pause control). */
export function scrollBehavior() {
  if (typeof window === 'undefined') return 'auto';
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
  return reduce ? 'auto' : 'smooth';
}

export const RESUME_PDF = '/resume.pdf';
export const PDF_NAME = 'Mehtab-Akbar-Resume.pdf';

export const NAV_ITEMS = [
  { id: 'about', label: 'About', icon: 'userCircle' },
  { id: 'work', label: 'Work', icon: 'folder' },
  { id: 'experience', label: 'Experience', icon: 'briefcase' },
  { id: 'services', label: 'Services', icon: 'layers' },
  { id: 'contact', label: 'Contact', icon: 'mail' },
];

/** Scroll to a section on the landing page, or navigate there from another page. */
export function useSectionNav() {
  const location = useLocation();
  const navigate = useNavigate();
  return (e, id) => {
    e?.preventDefault();
    if (location.pathname === '/') {
      if (id === 'top') window.scrollTo({ top: 0, behavior: scrollBehavior() });
      else document.getElementById(id)?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
      window.history.replaceState(null, '', id === 'top' ? '/' : `#${id}`);
    } else {
      navigate(id === 'top' ? '/' : `/#${id}`);
    }
  };
}
