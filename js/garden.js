import { clamp, random, ratio, fit, picture, crown, fallen } from './print.js';

// The garden plan. One line runs from sound to text; the blossom marks the place where the one becomes the other.
// On this device the line turns round inside the phone. With your own key the gate opens and the turn moves out to OpenAI.
const ease = t => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const WORDS = [22, 11, 30, 15, 9, 25, 18, 34, 12, 20, 8, 28, 16];

// stepping stones on the straight way from the phone to the gate, and on from the gate
function stones(cx, a0, a1, b0, b1, u) {
  const R = random(12), out = [];
  for (const [y0, y1, c] of [[a0, a1, '#B9D5F0'], [b0, b1, '#3C8CDD']]) {
    const n = Math.max(1, Math.round((y1 - y0) / (34 * u))), h = (y1 - y0) / n;
    for (let i = 0; i < n; i++) {
      const x = cx + (i % 2 ? 1 : -1) * (3 + R() * 6) * u, y = y0 + h * (i + .5), rx = (21 + R() * 7) * u, ry = Math.min(h * .4, 12.5 * u), m = 8, turn = R();
      out.push({ c, p: Array.from({ length: m }, (_, j) => { const a = (j + turn + (R() - .5) * .35) / m * 6.283, k = .9 + R() * .2; return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]; }) });
    }
  }
  return out;
}

// the cherry trees of the garden; they reach over the wall, so their sheet begins above it
function plant(canvas, art, phone, u) {
  const box = canvas.getBoundingClientRect(), key = [box.width, box.height, phone.left - box.left].map(Math.round).join(); if (canvas.dataset.key === key) return; canvas.dataset.key = key;
  const { g, W, H } = fit(canvas), pw = phone.width, ax = phone.left - box.left + pw / 2, top = phone.top - box.top, wide = W > 899, R = random(31);
  const trees = wide ? [[ax - pw * 1.42, top + pw * .74, pw * .6, 4], [Math.min(W - pw * .06, ax + pw * 1.44), top + pw * .36, pw * .72, 9]] : [[-W * .015, top + pw * .22, pw * .5, 4], [W * 1.0, top + pw * .95, pw * .6, 9]];
  for (const [x, y, r, seed] of trees) crown(g, x, y, r, seed, '#185AAA');
  if (!art) return;
  Promise.all([1, 4, 6].map(i => picture(art.petalSvg('petal', i), 22 * u))).then(pics => {
    const spots = []; for (const [x, y, r] of trees) for (let i = 0; i < 9; i++) { const a = R() * 6.3, d = r * (1.15 + R() * .6), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d + r * .2; if (py > top - pw * .2 && !(Math.abs(px - ax) < pw * .56 && py > top - 20 && py < top + pw * 2.1)) spots.push([px, py, R() * 6.3]); }
    fallen(g, pics, spots, 17 * u);
  }).catch(() => {});
}

export function garden(root, { art, envelope }, calm) {
  const canvas = root.querySelector('.sound'), g = canvas.getContext('2d'), phone = root.querySelector('.phone'), house = root.querySelector('.house'), wall = root.querySelector('.wall'), bloom = root.querySelector('.turn');
  bloom.innerHTML = art ? art.petalSvg('blossom', 3) : '<img src="img/blossom.svg" width="100" height="100" alt="">';
  let k = 0, goal = 0, raf = 0, running = false, clock = 0, before = 0, S = null;

  const lay = () => {
    const r = root.getBoundingClientRect(), p = phone.getBoundingClientRect(), h = house.getBoundingClientRect(), w = wall.getBoundingClientRect(), R = ratio();
    const W = Math.ceil(p.width + 40), top = h.top - r.top, H = Math.ceil(p.bottom - h.top), left = p.left - r.left - 20;
    canvas.style.cssText = `left:${left}px;top:${top}px;width:${W}px;height:${H}px`; canvas.width = W * R; canvas.height = H * R; g.setTransform(R, 0, 0, R, 0, 0);
    const px = 20, py = p.top - h.top, u = p.width / 210;
    S = { W, H, u, wallTop: w.top - h.top + 3, lawn: w.top - h.top + w.height * .52, sill: [h.height * (.984 + W / h.width * .0109 - .0109), h.height * (.984 - W / h.width * .0109)], xl: px + p.width * .2, xr: px + p.width * .8, inTop: py + p.height * .165, outTop: h.height * .47, rows: Array.from({ length: 5 }, (_, i) => py + p.height * (.44 + i * .064)), wave: py + p.height * .865, x0: px + p.width * .14, cx: px + p.width / 2, amp: 12.5 * u, line: Math.max(3.6, 5.2 * u), bloom: { in: 74 * u, out: 92 * u } };
    S.stones = stones(px + p.width / 2, h.height + 10 * u, S.wallTop - 6 * u, w.bottom - h.top + 6 * u, py - 8 * u, u);
    plant(root.querySelector('.trees'), art, p, u);
    draw();
  };
  // loudness, smoothed to the length of a syllable group, so that the line swells instead of trembling
  const soft = (() => { const n = envelope.length, o = new Float32Array(n), w = 9; for (let i = 0; i < n; i++) { let v = 0, c = 0; for (let j = -w; j <= w; j++) { const q = 1 - Math.abs(j) / (w + 1); v += envelope[(i + j + n) % n] * q; c += q; } o[i] = v / c; } return o; })();
  const loud = s => { const n = soft.length; if (!n) return .5; const f = (((s * 40) % n) + n) % n, i = f | 0; return soft[i] + (soft[(i + 1) % n] - soft[i]) * (f - i); };

  const draw = () => {
    const { W, H, u, xl, xr, rows, wave, x0, cx, amp, line } = S, top = S.inTop + (S.outTop - S.inTop) * ease(k), rad = (xr - xl) / 2;
    g.clearRect(0, 0, W, H);
    for (const q of S.stones) { g.fillStyle = q.c; g.beginPath(); q.p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); }
    // the sound: along the foot of the screen, then up on the right
    const sound = new Path2D(), bend = 20 * u, L1 = xr - bend - x0, Lq = Math.PI / 2 * bend, L2 = wave - bend - (top + rad), L3 = Math.PI / 2 * rad, total = L1 + Lq + L2 + L3;
    const at = s => { // position and normal along the first half of the line
      if (s < L1) return [x0 + s, wave, 0, -1];
      if ((s -= L1) < Lq) { const a = s / bend; return [xr - bend + Math.sin(a) * bend, wave - bend + Math.cos(a) * bend, -Math.sin(a), -Math.cos(a)]; }
      if ((s -= Lq) < L2) return [xr, wave - bend - s, -1, 0];
      const a = Math.min(Math.PI / 2, (s - L2) / rad); return [cx + Math.cos(a) * rad, top + rad - Math.sin(a) * rad, -Math.cos(a), Math.sin(a)];
    };
    const reach = total - S.bloom.in * .28, turn = L1 + Lq / 2;
    for (let s = 0; s <= reach; s += 2) {
      const [x, y, nx, ny] = at(s), calmer = 1 - .72 * Math.exp(-(((s - turn) / (17 * u)) ** 2));
      const a = amp * (.1 + 1.75 * loud(clock * .8 - s / (92 * u)) ** 1.35) * calmer * clamp(s / (12 * u)) * clamp((reach - s) / (20 * u)) * Math.sin(s / (3.45 * u) - clock * 4.2);
      s ? sound.lineTo(x + nx * a, y + ny * a) : sound.moveTo(x + nx * a, y + ny * a);
    }
    // the text: words down on the left, then into lines
    const text = new Path2D(), arc = Math.PI / 2 * rad, down = arc + (rows[0] - 10 * u - (top + rad)), run = xr - xl - 27 * u, gap = 7 * u, first = S.bloom.in * .36;
    const place = q => { if (q < arc) { const a = q / rad; return [cx - Math.sin(a) * rad, top + rad - Math.cos(a) * rad]; } return [xl, top + rad + q - arc]; };
    const loop = WORDS.reduce((a, b) => a + b * u * .82 + gap, 0);
    // on the way: words that move
    for (let s = first - loop + (clock * 30 * u) % loop, i = 0; s < down; i++) { const w = WORDS[i % WORDS.length] * u * .82, a = Math.max(s, first), b = Math.min(s + w, down); if (b > a + 1) { const n = Math.max(1, Math.ceil((b - a) / 5)); for (let j = 0; j <= n; j++) { const [x, y] = place(a + (b - a) * j / n); j ? text.lineTo(x, y) : text.moveTo(x, y); } } s += w + gap; }
    // on the page: lines that are written one after the other, then stay
    const lens = rows.map((_, i) => run * [1, .9, 1, .84, .56][i]), all = lens.reduce((a, b) => a + b, 0), pen = calm.matches ? all : (clock * 62 * u) % (all * 1.6); let done = 0;
    rows.forEach((y, r) => { let x = 0; for (let j = r * 3; x < lens[r] - 6 * u; j++) { const w = Math.min(WORDS[j % WORDS.length] * u, lens[r] - x), e = Math.min(w, pen - done - x); if (e > 1) { text.moveTo(xl + x, y); text.lineTo(xl + x + e, y); } x += w + gap; } done += lens[r]; });
    g.lineJoin = 'round';
    // white on the blue of the garden and of the building, blue on the light ground between: one line, printed the other way round
    const sky = [0, 0], sill = S.sill, lawn = [S.lawn, S.lawn], foot = [H, H];
    for (const [a, b, c] of [[sky, sill, '#FFFFFF'], [sill, lawn, '#0F3B8C'], [lawn, foot, '#FFFFFF']]) { g.save(); g.beginPath(); g.moveTo(0, a[0]); g.lineTo(W, a[1]); g.lineTo(W, b[1]); g.lineTo(0, b[0]); g.clip(); g.strokeStyle = c; g.lineWidth = line; g.lineCap = 'round'; g.stroke(sound); g.lineCap = 'butt'; g.lineWidth = line * .94; g.stroke(text); g.restore(); }
    const size = S.bloom.in + (S.bloom.out - S.bloom.in) * ease(k);
    bloom.style.transform = `translate(${canvas.offsetLeft + cx}px,${canvas.offsetTop + top}px) rotate(${ease(k) * 72}deg) scale(${size / 100})`;
  };

  const frame = n => {
    const d = Math.min(.05, (n - before) / 1000); before = n; clock += d;
    if (k !== goal) k = goal > k ? Math.min(goal, k + d / 1.15) : Math.max(goal, k - d / .9);
    draw(); if (running) raf = requestAnimationFrame(frame);
  };
  const api = {
    set(mode) { goal = mode === 'openai' ? 1 : 0; if (calm.matches || !running) { k = goal; clock = 9; draw(); } },
    start() { if (running || calm.matches) return; running = true; before = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    lay, pose(q, c) { k = q; goal = q; clock = c; draw(); },
  };
  clock = 9; lay();
  return api;
}
