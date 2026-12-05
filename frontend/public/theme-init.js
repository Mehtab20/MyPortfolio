// Runs before first paint: apply the saved theme, else follow the OS setting.
(function () {
  var d = document.documentElement;
  d.classList.add('js');
  var t = null;
  try { t = localStorage.getItem('portfolio-theme'); } catch { /* storage blocked: fall back to the OS setting */ }
  if (t !== 'light' && t !== 'dark') {
    t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  d.setAttribute('data-theme', t);
  try { if (localStorage.getItem('portfolio-motion') === 'off') d.setAttribute('data-motion', 'off'); } catch { /* storage blocked: keep motion on */ }
})();
