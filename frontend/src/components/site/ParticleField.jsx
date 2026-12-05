import { useEffect, useRef } from 'react';

/*
 * The site's signature background: a structured grid of glowing particles,
 * drawn on one viewport-sized canvas fixed behind the page.
 *
 * The grid lives in page coordinates, so it scrolls with the content and feels
 * continuous. Brightness comes from three things:
 *   - glow sources: elements marked data-glow="<radius>" (the hero portrait…),
 *   - section density: data-field="<0..1>" on sections (dense hero, calm text),
 *   - two slow sine waves travelling through the grid, so dots pulse, not flash.
 * On a fine pointer the field brightens and parts gently around the cursor.
 *
 * Cost control: only visible rows are drawn, ≤30 fps (≤20 on phones), DPR capped, fewer dots on
 * phones, paused when the tab is hidden, and a single still frame (redrawn on
 * scroll) when the visitor prefers reduced motion or pauses it on the page. No React state per frame.
 */

const PALETTE = {
  dark: { cols: ['#2f6bff', '#3b82f6', '#2aa9f5', '#22d3ee', '#2de2c4', '#34f0c8'], alpha: 1, floor: 0.16 },
  light: { cols: ['#2563eb', '#2563eb', '#1d7fd6', '#0e94b8', '#0b9488', '#0b8f7f'], alpha: 0.4, floor: 0.2 },
};
const NB = 6;

function docTop(el) {
  let y = 0;
  for (let n = el; n; n = n.offsetParent) y += n.offsetTop;
  return y;
}

export default function ParticleField() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(pointer: fine)');
    const st = { w: 0, h: 0, phone: false, sp: 24, zones: [], glows: [], raf: 0, last: 0, t: 0, px: -1e4, py: -1e4, pon: 0, ease: 0 };

    // Page geometry: section densities and glow sources, in page coordinates.
    const measure = () => {
      st.zones = [...document.querySelectorAll('[data-field]')].map((el) => {
        const y = docTop(el);
        return [y, y + el.offsetHeight, parseFloat(el.dataset.field) || 0];
      });
      st.glows = [...document.querySelectorAll('[data-glow]')].map((el) => {
        const y = docTop(el);
        let x = 0;
        for (let n = el; n; n = n.offsetParent) x += n.offsetLeft;
        const [r = 280, a = 0.9, hue = 0.6] = el.dataset.glow.split(',').map(Number);
        return { x: x + el.offsetWidth / 2, y: y + el.offsetHeight / 2, r: st.phone ? r * 0.65 : r, a, hue };
      });
    };

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      st.phone = w < 720;
      st.sp = st.phone ? 22 : 24;
      const dpr = Math.min(window.devicePixelRatio || 1, st.phone ? 1.25 : 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      st.w = w;
      st.h = h;
      measure();
    };

    const density = (y) => {
      for (const z of st.zones) if (y >= z[0] && y < z[1]) return z[2];
      return 0.3;
    };

    const draw = () => {
      const { w, h, sp } = st;
      const dark = document.documentElement.getAttribute('data-theme') !== 'light';
      const pal = dark ? PALETTE.dark : PALETTE.light;
      const scroll = window.scrollY;
      const t = st.t;
      ctx.clearRect(0, 0, w, h);
      st.ease += ((st.pon ? 1 : 0) - st.ease) * 0.12;
      const mr = 150;
      const mr2 = mr * mr;
      const buckets = [];
      for (let k = 0; k < NB; k++) buckets.push([]);

      // Two layers: the fine grid, and a sparser, larger, slightly parallaxed one.
      const layers = st.phone
        ? [{ sp, size: 2, a: 1, par: 0 }]
        : [{ sp, size: 2.1, a: 1, par: 0 }, { sp: sp * 2, size: 3, a: 0.5, par: 0.04, off: sp / 2 }];

      for (const L of layers) {
        const par = L.par * scroll;
        const y0 = Math.floor((scroll - par) / L.sp) * L.sp + L.sp / 2;
        for (let gy = y0; gy < scroll - par + h + L.sp; gy += L.sp) {
          const d = density(gy);
          if (d <= 0) continue;
          const sy = gy - scroll + par;
          for (let x = L.sp / 2 + (L.off || 0); x < w; x += L.sp) {
            const ex = Math.min(x, w - x) / (w * 0.14);
            const edge = ex >= 1 ? 1 : ex * ex * (3 - 2 * ex);
            let g = 0.16;
            let hue = x / w;
            let hw = 0;
            for (const q of st.glows) {
              const dx = x - q.x;
              const dy = gy - q.y;
              if (dy > q.r * 3 || dy < -q.r * 3) continue;
              const v = q.a * Math.exp(-(dx * dx + dy * dy) / (2 * q.r * q.r));
              g += v;
              hw += v;
              hue += v * q.hue * 2;
            }
            if (hw) hue = hue / (1 + hw * 2);
            let a = Math.min(1, g) * d * edge * L.a;
            if (a < 0.02) continue;
            // Organic travelling waves; speed drifts by region so areas breathe at different rates.
            const rs = 1 + 0.3 * Math.sin(gy * 0.0021 + x * 0.0007);
            const w1 = Math.sin(x * 0.011 + gy * 0.006 - t * 0.55 * rs);
            const w2 = Math.sin(x * 0.004 - gy * 0.009 + t * 0.32);
            const wave = 0.5 + 0.28 * w1 + 0.22 * w2;
            a *= (pal.floor + (1 - pal.floor) * wave) * pal.alpha;
            let px = x;
            let py = sy;
            if (st.ease > 0.01) {
              const dx = x - st.px;
              const dy = sy - st.py;
              const d2 = dx * dx + dy * dy;
              if (d2 < mr2) {
                const f = (1 - d2 / mr2) * st.ease;
                a += f * 0.5 * pal.alpha;
                const push = (f * 7) / Math.sqrt(d2 + 1);
                px += dx * push;
                py += dy * push;
              }
            }
            if (a < 0.025) continue;
            const s = L.size * (0.75 + 0.5 * Math.min(1, g) + 0.2 * wave);
            buckets[Math.min(NB - 1, Math.max(0, Math.floor(hue * NB)))].push(px, py, a > 1 ? 1 : a, s);
          }
        }
      }
      for (let k = 0; k < NB; k++) {
        const B = buckets[k];
        if (!B.length) continue;
        ctx.fillStyle = pal.cols[k];
        for (let i = 0; i < B.length; i += 4) {
          ctx.globalAlpha = B[i + 2];
          const s = B[i + 3];
          ctx.fillRect(B[i] - s / 2, B[i + 1] - s / 2, s, s);
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (ts) => {
      st.raf = requestAnimationFrame(loop);
      // ~30 fps on desktop, ~20 on phones: the waves are slow, so this is invisible.
      if (ts - st.last < (st.phone ? 50 : 33)) return;
      st.t += Math.min(ts - st.last, 100) / 1000;
      st.last = ts;
      draw();
    };
    const still = () => reduce.matches || document.documentElement.getAttribute('data-motion') === 'off';
    const start = () => {
      if (st.raf || document.hidden) return;
      if (still()) {
        draw();
        return;
      }
      st.last = performance.now();
      st.raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(st.raf);
      st.raf = 0;
    };

    // With reduced motion there is no loop, so redraw the still field on scroll.
    let scrollRaf = 0;
    const onScroll = () => {
      if (st.raf || scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        draw();
      });
    };
    const onMove = (e) => {
      if (!fine.matches) return;
      st.px = e.clientX;
      st.py = e.clientY;
      st.pon = 1;
    };
    const onLeave = () => {
      st.pon = 0;
    };
    const onVis = () => (document.hidden ? stop() : start());
    const onMotion = () => {
      stop();
      start();
    };
    let rt = 0;
    const onResize = () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        resize();
        if (!st.raf) draw();
      }, 120);
    };
    // Content (live Convex updates, fonts, images) can shift sections: re-measure.
    const ro = 'ResizeObserver' in window ? new ResizeObserver(onResize) : null;
    ro?.observe(document.body);
    // Theme switches repaint at once; the visitor's pause/play switch stops or restarts the loop.
    const mo = new MutationObserver((recs) => {
      if (recs.some((r) => r.attributeName === 'data-motion')) onMotion();
      else if (!st.raf) draw();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-motion'] });

    resize();
    start();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', onVis);
    reduce.addEventListener?.('change', onMotion);

    return () => {
      stop();
      cancelAnimationFrame(scrollRaf);
      clearTimeout(rt);
      ro?.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVis);
      reduce.removeEventListener?.('change', onMotion);
    };
  }, []);

  return <canvas ref={ref} className="s-particles" aria-hidden="true" />;
}
