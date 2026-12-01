// The feature story: one phone stays in view while the steps scroll past. The step nearest the middle of the
// screen picks the phone's screen, and the phone turns a little toward each step as you go. Transforms and opacity
// only, smoothed once per frame. Phones narrower than the two-column layout skip this (each step has its own
// phone there), and reduced motion keeps the screen swaps but drops the movement.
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
    const mid = innerHeight / 2;
    let best = 0, bestD = Infinity;
    steps.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - mid);
      if (d < bestD) { bestD = d; best = i; }
    });
    const box = root.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, -box.top / Math.max(1, box.height - innerHeight)));
    return { i: best, p };
  }

  function tick() {
    raf = 0;
    if (!wide.matches) return;
    const { i, p } = target();
    if (i !== active) {
      active = i;
      screens.forEach((s, k) => s.classList.toggle('is-on', k === i));
      steps.forEach((s, k) => s.classList.toggle('is-on', k === i));
    }
    if (still.matches) { device.style.transform = ''; return; }
    // Turn toward alternate sides step by step, with a slow drift through the whole section.
    const goalY = (i % 2 ? 1 : -1) * 13 + (p - 0.5) * 8;
    const goalX = 7 - p * 4;
    const goalT = (p - 0.5) * -30;
    ry += (goalY - ry) * 0.09; rx += (goalX - rx) * 0.09; ty += (goalT - ty) * 0.09;
    device.style.transform = `translateY(${ty.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    if (Math.abs(goalY - ry) > 0.05 || Math.abs(goalT - ty) > 0.2) raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  wide.addEventListener('change', kick);
  kick();
})();
