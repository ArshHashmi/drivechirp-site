// The music section: a playlist keeps playing; every few seconds a friend talks and the music dips by the amount
// picked in "Lower music" (the app's own setting: A little, More, Most), then comes back. Runs only while on screen;
// with reduced motion it shows one still moment, mid-sentence.
(() => {
  const root = document.querySelector('[data-music]');
  if (!root) return;
  const bars = [...root.querySelectorAll('.eq i')];
  const voice = root.querySelector('.np-voice');
  const vbars = [...root.querySelectorAll('.np-voice i')];
  const fill = root.querySelector('.lvl-fill');
  const val = root.querySelector('.lvl-val');
  const control = document.querySelector('[data-duck-control]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const LOOP = 7, TALK_FROM = 2.4, TALK_TO = 5.2;
  let depth = 0.35, level = 1, t = 0, last = 0, running = false;

  control?.addEventListener('change', (e) => {
    depth = +e.target.value;
    if (still.matches) draw(true);
  });

  // A steady, musical-looking spectrum: a few slow sines per bar, never random noise.
  const seeds = bars.map((_, i) => [0.9 + (i % 5) * 0.37, 1.7 + (i % 3) * 0.61, i * 0.83]);
  function draw(talking) {
    bars.forEach((b, i) => {
      const [a, c, ph] = seeds[i];
      const shape = 0.55 + 0.45 * Math.sin((i / bars.length) * Math.PI); // fuller in the middle
      const h = shape * (0.45 + 0.3 * Math.sin(t * a + ph) + 0.25 * Math.sin(t * c * 1.3 + ph * 2)) * level;
      b.style.transform = `scaleY(${Math.max(0.04, h).toFixed(3)})`;
    });
    vbars.forEach((b, i) => { b.style.transform = `scaleY(${talking ? (0.35 + 0.65 * Math.abs(Math.sin(t * 7 + i * 1.3))).toFixed(3) : 0.15})`; });
    voice.classList.toggle('is-on', talking);
    fill.style.transform = `scaleX(${level.toFixed(3)})`;
    val.textContent = `${Math.round(level * 100)}%`;
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; t += dt;
    const s = t % LOOP, talking = s > TALK_FROM && s < TALK_TO;
    level += ((talking ? depth : 1) - level) * Math.min(1, dt * 5);
    draw(talking);
    requestAnimationFrame(frame);
  }
  const start = () => { if (!running && !still.matches) { running = true; last = 0; requestAnimationFrame(frame); } };
  const stop = () => { running = false; };
  function renderStill() { t = 3; level = depth; draw(true); }

  new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop())).observe(root);
  still.addEventListener('change', () => (still.matches ? (stop(), renderStill()) : start()));
  if (still.matches) renderStill(); else draw(false);
})();
