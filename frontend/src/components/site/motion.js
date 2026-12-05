import { useCallback, useEffect, useState } from 'react';

/*
 * Visitor control over the site's continuous motion (the turning profile ring, the blinking caret).
 * WCAG 2.2.2: anything that moves for more than five seconds needs a way to pause it,
 * not only the operating-system "reduce motion" setting. Stored per browser and
 * applied before first paint by public/theme-init.js (data-motion="off" on <html>).
 */
const KEY = 'portfolio-motion';

export function useMotionSetting() {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    setPaused(document.documentElement.getAttribute('data-motion') === 'off'); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);
  const toggle = useCallback(() => {
    setPaused((was) => {
      const next = !was;
      if (next) document.documentElement.setAttribute('data-motion', 'off');
      else document.documentElement.removeAttribute('data-motion');
      try { localStorage.setItem(KEY, next ? 'off' : 'on'); } catch { /* storage blocked */ }
      return next;
    });
  }, []);
  return { paused, toggle };
}
