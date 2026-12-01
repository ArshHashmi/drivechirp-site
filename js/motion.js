// Motion for the home page, all transforms and opacity, smoothed once per frame:
//  - videos play only while on screen (and never on their own with reduced motion);
//  - the hero phone turns toward the pointer (fine pointers only) and settles back as you scroll;
//  - wide screens: one pinned phone swaps clips as the story steps pass, with a progress rail;
//  - phones: each step's phone swings into place in 3D as it reaches the middle of the screen.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 861px)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const lerp = (a, b, t) => a + (b - a) * t;

  // ── Videos: load and play when visible, pause when not ────────────────────────────────────────────────────
  const seen = new WeakSet();
  const playIfAllowed = (v) => { if (!still.matches && !v.dataset.held) v.play().catch(() => {}); };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting) {
        if (!seen.has(v)) { seen.add(v); v.preload = 'auto'; v.load(); }
        playIfAllowed(v);
      } else v.pause();
    }
  }, { rootMargin: '120px 0px' });
  document.querySelectorAll('video[data-auto]').forEach((v) => io.observe(v));
  still.addEventListener('change', () => document.querySelectorAll('video[data-auto]').forEach((v) => (still.matches ? v.pause() : playIfAllowed(v))));

  // ── Hero phone: pointer tilt + scroll settle ───────────────────────────────────────────────────────────────
  const hero = document.querySelector('[data-hero-device]');
  const heroStage = document.querySelector('.hero-stage');
  let px = 0, py = 0, hx = 0, hy = 0, hs = 0, heroRaf = 0;
  function heroTick() {
    heroRaf = 0;
    const r = heroStage.getBoundingClientRect();
    const out = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height))); // 0 at rest → 1 scrolled past
    const ty = still.matches ? 0 : out;
    hx = lerp(hx, still.matches ? 0 : px, 0.08);
    hy = lerp(hy, still.matches ? 0 : py, 0.08);
    hs = lerp(hs, ty, 0.2);
    hero.style.transform = `rotateX(${(hy * -7 + hs * 14).toFixed(2)}deg) rotateY(${(hx * 11).toFixed(2)}deg) scale(${(1 - hs * 0.08).toFixed(3)})`;
    if (Math.abs(hx - px) > 0.002 || Math.abs(hy - py) > 0.002 || Math.abs(hs - ty) > 0.002) heroRaf = requestAnimationFrame(heroTick);
  }
  const heroKick = () => { if (hero && !heroRaf) heroRaf = requestAnimationFrame(heroTick); };
  if (hero) {
    heroStage.addEventListener('pointermove', (e) => {
      if (!fine.matches) return;
      const r = heroStage.getBoundingClientRect();
      px = ((e.clientX - r.left) / r.width - 0.5) * 2;
      py = ((e.clientY - r.top) / r.height - 0.5) * 2;
      heroKick();
    });
    heroStage.addEventListener('pointerleave', () => { px = 0; py = 0; heroKick(); });
  }

  // ── Story ───────────────────────────────────────────────────────────────────────────────────────────────
  const story = document.querySelector('[data-story]');
  const device = story && story.querySelector('[data-story-device]');
  const clips = story ? [...story.querySelectorAll('[data-story-clip]')] : [];
  const steps = story ? [...story.querySelectorAll('[data-story-step]')] : [];
  const ticks = story ? [...story.querySelectorAll('[data-story-tick]')] : [];
  const stepDevices = steps.map((s) => s.querySelector('.device'));
  let active = -1, ry = 0, rx = 0, storyRaf = 0;
  const sm = stepDevices.map(() => ({ r: 22, s: 0.86, o: 0 }));

  function activate(i) {
    active = i;
    clips.forEach((v, k) => {
      const on = k === i;
      v.classList.toggle('is-on', on);
      v.dataset.held = on ? '' : '1';
      if (on) { if (!seen.has(v)) { seen.add(v); v.preload = 'auto'; v.load(); } v.currentTime = 0; playIfAllowed(v); } else v.pause();
    });
    steps.forEach((s, k) => s.classList.toggle('is-on', k === i));
    ticks.forEach((t, k) => t.classList.toggle('is-on', k <= i));
  }

  function storyTick() {
    storyRaf = 0;
    let more = false;
    if (wide.matches) {
      const mid = innerHeight / 2;
      let best = 0, bestD = Infinity;
      steps.forEach((s, i) => { const r = s.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - mid); if (d < bestD) { bestD = d; best = i; } });
      if (best !== active) activate(best);
      if (still.matches) device.style.transform = '';
      else {
        const goalY = (best % 2 ? 1 : -1) * 14, goalX = 6;
        ry = lerp(ry, goalY, 0.08); rx = lerp(rx, goalX, 0.08);
        device.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
        more = Math.abs(goalY - ry) > 0.05;
      }
    } else {
      stepDevices.forEach((d, i) => {
        const r = d.getBoundingClientRect();
        const t = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight)); // -1 above … 1 below
        const g = still.matches ? { r: 0, s: 1, o: 1 } : { r: t * 26, s: 1 - Math.min(0.14, Math.abs(t) * 0.2), o: 1 - Math.min(0.75, Math.max(0, Math.abs(t) - 0.15) * 1.4) };
        const m = sm[i];
        m.r = lerp(m.r, g.r, 0.18); m.s = lerp(m.s, g.s, 0.18); m.o = lerp(m.o, g.o, 0.18);
        d.style.transform = `rotateX(${m.r.toFixed(2)}deg) rotateY(${(m.r * (i % 2 ? -0.35 : 0.35)).toFixed(2)}deg) scale(${m.s.toFixed(3)})`;
        d.style.opacity = m.o.toFixed(3);
        if (Math.abs(m.r - g.r) > 0.05 || Math.abs(m.o - g.o) > 0.004) more = true;
      });
    }
    if (more) storyRaf = requestAnimationFrame(storyTick);
  }
  const storyKick = () => { if (story && !storyRaf) storyRaf = requestAnimationFrame(storyTick); };
  if (story) {
    wide.addEventListener('change', () => {
      stepDevices.forEach((d) => { d.style.transform = ''; d.style.opacity = ''; });
      if (!wide.matches) clips.forEach((v) => v.pause());
      active = -1; storyKick();
    });
  }

  addEventListener('scroll', () => { heroKick(); storyKick(); }, { passive: true });
  addEventListener('resize', () => { heroKick(); storyKick(); });
  heroKick(); storyKick();
})();
