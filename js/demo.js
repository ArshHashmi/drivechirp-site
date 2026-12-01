// The hero's live demo: Chirp's map screen, rebuilt at the app's own layout (440 × 956 points) and run on a loop:
// invisible → Go live → your talk radius opens → nearby drivers' tags appear → someone talks. The map is drawn
// on a canvas in the app's Midnight style; everything else is real text and shapes. Pauses off screen, and shows
// one still frame (live, with a driver talking) when reduced motion is on.
(() => {
  const root = document.querySelector('[data-demo]');
  if (!root) return;
  const screen = root.querySelector('.demo');
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const W = 440, H = 956; // the app's screen, in points
  const YOU = { x: 220, y: 522 };

  const C = { ground: '#1d2838', block: '#223044', minor: '#2b3b52', major: '#33465f', water: '#17404a', park: '#1b3b33', label: '#5f6f86', brand: '#3ddc97', talk: '#ff4d5e' };
  const RADIUS = 165; // points on screen
  const SPEED = 46; // map points per second
  const BLOCK = 74;
  const HWY = 54;
  const PAINT = ['#e5484d', '#4c8dff', '#e9e9e9', '#a37dff', '#ff9a3d', '#9aa5b1', '#57c7e3', '#f2c94c'];
  const NAMES = ['Mia', 'Jay', 'Lee', 'Sam', 'Nico', 'Ava', 'Theo', 'Kai', 'Zoe', 'Omar'];

  // Cars relative to you: x is the lane, y the offset ahead (-) or behind (+). One speed per lane, so no overlaps.
  const lanes = [
    { x: 11, rel: 0 }, { x: 33, rel: -7 }, { x: -11, rel: 95 }, { x: -33, rel: 105 }, { x: 226, rel: -40 }, { x: -230, rel: 70 },
  ];
  const cars = [
    [1, -118], [1, 172], [0, -230], [0, 108], [2, -320], [2, 40], [3, -120], [3, 300], [4, -260], [5, 120],
  ].map(([l, y], i) => ({ lane: lanes[l], y, color: PAINT[i % PAINT.length], name: NAMES[i], tag: 0, near: false }));

  let t = 0, mapY = 0, live = 0, liveTarget = 0, talker = null, talkUntil = 0, nextTalk = 0, dpr = 1;
  const pill = root.querySelector('[data-pill]');
  const go = root.querySelector('[data-go]');

  function size() {
    const scale = screen.parentElement.clientWidth / W;
    screen.style.transform = `scale(${scale})`;
    dpr = Math.min((devicePixelRatio || 1) * scale, 2.5);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }

  // The loop: 0–3.2 s invisible, Go live at 3.2 s, live until 13 s, then back to invisible.
  const LOOP = 14;
  function script(time) {
    const s = time % LOOP;
    go.classList.toggle('is-pressed', s > 3.0 && s < 3.35);
    liveTarget = s > 3.3 && s < 13 ? 1 : 0;
    pill.classList.toggle('is-hidden', liveTarget === 1);
  }

  function step(dt) {
    t += dt;
    mapY -= SPEED * dt;
    live += (liveTarget - live) * Math.min(1, dt * 4);
    for (const c of cars) {
      c.y += c.lane.rel * dt;
      if (c.y < -620) c.y += 1240;
      if (c.y > 620) c.y -= 1240;
      c.near = live > 0.6 && Math.hypot(c.lane.x, c.y) < RADIUS * live;
      c.tag += ((c.near ? 1 : 0) - c.tag) * Math.min(1, dt * 6);
    }
    if (talker && (t > talkUntil || !talker.near)) { talker = null; nextTalk = t + 0.8; }
    if (!talker && t > nextTalk && live > 0.9) {
      const pool = cars.filter((c) => c.near && Math.abs(c.y) < RADIUS * 0.85);
      if (pool.length) { talker = pool[(Math.random() * pool.length) | 0]; talkUntil = t + 2.4; }
    }
  }

  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

  function drawMap() {
    ctx.fillStyle = C.ground; ctx.fillRect(0, 0, W, H);
    const oy = ((mapY % BLOCK) + BLOCK) % BLOCK; // scroll offset within a block
    const row0 = Math.floor(mapY / BLOCK);
    for (let r = -2; r < H / BLOCK + 2; r++) {
      for (let c = -1; c < W / BLOCK + 1; c++) {
        const x = YOU.x + HWY + 6 + c * BLOCK - BLOCK * 3, y = r * BLOCK - oy;
        if (x + BLOCK > YOU.x - HWY && x < YOU.x + HWY) continue;
        ctx.fillStyle = hash(c, r + row0) < 0.07 ? C.park : C.block;
        rr(x + 4, y + 4, BLOCK - 8, BLOCK - 8, 3); ctx.fill();
      }
    }
    // Water every so often.
    const wy = ((-mapY % 1500) + 1500) % 1500 - 200;
    ctx.fillStyle = C.water;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, wy + Math.sin(x / 70) * 12);
    for (let x = W; x >= 0; x -= 20) ctx.lineTo(x, wy + 90 + Math.sin(x / 90 + 1) * 10);
    ctx.fill();
    // Side avenues and the highway.
    ctx.fillStyle = C.major;
    for (const x of [YOU.x - 230, YOU.x + 226]) ctx.fillRect(x - 12, 0, 24, H);
    ctx.fillRect(YOU.x - HWY, 0, HWY * 2, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1.5; ctx.setLineDash([12, 14]); ctx.lineDashOffset = mapY % 26;
    ctx.beginPath(); for (const x of [-22, 22]) { ctx.moveTo(YOU.x + x, 0); ctx.lineTo(YOU.x + x, H); } ctx.stroke();
    ctx.setLineDash([]); ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.moveTo(YOU.x, 0); ctx.lineTo(YOU.x, H); ctx.stroke();
    // Street names.
    ctx.fillStyle = C.label; ctx.font = '600 10px Figtree, sans-serif'; ctx.textAlign = 'center';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px';
    const names = ['BURBANK AVE', 'MAPLE ST', 'HARBOR AVE', 'ELM ST', 'LINCOLN AVE'];
    for (let r = -1; r < H / BLOCK + 1; r++) {
      const n = r + row0; if (((n % 3) + 3) % 3) continue;
      ctx.fillText(names[((n % 5) + 5) % 5], YOU.x + (n % 2 ? 120 : -122), r * BLOCK - oy + 3);
    }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }

  function drawCar(color, x, y, flip, alpha) {
    const L = 30, w = 15;
    ctx.save(); ctx.translate(x, y); if (flip) ctx.rotate(Math.PI); ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    ctx.fillStyle = color; rr(-w / 2, -L / 2, w, L, 5); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(10,14,20,0.8)'; rr(-w * 0.36, -L * 0.24, w * 0.72, L * 0.2, 2); ctx.fill(); rr(-w * 0.34, L * 0.18, w * 0.68, L * 0.13, 2); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.fillRect(-w * 0.38, -L / 2 + 1, w * 0.2, 1.5); ctx.fillRect(w * 0.18, -L / 2 + 1, w * 0.2, 1.5);
    ctx.restore();
  }

  function tag(text, x, y, alpha, talking, mine) {
    if (alpha < 0.02) return;
    ctx.save(); ctx.globalAlpha = alpha; ctx.font = '600 12px Figtree, sans-serif'; ctx.textBaseline = 'middle';
    const bars = talking ? 15 : 0, tw = ctx.measureText(text).width + bars + 18, th = 22, tx = x - tw / 2, ty = y - th;
    ctx.fillStyle = mine ? C.brand : 'rgba(14,14,14,0.9)'; rr(tx, ty, tw, th, 11); ctx.fill();
    if (talking) { ctx.fillStyle = C.talk; for (let i = 0; i < 3; i++) { const bh = 4 + Math.abs(Math.sin(t * 9 + i * 1.7)) * 7; rr(tx + 9 + i * 4, ty + th / 2 - bh / 2, 2.2, bh, 1.1); ctx.fill(); } }
    ctx.fillStyle = mine ? '#000' : '#fff'; ctx.textAlign = 'left'; ctx.fillText(text, tx + 9 + bars, ty + th / 2 + 0.5);
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMap();
    if (live > 0.02) {
      const r = RADIUS * live;
      ctx.fillStyle = `rgba(61,220,151,${0.08 * live})`; ctx.strokeStyle = `rgba(61,220,151,${0.65 * live})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(YOU.x, YOU.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (!still.matches) {
        const p = (t % 2.6) / 2.6;
        ctx.strokeStyle = `rgba(61,220,151,${0.35 * (1 - p) * live})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(YOU.x, YOU.y, r * p, 0, Math.PI * 2); ctx.stroke();
      }
    }
    const tags = [];
    for (const c of cars) {
      const x = YOU.x + c.lane.x, y = YOU.y + c.y;
      if (y < -30 || y > H + 30) continue;
      drawCar(c.color, x, y, c.lane.rel > 50, live > 0.5 && !c.near ? 0.55 : 1);
      if (c === talker) {
        ctx.strokeStyle = C.talk; ctx.lineWidth = 2; ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * 6);
        ctx.beginPath(); ctx.arc(x, y, 23, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      }
      tags.push([c.name, x, y - 23, c.tag, c === talker, false]);
    }
    drawCar('#f2c94c', YOU.x + 11, YOU.y, false, 1);
    tags.unshift(['You', YOU.x + 11, YOU.y - 23, live, false, true]);
    ctx.font = '600 12px Figtree, sans-serif';
    const placed = [];
    for (const g of tags) {
      if (g[3] < 0.02) continue;
      const w = ctx.measureText(g[0]).width + (g[4] ? 15 : 0) + 18;
      for (let i = 0; i < 5; i++) {
        const hit = placed.find((p) => Math.abs(p.x - g[1]) < (p.w + w) / 2 + 4 && Math.abs(p.y - g[2]) < 25);
        if (!hit) break; g[2] = hit.y - 25;
      }
      placed.push({ x: g[1], y: g[2], w });
    }
    for (const g of tags) tag(...g);
  }

  let last = 0, running = false, visible = false;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    script(t); step(dt); draw();
    requestAnimationFrame(frame);
  }
  const start = () => { if (!running && visible && !still.matches) { running = true; last = 0; requestAnimationFrame(frame); } };
  const stop = () => { running = false; };
  function renderStill() {
    liveTarget = 1; live = 1; pill.classList.add('is-hidden');
    for (let i = 0; i < 90; i++) step(1 / 30);
    talker = cars.find((c) => c.near) || null;
    draw();
  }

  (document.fonts ? document.fonts.load('600 12px Figtree') : Promise.resolve()).finally(() => {
    size();
    still.matches ? renderStill() : draw();
    new ResizeObserver(() => { size(); if (!running) draw(); }).observe(screen.parentElement);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(root);
    still.addEventListener('change', () => (still.matches ? (stop(), renderStill()) : start()));
    root.classList.add('is-ready');
  });
})();
