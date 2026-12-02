// "Listen uninterrupted": two audio tracks scroll past a playhead, like an audio editor. The music track is a
// waveform; each time the friend's voice track has speech, the music dips by the amount picked in "Lower music"
// (A little / More / Most, the app's own setting) and comes back after. A green gain line traces the volume.
// Runs only while on screen; reduced motion shows one still frame mid-sentence.
(() => {
  const fig = document.querySelector('[data-mixer]');
  if (!fig) return;
  const canvas = fig.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const gainEl = fig.querySelector('[data-gain]');
  const control = document.querySelector('[data-duck-control]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const C = { music: '#e8e8e8', musicDim: 'rgba(232,232,232,0.28)', voice: '#ff4d5e', gain: '#3ddc97', grid: 'rgba(255,255,255,0.06)', label: '#8c8c8c', head: '#ffffff' };
  const PX_PER_S = 70;           // scroll speed
  const SPEECH = [[2.0, 4.4], [6.6, 8.0], [10.2, 12.6]]; // seconds within a 14 s loop when Mia talks
  const LOOP = 14;
  let depth = 0.35, t = 0, last = 0, running = false, w = 0, h = 0, dpr = 1;

  control?.addEventListener('change', (e) => { depth = +e.target.value; if (!running) draw(); });

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  const mod = (x, m) => ((x % m) + m) % m;
  const speaking = (s) => SPEECH.some(([a, b]) => s >= a && s <= b);
  // Smooth duck envelope: 0.25 s attack before speech, 0.6 s release after.
  function duck(s) {
    s = mod(s, LOOP);
    let g = 1;
    for (const [a, b] of SPEECH) {
      let k = 0;
      if (s >= a && s <= b) k = 1;
      else if (s < a && s > a - 0.25) k = 1 - (a - s) / 0.25;
      else if (s > b && s < b + 0.6) k = 1 - (s - b) / 0.6;
      g = Math.min(g, 1 - (1 - depth) * k * k * (3 - 2 * k));
    }
    return g;
  }
  // A musical-looking amplitude: beats plus slow phrasing, deterministic.
  const musicAmp = (s) => 0.55 + 0.25 * Math.sin(s * 2.1) * Math.sin(s * 0.37 + 1) + 0.2 * Math.abs(Math.sin(s * 7.9)) * (0.6 + 0.4 * Math.sin(s * 0.9));
  const voiceAmp = (s) => { s = mod(s, LOOP); if (!speaking(s)) return 0; return 0.35 + 0.65 * Math.abs(Math.sin(s * 11) * Math.sin(s * 3.3 + 0.5)); };

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const pad = 16, labelW = 0;
    const laneH = (h - pad * 3) / 2;
    const musicY = pad + laneH / 2, voiceY = pad * 2 + laneH * 1.5;
    const head = w * 0.68;                   // playhead x
    const nowS = t;
    // Grid: a tick every second.
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    const first = Math.floor(nowS - head / PX_PER_S);
    for (let s = first; s < nowS + (w - head) / PX_PER_S + 1; s++) {
      const x = head + (s - nowS) * PX_PER_S + labelW;
      ctx.beginPath(); ctx.moveTo(x, pad); ctx.lineTo(x, h - pad); ctx.stroke();
    }
    // Lanes.
    const bar = 3, gap = 2;
    for (let x = 0; x < w; x += bar + gap) {
      const s = nowS + (x - head) / PX_PER_S;
      const played = x <= head;
      const g = duck(s);
      const am = musicAmp(s) * g * (laneH / 2 - 4);
      ctx.fillStyle = played ? C.music : C.musicDim;
      ctx.fillRect(x, musicY - am, bar, am * 2);
      const av = voiceAmp(s) * (laneH / 2 - 4);
      if (av > 0) {
        ctx.fillStyle = played ? C.voice : 'rgba(255,77,94,0.35)';
        ctx.fillRect(x, voiceY - av, bar, av * 2);
      }
    }
    // Gain line over the music lane.
    ctx.strokeStyle = C.gain; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = 0; x <= w; x += 4) {
      const s = nowS + (x - head) / PX_PER_S;
      const y = pad + (1 - duck(s)) * (laneH - 8) + 4;
      x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    // Lane labels.
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'top';
    for (const [text, y] of [['MUSIC', pad + 4], ['VOICE', pad * 2 + laneH + 4]]) {
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(20,20,20,0.9)';
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(6, y - 4, tw + 12, 19, 5) : ctx.rect(6, y - 4, tw + 12, 19); ctx.fill();
      ctx.fillStyle = C.label; ctx.fillText(text, 12, y);
    }
    // Playhead.
    ctx.strokeStyle = C.head; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(head, 6); ctx.lineTo(head, h - 6); ctx.stroke();
    ctx.fillStyle = C.head; ctx.beginPath(); ctx.moveTo(head - 5, 4); ctx.lineTo(head + 5, 4); ctx.lineTo(head, 10); ctx.fill();
    // Readout.
    const g = duck(nowS);
    const db = g >= 0.999 ? 0 : Math.round(20 * Math.log10(g));
    if (gainEl) gainEl.textContent = `${db === 0 ? '0' : db} dB`;
    fig.classList.toggle('is-talking', speaking(mod(nowS, LOOP)));
  }

  function frame(now) {
    if (!running) return;
    t += Math.min(0.05, (now - (last || now)) / 1000); last = now;
    draw();
    requestAnimationFrame(frame);
  }
  const start = () => { if (!running && !still.matches) { running = true; last = 0; requestAnimationFrame(frame); } };
  const stop = () => { running = false; };
  resize(); t = still.matches ? 3.2 : 0; draw();
  new ResizeObserver(() => { resize(); draw(); }).observe(canvas);
  new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop())).observe(fig);
  still.addEventListener('change', () => (still.matches ? (stop(), (t = 3.2), draw()) : start()));
})();
