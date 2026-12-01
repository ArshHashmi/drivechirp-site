// The feature story: one phone stays pinned while the steps scroll past. The step nearest the reading line picks
// the phone's screen, and the phone turns a little toward each step. On wide screens the steps sit beside the
// phone (reading line: the middle of the screen); on phones they rise beneath it (reading line: low on the
// screen, where the text is). Transforms and opacity only, smoothed once per frame; reduced motion keeps the
// screen swaps and drops the movement.
(() => {
  const root = document.querySelector('[data-story]');
  if (!root) return;
  const device = root.querySelector('[data-story-device]');
  const screens = [...root.querySelectorAll('[data-story-screen]')];
  const steps = [...root.querySelectorAll('[data-story-step]')];
  const wide = matchMedia('(min-width: 861px)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let active = -1, ry = 0, rx = 0, ty = 0, raf = 0;

  function target() {
    const line = innerHeight * (wide.matches ? 0.5 : 0.8);
    let best = 0, bestD = Infinity;
    steps.forEach((s, i) => {
      // On phones the text sits at the bottom of each step, so follow the heading itself.
      const r = (wide.matches ? s : s.querySelector('h3')).getBoundingClientRect();
      const y = r.top + r.height / 2;
      const d = Math.abs(y - line);
      if (d < bestD) { bestD = d; best = i; }
    });
    const box = root.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, -box.top / Math.max(1, box.height - innerHeight)));
    return { i: best, p };
  }

  function tick() {
    raf = 0;
    const { i, p } = target();
    if (i !== active) {
      active = i;
      screens.forEach((s, k) => s.classList.toggle('is-on', k === i));
      steps.forEach((s, k) => s.classList.toggle('is-on', k === i));
    }
    if (still.matches) { device.style.transform = ''; return; }
    const amp = wide.matches ? 13 : 11;
    const goalY = (i % 2 ? 1 : -1) * amp + (p - 0.5) * 6;
    const goalX = wide.matches ? 7 - p * 4 : 5;
    const goalT = wide.matches ? (p - 0.5) * -24 : 0;
    ry += (goalY - ry) * 0.09; rx += (goalX - rx) * 0.09; ty += (goalT - ty) * 0.09;
    device.style.transform = `translateY(${ty.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    if (Math.abs(goalY - ry) > 0.05 || Math.abs(goalX - rx) > 0.05 || Math.abs(goalT - ty) > 0.2) raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  wide.addEventListener('change', kick);
  kick();
})();
