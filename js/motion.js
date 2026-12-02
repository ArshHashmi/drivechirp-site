// Motion for the home page. Transforms and opacity only, one requestAnimationFrame loop, and only while a moving
// part is on screen. Reduced motion: no idle drift or 3D moves; captions and clips still follow the scroll.
//  - Videos marked data-auto load and play only while visible.
//  - Hero: the phone tilts toward the pointer (fine pointers) and lays back as you scroll past it.
//  - Story: one phone on a pinned stage. Each feature has a camera pose; between features the phone holds, then
//    swings to the next pose while the caption crossfades and the clip changes. A slow idle turn keeps it alive.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 861px)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  // ── Videos ────────────────────────────────────────────────────────────────────────────────────────────────
  const loaded = new WeakSet();
  const load = (v) => { if (!loaded.has(v)) { loaded.add(v); v.preload = 'auto'; v.load(); } };
  const play = (v) => { load(v); if (!still.matches) v.play().catch(() => {}); };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) (e.isIntersecting ? play : (v) => v.pause())(e.target);
  }, { rootMargin: '120px 0px' });
  document.querySelectorAll('video[data-auto]').forEach((v) => io.observe(v));

  // ── Hero ──────────────────────────────────────────────────────────────────────────────────────────────────
  const hero = document.querySelector('[data-hero-device]');
  const heroStage = document.querySelector('.hero-stage');
  const H = { px: 0, py: 0, x: 0, y: 0, s: 0 };
  if (hero) {
    heroStage.addEventListener('pointermove', (e) => {
      if (!fine.matches) return;
      const r = heroStage.getBoundingClientRect();
      H.px = ((e.clientX - r.left) / r.width - 0.5) * 2;
      H.py = ((e.clientY - r.top) / r.height - 0.5) * 2;
      kick();
    });
    heroStage.addEventListener('pointerleave', () => { H.px = 0; H.py = 0; kick(); });
  }
  function heroFrame() {
    if (!hero) return false;
    const r = heroStage.getBoundingClientRect();
    const past = still.matches ? 0 : clamp(-r.top / Math.max(1, r.height), 0, 1);
    const tx = still.matches ? 0 : H.px, ty = still.matches ? 0 : H.py;
    H.x = lerp(H.x, tx, 0.08); H.y = lerp(H.y, ty, 0.08); H.s = lerp(H.s, past, 0.2);
    hero.style.transform = `rotateX(${(H.y * -6 + 8 + H.s * 16).toFixed(2)}deg) rotateY(${(H.x * 10).toFixed(2)}deg) translateY(${(H.s * 40).toFixed(1)}px)`;
    return Math.abs(H.x - tx) > 0.002 || Math.abs(H.y - ty) > 0.002 || Math.abs(H.s - past) > 0.002;
  }

  // ── Story ─────────────────────────────────────────────────────────────────────────────────────────────────
  const story = document.querySelector('[data-story]');
  const device = story?.querySelector('[data-story-device]');
  const clips = story ? [...story.querySelectorAll('[data-story-clip]')] : [];
  const caps = story ? [...story.querySelectorAll('[data-story-step]')] : [];
  const ticks = story ? [...story.querySelectorAll('[data-story-tick]')] : [];
  // Camera poses per feature: x/y as % of the phone's own size, s scale, rotations in degrees.
  const POSES = {
    wide: [
      { x: 0, y: 30, s: 1.5, rx: 18, ry: -12, rz: 0 },   // up close: only the top half shows
      { x: -2, y: 0, s: 1.0, rx: 6, ry: 26, rz: -4 },
      { x: 4, y: 16, s: 1.25, rx: 22, ry: -28, rz: 4 },
      { x: -4, y: -2, s: 0.96, rx: -4, ry: 32, rz: -6 },
      { x: 0, y: 26, s: 1.42, rx: 14, ry: 8, rz: 0 },
    ],
    narrow: [
      { x: 0, y: 6, s: 1.06, rx: 16, ry: -18, rz: 0 },
      { x: -6, y: 0, s: 0.92, rx: 6, ry: 24, rz: -4 },
      { x: 6, y: 10, s: 1.04, rx: 20, ry: -22, rz: 4 },
      { x: -3, y: 2, s: 0.94, rx: -2, ry: 28, rz: -5 },
      { x: 0, y: 8, s: 1.08, rx: 12, ry: 6, rz: 0 },
    ],
  };
  const P = { x: 0, y: 0, s: 1, rx: 0, ry: 0, rz: 0 };
  let active = -1, t0 = performance.now();

  function setActive(i) {
    active = i;
    clips.forEach((v, k) => {
      v.classList.toggle('is-on', k === i);
      if (k === i) { v.currentTime = 0; play(v); } else v.pause();
    });
    // Warm up the next clip so it's ready when its turn comes.
    if (clips[i + 1]) load(clips[i + 1]);
    caps.forEach((c, k) => c.classList.toggle('is-on', k === i));
    ticks.forEach((t, k) => t.classList.toggle('is-on', k <= i));
  }

  function storyFrame(now) {
    if (!story) return false;
    const r = story.getBoundingClientRect();
    if (r.bottom < -50 || r.top > innerHeight + 50) return false;
    const n = caps.length;
    const step = Math.max(1, (r.height - innerHeight) / n);
    const p = clamp(-r.top / step, 0, n - 1);
    const i = Math.round(p);
    if (i !== active) setActive(i);

    // Captions: hold near their step, slide and fade between steps.
    caps.forEach((c, k) => {
      const d = p - k;
      const o = 1 - smooth(clamp((Math.abs(d) - 0.18) / 0.32, 0, 1));
      c.style.opacity = o.toFixed(3);
      c.style.transform = `translateY(${(-d * 48).toFixed(1)}px)`;
      c.style.visibility = o < 0.01 ? 'hidden' : 'visible';
    });

    // Phone: hold each pose for the middle of its step, ease between them.
    const poses = wide.matches ? POSES.wide : POSES.narrow;
    const a = Math.floor(p), b = Math.min(n - 1, a + 1);
    const f = smooth(clamp((p - a - 0.22) / 0.56, 0, 1));
    const g = still.matches ? { x: 0, y: wide.matches ? 0 : 4, s: 1, rx: 0, ry: 0, rz: 0 } : {};
    if (!still.matches) for (const k of Object.keys(P)) g[k] = lerp(poses[a][k], poses[b][k], f);
    const k = still.matches ? 1 : 0.14;
    let moving = false;
    for (const key of Object.keys(P)) { P[key] = lerp(P[key], g[key], k); if (Math.abs(P[key] - g[key]) > 0.01) moving = true; }
    const tt = (now - t0) / 1000;
    const idle = still.matches ? { ry: 0, rx: 0, fy: 0 } : { ry: Math.sin(tt * 0.55) * 4, rx: Math.sin(tt * 0.41) * 1.6, fy: Math.sin(tt * 0.8) * 0.8 };
    device.style.transform =
      `translate3d(${P.x.toFixed(2)}%, ${(P.y + idle.fy).toFixed(2)}%, 0) scale(${P.s.toFixed(3)}) ` +
      `rotateX(${(P.rx + idle.rx).toFixed(2)}deg) rotateY(${(P.ry + idle.ry).toFixed(2)}deg) rotateZ(${P.rz.toFixed(2)}deg)`;
    return moving || !still.matches; // the idle turn keeps the loop running while the stage is on screen
  }

  // ── One loop ──────────────────────────────────────────────────────────────────────────────────────────────
  let raf = 0;
  function frame(now) {
    raf = 0;
    const a = heroFrame(), b = storyFrame(now);
    if (a || b) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  wide.addEventListener('change', kick);
  still.addEventListener('change', () => { document.querySelectorAll('video').forEach((v) => (still.matches ? v.pause() : null)); kick(); });
  if (story) document.documentElement.classList.add('has-story');
  kick();
})();
