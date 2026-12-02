// The home page's opening: one pinned stage that starts as the hero (the phone, whole, with the drive) and, as you
// scroll, becomes the feature showcase: the headline gives way to each feature's caption, the same phone swings
// into a new pose and its screen switches to that feature's recording. Transforms and opacity only, one
// requestAnimationFrame loop that runs only while the stage is on screen. Reduced motion: no 3D moves or idle
// drift; captions and clips still follow the scroll. Without JavaScript it's a plain hero with the drive.
(() => {
  const root = document.querySelector('[data-theater]');
  if (!root) return;
  const device = root.querySelector('[data-device]');
  const clips = [...root.querySelectorAll('[data-clip]')];
  const heroCopy = root.querySelector('[data-hero-copy]');
  const caps = [...root.querySelectorAll('[data-cap]')];
  const hud = root.querySelector('[data-hud]');
  const bg = root.querySelector('.theater-bg');
  const fade = root.querySelector('[data-fade]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 861px)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  document.documentElement.classList.add('has-theater');

  // Pose 0 is the hero; 1–5 are the features. The phone stays whole: only angles change, scale stays near 1.
  const POSES = {
    wide: [
      { y: 22, s: 1.38, rx: 4, ry: -10, rz: 0 },   // the hero: up close, only the top half shows
      { y: 0, s: 1, rx: 10, ry: 20, rz: -2 },
      { y: 0, s: 0.98, rx: 12, ry: -22, rz: 2 },
      { y: 0, s: 1, rx: 4, ry: 24, rz: -3 },
      { y: 0, s: 0.98, rx: 12, ry: -18, rz: 2 },
      { y: 0, s: 1, rx: 8, ry: 14, rz: 0 },
    ],
    narrow: [
      { y: 14, s: 1.1, rx: 4, ry: -6, rz: 0 },
      { y: 0, s: 1, rx: 8, ry: 14, rz: -2 },
      { y: 0, s: 0.98, rx: 10, ry: -16, rz: 2 },
      { y: 0, s: 1, rx: 4, ry: 16, rz: -2 },
      { y: 0, s: 0.98, rx: 10, ry: -12, rz: 2 },
      { y: 0, s: 1, rx: 6, ry: 10, rz: 0 },
    ],
  };
  const P = { y: 22, s: 1.38, rx: 4, ry: -10, rz: 0 };
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  let active = -1, raf = 0, visible = true;
  const t0 = performance.now();

  const loaded = new WeakSet();
  const load = (v) => {
    if (loaded.has(v)) return;
    loaded.add(v);
    if (v.dataset.poster) v.poster = v.dataset.poster;
    if (v.preload === 'none') { v.preload = 'auto'; v.load(); }
  };
  const posterOnly = (v) => { if (v && v.dataset.poster && !v.poster) v.poster = v.dataset.poster; };
  function setActive(i) {
    active = i;
    clips.forEach((v, k) => {
      v.classList.toggle('is-on', k === i);
      if (k === i) { load(v); if (k) v.currentTime = 0; if (!still.matches) v.play().catch(() => {}); } else v.pause();
    });
    posterOnly(clips[i + 1]);
  }

  function frame(now) {
    raf = 0;
    const r = root.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) { visible = false; clips.forEach((v) => v.pause()); active = -1; return; }
    visible = true;
    const n = caps.length; // features; the hero is step 0
    const step = Math.max(1, (r.height - innerHeight) / n);
    const p = clamp(-r.top / step, 0, n);
    // Leave the drive a little early, before the phone pulls back far enough to show its lower half.
    const i = p < 0.35 ? 0 : Math.max(1, Math.round(p));
    if (i !== active) setActive(i);

    // Copy: hero at step 0, caption k at step k. Each holds near its step and slides/fades between.
    const [hold, ramp] = wide.matches ? [0.16, 0.32] : [0.26, 0.22];
    const vis = (d) => 1 - smooth(clamp((Math.abs(d) - hold) / ramp, 0, 1));
    const place = (el, d) => {
      const o = vis(d);
      el.style.opacity = o.toFixed(3);
      el.style.transform = `translate3d(0, ${(-d * 56).toFixed(1)}px, 0)`;
      el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
    };
    place(heroCopy, p);
    caps.forEach((c, k) => place(c, p - (k + 1)));
    const heroness = 1 - smooth(clamp(p / 0.7, 0, 1));
    hud.style.opacity = heroness.toFixed(3);
    bg.style.opacity = (0.35 + 0.65 * heroness).toFixed(3);
    fade.style.opacity = heroness.toFixed(3);

    // Phone: hold each pose through the middle of its step, swing between them.
    const poses = wide.matches ? POSES.wide : POSES.narrow;
    const a = Math.floor(p), b = Math.min(n, a + 1);
    const f = wide.matches ? smooth(clamp((p - a - 0.2) / 0.6, 0, 1)) : smooth(clamp((p - a - 0.3) / 0.4, 0, 1));
    // Start loading the next clip once the visitor heads toward it.
    if (p - i > 0.12 && clips[i + 1]) load(clips[i + 1]);
    let moving = false;
    for (const k of Object.keys(P)) {
      // Reduced motion: no angles, but the hero still shows the top half and the features the whole phone.
      const goal = still.matches && k.startsWith('r') ? 0 : lerp(poses[a][k], poses[b][k], f);
      P[k] = lerp(P[k], goal, still.matches ? 1 : 0.12);
      if (Math.abs(P[k] - goal) > 0.01) moving = true;
    }
    // Pointer tilt (hero only, fine pointers) and a slow idle turn.
    const tilt = fine.matches && !still.matches ? heroness : 0;
    ptr.sx = lerp(ptr.sx, ptr.x * tilt, 0.08); ptr.sy = lerp(ptr.sy, ptr.y * tilt, 0.08);
    const tt = (now - t0) / 1000;
    const idleY = still.matches ? 0 : Math.sin(tt * 0.5) * 3.5, idleX = still.matches ? 0 : Math.sin(tt * 0.37) * 1.5;
    const float = still.matches ? 0 : Math.sin(tt * 0.8) * 0.6;
    device.style.transform =
      `translate3d(0, ${(P.y + float).toFixed(2)}%, 0) scale(${P.s.toFixed(3)}) ` +
      `rotateX(${(P.rx + idleX - ptr.sy * 6).toFixed(2)}deg) rotateY(${(P.ry + idleY + ptr.sx * 10).toFixed(2)}deg) rotateZ(${P.rz.toFixed(2)}deg)`;
    if (moving || !still.matches) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

  // Phones: when a scroll comes to rest between two features, glide to the nearer one in the direction you were
  // going, so the caption is always readable. Never while a finger is down; instant with reduced motion.
  let touching = false, lastY = scrollY, dir = 0, settleTimer = 0;
  function settle() {
    if (wide.matches || touching) return;
    const r = root.getBoundingClientRect();
    const n = caps.length;
    const step = Math.max(1, (r.height - innerHeight) / n);
    const p = -r.top / step;
    if (p <= 0.02 || p >= n - 0.02) return;
    let target = dir > 0 ? Math.ceil(p - 0.18) : dir < 0 ? Math.floor(p + 0.18) : Math.round(p);
    target = clamp(target, 0, n);
    const top = Math.round(scrollY + r.top + target * step);
    if (Math.abs(scrollY - top) > 3) window.scrollTo({ top, behavior: still.matches ? 'auto' : 'smooth' });
  }
  addEventListener('touchstart', () => { touching = true; }, { passive: true });
  addEventListener('touchend', () => { touching = false; clearTimeout(settleTimer); settleTimer = setTimeout(settle, 160); }, { passive: true });
  addEventListener('scroll', () => {
    const y = scrollY;
    if (y !== lastY) dir = Math.sign(y - lastY);
    lastY = y;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 160);
  }, { passive: true });

  root.addEventListener('pointermove', (e) => {
    const r = root.querySelector('.theater-stage').getBoundingClientRect();
    ptr.x = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
    ptr.y = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1);
    kick();
  });
  root.addEventListener('pointerleave', () => { ptr.x = 0; ptr.y = 0; });
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  wide.addEventListener('change', kick);
  still.addEventListener('change', () => { if (still.matches) clips.forEach((v) => v.pause()); active = -1; kick(); });
  kick();
})();
