// The talk radius explainer: drag the slider (0.1 to 0.5 mile) and see who can hear you. Drivers out to about
// 1.2 miles show on the map but can't talk. Drawn in SVG to scale; the readout is real text in a live region.
(() => {
  const root = document.querySelector('[data-range]');
  if (!root) return;
  const svg = root.querySelector('svg');
  const input = root.querySelector('input[type=range]');
  const valueEl = root.querySelector('[data-range-value]');
  const outEl = root.querySelector('[data-range-out]');
  const NS = 'http://www.w3.org/2000/svg';
  const C = 500; // center of a 1000 × 1000 stage
  const PX = 700; // pixels per mile: the stage shows about 0.7 mile each way, to scale
  const SEE = 1.2;

  const el = (name, attrs, parent = svg) => {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    parent.appendChild(n);
    return n;
  };

  // Streets: a grid of blocks with a highway through the middle, like the hero.
  el('rect', { x: 0, y: 0, width: 1000, height: 1000, fill: '#1f2733' });
  const blocks = el('g', { fill: '#242d3a' });
  for (let y = -40; y < 1000; y += 92) for (let x = -20; x < 1000; x += 92) {
    if (x > 440 && x < 560) continue;
    el('rect', { x: x + 6, y: y + 6, width: 80, height: 80, rx: 3 }, blocks);
  }
  el('rect', { x: 452, y: 0, width: 96, height: 1000, fill: '#384557' });
  el('line', { x1: 500, y1: 0, x2: 500, y2: 1000, stroke: 'rgba(255,255,255,0.16)', 'stroke-width': 2 });

  // Your talk radius. Everyone else on this stage (and out to about 1.2 miles) can see your car on the map.
  const talk = el('circle', { cx: C, cy: C, fill: 'rgba(61,220,151,0.08)', stroke: '#3ddc97', 'stroke-width': 3 });

  // Drivers at real distances (miles) and bearings (degrees). The last two are off this stage but still
  // within 1.2 miles, so they count as "can see you". Names are examples.
  const PAINT = ['#f2c94c', '#e5484d', '#4c8dff', '#e9e9e9', '#a37dff', '#ff9a3d', '#9aa5b1', '#57c7e3'];
  const people = [
    ['Mia', 0.1, -62], ['Jay', 0.13, 150], ['Lee', 0.19, 62], ['Sam', 0.24, -118], ['Ava', 0.3, 15],
    ['Theo', 0.36, 205], ['Kai', 0.42, -70], ['Zoe', 0.48, 112], ['Nico', 0.56, -20], ['Omar', 0.62, 238],
    ['Priya', 0.66, 75], ['Luis', 0.9, -150], ['Rae', 1.1, 40],
  ].map(([name, mi, deg], i) => {
    const a = (deg * Math.PI) / 180;
    const x = C + Math.sin(a) * mi * PX, y = C - Math.cos(a) * mi * PX;
    const g = el('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(1.7)` });
    el('rect', { x: -9, y: -17, width: 18, height: 34, rx: 6, fill: PAINT[i % PAINT.length] }, g);
    el('rect', { x: -6.5, y: -9, width: 13, height: 7, rx: 2, fill: 'rgba(12,16,22,0.78)' }, g);
    const tag = el('g', { transform: 'translate(0 -30)' }, g);
    const w = name.length * 10 + 22;
    el('rect', { x: -w / 2, y: -15, width: w, height: 28, rx: 14, fill: 'rgba(18,18,18,0.9)' }, tag);
    const t = el('text', { x: 0, y: 5, 'text-anchor': 'middle', fill: '#fff', 'font-size': 16, 'font-weight': 600, 'font-family': 'Figtree, sans-serif' }, tag);
    t.textContent = name;
    return { mi, g, tag };
  });

  // You, in the middle.
  const me = el('g', { transform: `translate(${C} ${C}) scale(1.7)` });
  el('rect', { x: -10, y: -19, width: 20, height: 38, rx: 7, fill: '#f2c94c' }, me);
  el('rect', { x: -7, y: -10, width: 14, height: 8, rx: 2, fill: 'rgba(12,16,22,0.78)' }, me);
  const youTag = el('g', { transform: 'translate(0 -34)' }, me);
  el('rect', { x: -24, y: -15, width: 48, height: 28, rx: 14, fill: '#3ddc97' }, youTag);
  const yt = el('text', { x: 0, y: 5, 'text-anchor': 'middle', fill: '#000', 'font-size': 16, 'font-weight': 700, 'font-family': 'Figtree, sans-serif' }, youTag);
  yt.textContent = 'You';

  const fmt = (v) => (v === 0.5 ? 'Half a mile' : `${v.toFixed(2).replace(/0$/, '')} mi`);
  function update() {
    const r = Number(input.value);
    talk.setAttribute('r', (r * PX).toFixed(1));
    let hear = 0, see = 0;
    for (const p of people) {
      const inTalk = p.mi <= r, inSee = p.mi <= SEE;
      p.g.setAttribute('opacity', inTalk ? 1 : inSee ? 0.5 : 0.25);
      p.tag.setAttribute('opacity', inTalk ? 1 : 0);
      if (inTalk) hear++; else if (inSee) see++;
    }
    const pct = ((r - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100;
    input.style.setProperty('--fill', `${pct}%`);
    input.setAttribute('aria-valuetext', `${r} miles`);
    valueEl.textContent = fmt(r);
    outEl.innerHTML = '';
    const b = document.createElement('strong');
    b.textContent = `${hear} ${hear === 1 ? 'driver' : 'drivers'}`;
    outEl.append(b, ` in range to talk. ${see} more can see you on the map.`);
  }
  input.addEventListener('input', update);
  update();
})();
