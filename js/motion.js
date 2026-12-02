// Videos marked data-auto (Features page) load and play only while on screen, and never on their own when the
// device asks for reduced motion.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const loaded = new WeakSet();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target;
      if (!e.isIntersecting) { v.pause(); continue; }
      if (!loaded.has(v)) { loaded.add(v); v.preload = 'auto'; v.load(); }
      if (!still.matches) v.play().catch(() => {});
    }
  }, { rootMargin: '120px 0px' });
  document.querySelectorAll('video[data-auto]').forEach((v) => io.observe(v));
  still.addEventListener('change', () => { if (still.matches) document.querySelectorAll('video[data-auto]').forEach((v) => v.pause()); });
})();
