import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';
import '../../styles/site.css';
import { useTheme } from '../../context/ThemeContext';
import SiteNav from './SiteNav';
import SiteFooter from './SiteFooter';
import ParticleField from './ParticleField';

export default function SiteLayout({ children }) {
  const { theme, toggleTheme } = useTheme();
  const barRef = useRef(null);
  const [showTop, setShowTop] = useState(false);
  const topShown = useRef(false);

  // Thin scroll-progress line.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
      // Back-to-top appears after the first screen; state changes only at the threshold.
      const past = window.scrollY > window.innerHeight * 0.9;
      if (past !== topShown.current) {
        topShown.current = past;
        setShowTop(past);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="site" id="top">
      <ParticleField />
      <div ref={barRef} className="s-progress" aria-hidden="true" />
      <a href="#main" className="s-skip">Skip to content</a>
      <SiteNav theme={theme} toggleTheme={toggleTheme} />
      <main id="main" tabIndex={-1} style={{ outline: 'none' }}>
        {children}
      </main>
      <SiteFooter />
      <button
        type="button"
        className={`s-totop${showTop ? ' is-on' : ''}`}
        aria-label="Back to top"
        tabIndex={showTop ? 0 : -1}
        aria-hidden={!showTop}
        onClick={() => {
          const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
          document.getElementById('main')?.focus({ preventScroll: true });
        }}
      >
        <Icon name="arrowDown" />
      </button>
    </div>
  );
}
