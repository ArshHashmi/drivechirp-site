// The hero: a top-down night map like Chirp's Midnight style. You drive north on a highway with your talk
// radius around you; cars in range get a name tag, the one talking gets a red ring. Decorative, so the canvas
// is labelled as one image. Pauses off screen; draws a single still frame for reduced motion.
(() => {
  const root = document.querySelector('[data-hero-map]');
  if (!root) return;
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const countEl = root.querySelector('[data-in-range]');
  const talkEl = root.querySelector('[data-talking]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const C = {
    ground: '#1f2733', block: '#242d3a', minor: '#2d3847', major: '#384557', lane: 'rgba(255,255,255,0.10)',
    water: '#163a45', park: '#1d3a31', label: '#5d6a7d', brand: '#3ddc97', talk: '#ff4d5e',
  };
  const RADIUS = 300; // world units, ~0.5 mi
  const SPEED = 95; // your speed, world units per second
  const BLOCK = 120;
  const HWY = 104; // highway half width
  const NB = [18, 52, 86]; // northbound lane centers (you're in the middle one)
  const SB = [-18, -52, -86];
  const SIDE = [-420, 420]; // parallel avenues, out of range

  const PAINT = ['#f2c94c', '#e5484d', '#4c8dff', '#e9e9e9', '#a37dff', '#ff9a3d', '#9aa5b1', '#57c7e3'];
  const NAMES = ['Mia', 'Jay', 'Lee', 'Sam', 'Nico', 'Ava', 'Theo', 'Kai', 'Zoe', 'Omar', 'Priya', 'Luis', 'Dev', 'Rae'];

  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hash = (a, b) => {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };

  // Cars live relative to you: y is the offset ahead (-) or behind (+) of you.
  const cars = [];
  let name = 0;
  const add = (x, y, rel, dir) =>
    cars.push({ x, y, rel, dir, color: PAINT[cars.length % PAINT.length], name: NAMES[name++ % NAMES.length], tag: 0 });
  // One speed per lane (relative to you), so cars in a lane never drive through each other.
  // Your lane cruises with you; the left lane pulls away, the right lane falls behind.
  add(NB[0], -150, -11, -1);
  add(NB[0], 230, -11, -1);
  add(NB[2], -40, 9, -1);
  add(NB[2], 330, 9, -1);
  add(NB[1], -300, 0, -1);
  add(NB[1], 260, 0, -1);
  add(SB[0], -380, 190, 1);
  add(SB[1], 60, 175, 1);
  add(SB[2], -620, 205, 1);
  // Side avenues: northbound on the east side, southbound (moving down faster than the map scrolls) on the west.
  add(SIDE[0] + 12, -200, -30, -1);
  add(SIDE[0] - 12, 300, 175, 1);
  add(SIDE[1] + 12, 100, 20, -1);
  add(SIDE[1] - 12, -350, 160, 1);

  const you = { y: 0, x: NB[1] };
  let talker = null;
  let talkUntil = 0;
  let nextTalk = 1.2;
  let time = 0;
  let w = 0, h = 0, dpr = 1, scale = 1, span = 600;

  function resize() {
    const r = root.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    scale = Math.min(w, h) * 0.8 / (RADIUS * 2);
    span = h / scale / 2 + 80; // how far ahead/behind cars wrap
  }

  function step(dt) {
    time += dt;
    you.y -= SPEED * dt;
    for (const c of cars) {
      c.y += c.rel * dt;
      if (c.y < -span) c.y += span * 2;
      if (c.y > span) c.y -= span * 2;
      const d = Math.hypot(c.x - you.x, c.y);
      c.near = d < RADIUS;
      c.tag += ((c.near ? 1 : 0) - c.tag) * Math.min(1, dt * 6);
    }
    if (talker && (time > talkUntil || !talker.near)) { talker = null; nextTalk = time + 0.9; }
    if (!talker && time > nextTalk) {
      const pool = cars.filter((c) => c.near && Math.abs(c.y) < RADIUS * 0.8);
      if (pool.length) { talker = pool[Math.floor(rand() * pool.length)]; talkUntil = time + 2.8 + rand() * 1.4; }
      else nextTalk = time + 0.5;
    }
  }

  // world → screen; the camera follows you, slightly below center so there's more road ahead.
  const sx = (x) => w / 2 + (x - you.x * 0.35) * scale;
  const sy = (y) => h * 0.56 + (y - you.y) * scale;

  function drawMap() {
    ctx.fillStyle = C.ground;
    ctx.fillRect(0, 0, w, h);
    const top = you.y - (h * 0.56) / scale - BLOCK, bottom = you.y + (h * 0.44) / scale + BLOCK;
    const left = you.x * 0.35 - w / 2 / scale - BLOCK, right = you.x * 0.35 + w / 2 / scale + BLOCK;

    // Blocks, with the odd park.
    const b0 = Math.floor(top / BLOCK), b1 = Math.ceil(bottom / BLOCK);
    const a0 = Math.floor(left / BLOCK), a1 = Math.ceil(right / BLOCK);
    for (let by = b0; by < b1; by++) {
      for (let bx = a0; bx < a1; bx++) {
        const x = bx * BLOCK, y = by * BLOCK;
        if (x + BLOCK > -HWY && x < HWY) continue;
        ctx.fillStyle = hash(bx, by) < 0.08 ? C.park : C.block;
        roundRect(sx(x + 7), sy(y + 7), (BLOCK - 14) * scale, (BLOCK - 14) * scale, 3 * scale);
        ctx.fill();
      }
    }

    // A river every so often, crossed on a bridge.
    const RIVER = 2600;
    const r0 = Math.floor(top / RIVER), r1 = Math.ceil(bottom / RIVER);
    for (let i = r0; i <= r1; i++) {
      const cy = i * RIVER + 900;
      if (cy < top - 300 || cy > bottom + 300) continue;
      ctx.fillStyle = C.water;
      ctx.beginPath();
      for (let x = left; x <= right; x += 40) ctx.lineTo(sx(x), sy(cy - 70 + Math.sin(x / 260 + i) * 26));
      for (let x = right; x >= left; x -= 40) ctx.lineTo(sx(x), sy(cy + 70 + Math.sin(x / 300 + i * 2) * 22));
      ctx.fill();
    }

    // Minor streets.
    ctx.strokeStyle = C.minor;
    ctx.lineWidth = Math.max(2, 10 * scale);
    ctx.beginPath();
    for (let y = b0 * BLOCK; y <= b1 * BLOCK; y += BLOCK) { ctx.moveTo(sx(left), sy(y)); ctx.lineTo(sx(right), sy(y)); }
    for (let x = a0 * BLOCK; x <= a1 * BLOCK; x += BLOCK) {
      if (Math.abs(x) < HWY) continue;
      ctx.moveTo(sx(x), sy(top)); ctx.lineTo(sx(x), sy(bottom));
    }
    ctx.stroke();

    // Side avenues.
    ctx.strokeStyle = C.major;
    ctx.lineWidth = 44 * scale;
    ctx.beginPath();
    for (const x of SIDE) { ctx.moveTo(sx(x), sy(top)); ctx.lineTo(sx(x), sy(bottom)); }
    ctx.stroke();

    // The highway, lane lines moving past.
    ctx.fillStyle = C.major;
    ctx.fillRect(sx(-HWY), 0, HWY * 2 * scale, h);
    ctx.strokeStyle = C.lane;
    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.setLineDash([18 * scale, 22 * scale]);
    ctx.lineDashOffset = (-you.y % 40) * scale;
    ctx.beginPath();
    for (const x of [-69, -35, 35, 69]) { ctx.moveTo(sx(x), 0); ctx.lineTo(sx(x), h); }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    for (const x of [-2, 2]) { ctx.moveTo(sx(x), 0); ctx.lineTo(sx(x), h); }
    ctx.stroke();

    // Street labels, the way Apple Maps sets them.
    ctx.fillStyle = C.label;
    ctx.font = `600 ${Math.max(9, Math.round(11 * Math.min(1.2, scale * 1.6)))}px Figtree, sans-serif`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const streets = ['MAPLE ST', 'HARBOR AVE', 'ELM ST', 'BURBANK AVE', 'OAK ST', 'LINCOLN AVE', 'PINE ST', 'GRAND AVE'];
    for (let by = b0; by <= b1; by++) {
      if (((by % 3) + 3) % 3) continue;
      const lx = (hash(by, 9) < 0.5 ? -1 : 1) * (HWY + BLOCK * 1.5);
      ctx.fillText(streets[((by % 8) + 8) % 8], sx(lx), sy(by * BLOCK));
    }
    ctx.save();
    ctx.translate(sx(SIDE[1] + 38), sy(you.y - 40));
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('RIVERSIDE DR', 0, 0);
    ctx.restore();
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }

  function drawRadius() {
    const x = sx(you.x), y = sy(you.y), r = RADIUS * scale;
    ctx.fillStyle = 'rgba(61, 220, 151, 0.07)';
    ctx.strokeStyle = 'rgba(61, 220, 151, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (!still.matches) {
      const p = (time % 3) / 3;
      ctx.strokeStyle = `rgba(61, 220, 151, ${0.35 * (1 - p)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, r * p, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawCar(c, x, y, heading) {
    const L = Math.max(22, 46 * scale), W = L * 0.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.globalAlpha = c.near === false ? 0.45 : 1;
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    ctx.fillStyle = c.color;
    roundRect(-W / 2, -L / 2, W, L, W * 0.32); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(12, 16, 22, 0.78)'; // glass
    roundRect(-W * 0.36, -L * 0.24, W * 0.72, L * 0.2, W * 0.12); ctx.fill();
    roundRect(-W * 0.34, L * 0.18, W * 0.68, L * 0.13, W * 0.1); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; // roof
    roundRect(-W * 0.36, -L * 0.04, W * 0.72, L * 0.22, W * 0.1); ctx.fill();
    ctx.fillStyle = '#fff3c4'; // headlights
    ctx.fillRect(-W * 0.38, -L / 2 + 1, W * 0.18, 1.6); ctx.fillRect(W * 0.2, -L / 2 + 1, W * 0.18, 1.6);
    ctx.fillStyle = '#ff3b3b'; // tail lights
    ctx.fillRect(-W * 0.4, L / 2 - 2.6, W * 0.2, 1.6); ctx.fillRect(W * 0.2, L / 2 - 2.6, W * 0.2, 1.6);
    ctx.restore();
    return L;
  }

  function drawTag(label, x, y, alpha, talking, mine) {
    if (alpha < 0.02) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '600 12px Figtree, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const bars = talking ? 16 : 0;
    const tw = ctx.measureText(label).width + bars + 18, th = 22;
    const tx = x - tw / 2, ty = y - th;
    ctx.fillStyle = mine ? C.brand : 'rgba(18, 18, 18, 0.88)';
    roundRect(tx, ty, tw, th, 11); ctx.fill();
    if (talking) {
      ctx.fillStyle = C.talk;
      for (let i = 0; i < 3; i++) {
        const bh = 4 + Math.abs(Math.sin(time * 9 + i * 1.7)) * 7;
        roundRect(tx + 9 + i * 4, ty + th / 2 - bh / 2, 2.2, bh, 1.1); ctx.fill();
      }
    }
    ctx.fillStyle = mine ? '#000' : '#fff';
    ctx.fillText(label, tx + 9 + bars, ty + th / 2 + 0.5);
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMap();
    drawRadius();
    const tags = [];
    for (const c of cars) {
      const x = sx(c.x), y = sy(you.y + c.y);
      if (y < -40 || y > h + 40 || x < -40 || x > w + 40) continue;
      const L = drawCar(c, x, y, c.dir < 0 ? 0 : Math.PI);
      if (c === talker) {
        ctx.strokeStyle = C.talk; ctx.lineWidth = 2;
        ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 6);
        ctx.beginPath(); ctx.arc(x, y, L * 0.78, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      tags.push([c.name, x, y - L / 2 - 8, c.tag, c === talker, false]);
    }
    const yl = drawCar({ color: '#f2c94c' }, sx(you.x), sy(you.y), 0);
    ctx.globalAlpha = 1;
    tags.push(['You', sx(you.x), sy(you.y) - yl / 2 - 8, 1, false, true]);
    // Lay tags out so none overlap: yours first, then the rest top to bottom, nudged up when they collide.
    ctx.font = '600 12px Figtree, sans-serif';
    const placed = [];
    tags.sort((a, b) => (b[5] - a[5]) || (a[2] - b[2]));
    for (const t of tags) {
      if (t[3] < 0.02) continue;
      const tw = ctx.measureText(t[0]).width + (t[4] ? 16 : 0) + 18;
      let y = t[2];
      for (let i = 0; i < 6; i++) {
        const hit = placed.find((r) => Math.abs(r.x - t[1]) < (r.w + tw) / 2 + 4 && Math.abs(r.y - y) < 26);
        if (!hit) break;
        y = hit.y - 26;
      }
      placed.push({ x: t[1], y, w: tw });
      t[2] = y;
    }
    for (const t of tags) drawTag(...t);

    const n = cars.filter((c) => c.near).length;
    if (countEl.textContent !== String(n)) countEl.textContent = n;
    const say = talker ? `${talker.name} is talking` : 'Hold to talk';
    if (talkEl.textContent !== say) {
      talkEl.textContent = say;
      talkEl.parentElement.classList.toggle('is-talking', !!talker);
    }
  }

  function roundRect(x, y, rw, rh, r) {
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, rw, rh, r) : ctx.rect(x, y, rw, rh);
  }

  let last = 0, running = false, visible = true;
  function frame(t) {
    if (!running) return;
    const dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    step(dt);
    draw();
    requestAnimationFrame(frame);
  }
  function start() {
    if (running || !visible || still.matches) return;
    running = true; last = 0;
    requestAnimationFrame(frame);
  }
  function stop() { running = false; }
  function renderStill() {
    for (let i = 0; i < 160; i++) step(1 / 30);
    if (!talker) talker = cars.find((c) => c.near) || null;
    draw();
  }

  const fonts = document.fonts ? document.fonts.load('600 12px Figtree') : Promise.resolve();
  fonts.finally(() => {
    resize();
    renderStill();
    new ResizeObserver(() => { resize(); if (!running) draw(); }).observe(root);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(root);
    still.addEventListener('change', () => (still.matches ? (stop(), renderStill()) : start()));
    root.classList.add('is-ready');
  });
})();
