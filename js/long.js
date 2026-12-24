// Three branches on one time line, grown at one speed, and a trained tree with a bud for every file.
import { clamp, random, fit, picture } from './print.js';

const HOURS = [667 / 3600, 1, 8], STOP = 5; // the demo, a lecture, the longest; the job is interrupted at hour five
const BARK = '#33213F', LIT = '#5A3E63', CUT = '#C493B4';

export function hours(root, { art, envelope }, calm) {
  const box = root.querySelector('.hours'), upright = matchMedia('(max-width: 699px)'), graft = root.querySelector('.graft');
  const wood = [...root.querySelectorAll('.wood canvas')].map((c, i) => { try { return art.createBranch(c, { envelope, hz: 40, from: 0, to: 31, variant: 'scale', seed: [5, 3, 2][i], blooms: Math.max(1, Math.round(HOURS[i])) }); } catch { return null; } });
  let at = 0, raf = 0, before = 0, held = 0, seen = false;
  // true to scale: the tip is where the hour is, whatever turns the wood takes on the way
  let ways = []; const measure = () => { ways = wood.map(b => { if (!b) return []; const x = Array.from({ length: 65 }, (_, i) => b.pointAt(i / 64).x), a = x[0], z = x[64] - a; return x.map(v => (v - a) / z); }); };
  const where = (i, f) => { const x = ways[i]; if (!x.length || f >= 1) return clamp(f); let k = 0; while (k < 63 && x[k + 1] < f) k++; return (k + clamp((f - x[k]) / (x[k + 1] - x[k] || 1))) / 64; };
  const show = h => {
    at = clamp(h, 0, 8); wood.forEach((b, i) => b?.setProgress(where(i, at / HOURS[i])));
    graft.classList.toggle('on', at >= STOP);
  };
  const place = () => { measure(); const q = wood[2]?.pointAt(where(2, STOP / 8)), w = box.querySelector('.longest canvas'); if (!q) return; if (!upright.matches) q.x = w.clientWidth * STOP / 8; if (upright.matches) { graft.style.left = w.clientHeight - q.y + 'px'; graft.style.top = q.x + 'px'; } else { graft.style.left = q.x + 'px'; graft.style.top = q.y + 'px'; } };
  const frame = n => {
    const d = Math.min(.05, (n - before) / 1000); before = n;
    if (at >= STOP && held < .9) { held += d; show(STOP); } else show(at + d * 1.75); // stops, is mended, goes on from there
    raf = at < 8 && seen ? requestAnimationFrame(frame) : 0;
  };
  const scroll = () => { if (!upright.matches || calm.matches) return; const r = box.getBoundingClientRect(); show(Math.max(at, 8 * clamp((innerHeight * .8 - r.top) / r.height))); };
  place(); if (calm.matches) show(8); else show(0);
  addEventListener('scroll', scroll, { passive: true }); scroll();
  addEventListener('resize', () => { wood.forEach(b => { try { b?.resize(); } catch { /* as it was */ } }); place(); show(at); });
  return { show, seen(on) { seen = on; if (on && !raf && at < 8 && !calm.matches && !upright.matches) { before = performance.now(); raf = requestAnimationFrame(frame); } } };
}

// ten arms, twenty buds on each; they open like lines of text, left to right and top to bottom
export function trained(canvas, { art }, calm) {
  const ROWS = 10, N = 20; let g, spots = [], pics = null, open = 0, raf = 0, before = 0, seen = false, a = 0;
  const limb = (pts, w0, w1, R, lit) => { // a cut shape round a line, with its light side
    const n = pts.length - 1, up = [], lo = [], mid = [];
    pts.forEach(([x, y], i) => { const [p, q] = [pts[Math.max(0, i - 1)], pts[Math.min(n, i + 1)]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l, w = (w0 + (w1 - w0) * i / n) * (.88 + R() * .26); up.push([x + nx * w, y + ny * w]); lo.push([x - nx * w, y - ny * w]); mid.push([x + nx * w * R() * .4, y + ny * w * R() * .4]); });
    const fill = (c, p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
    fill(BARK, [...up, ...lo.reverse()]); if (!lit) return;
    for (let i = 0; i < n - 1; i += 2 + (R() * 2 | 0)) { const e = Math.min(n, i + 2); fill(LIT, [...up.slice(i, e + 1), ...mid.slice(i + 1, e).reverse()]); }
  };
  const lay = () => {
    let W, H; ({ g, W, H } = fit(canvas)); a = W / (N + 1.4); const R = random(17), b = H / 14.4 * 1.19, y0 = H / 14.4 * 1.5, cx = W / 2; spots = [];
    const line = (x0, y, x1, y1, n, j) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x0 + (x1 - x0) * t, y + (y1 - y) * t + (i && i < n ? (R() - .5) * j : 0)]; });
    const arms = []; for (let r = 0; r < ROWS; r++) { const y = y0 + r * b; arms.push([y, line(cx, y + a * .34, a * .2, y - a * .02, 13, a * .13), line(cx, y + a * .34, W - a * .2, y - a * .02, 13, a * .13)]); }
    // the ground it stands on
    { const w = a * 3.1, h = a * .62, top = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * 2 - 1; top.push([cx + t * w, H - h * (1 - t * t) * (.82 + R() * .3)]); } g.fillStyle = BARK; g.beginPath(); g.moveTo(cx - w, H); for (const [x, y] of top) g.lineTo(x, y); g.lineTo(cx + w, H); g.fill(); g.fillStyle = LIT; for (let i = 2; i < 6; i += 2) { g.beginPath(); g.moveTo(top[i][0], top[i][1] + a * .05); g.lineTo(top[i + 1][0], top[i + 1][1] + a * .05); g.lineTo(top[i + 1][0] - a * .1, top[i + 1][1] + a * .2); g.fill(); } }
    for (const [, l, q] of arms) { limb(l, a * .17, a * .05, R); limb(q, a * .17, a * .05, R, true); }
    limb(Array.from({ length: 12 }, (_, i) => [cx + (R() - .5) * a * .16, H + 2 - (H - y0 - a * .1) * i / 11]), a * .4, a * .14, R, false);
    g.fillStyle = LIT; for (let i = 0; i < 9; i++) { const y = H - (H - y0) * i / 9.4, w = a * (.34 - .022 * i); g.beginPath(); g.moveTo(cx - w, y - a * .1); g.lineTo(cx - w * .3, y - a * .4); g.lineTo(cx - w * .5, y - b * .62); g.lineTo(cx - w * .9, y - b * .7); g.fill(); }
    g.fillStyle = CUT; for (let i = 0; i < 24; i++) { const y = H - R() * (H - y0), x = cx + (R() - .2) * a * .3, h = a * (.08 + R() * .16); g.beginPath(); g.moveTo(x, y); g.lineTo(x + a * .03, y + h * .5); g.lineTo(x, y + h); g.fill(); }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < N; c++) { const x = c < 10 ? a * (.55 + c) : W - a * (.55 + N - 1 - c), side = c < 10 ? arms[r][1] : arms[r][2], t = Math.abs(cx - x) / (cx - a * .2) * 13, i = Math.min(12, t | 0), y = side[i][1] + (side[i + 1][1] - side[i][1]) * (t - i); spots.push({ x: x + (R() - .5) * a * .1, y: y - a * .06, turn: (R() - .5) * .5, size: a * (.92 + R() * .14), v: R() * 3 | 0, spin: R() * 6.3 }); }
    paint();
  };
  const stamp = (c, x, y, s, turn, ax, ay) => { g.save(); g.translate(x, y); g.rotate(turn); g.drawImage(c, -s * ax, -s * ay, s, s); g.restore(); };
  const flower = (q, k) => stamp(pics.open[q.v], q.x + a * .04, q.y - a * .34, q.size * k, q.spin - (1 - k) * 1.6, .5, .5);
  const paint = () => { if (!pics) return; spots.forEach((q, i) => (i < open ? flower(q, 1) : stamp(pics.shut[i % 2], q.x, q.y, a * .62, q.turn, .37, .985))); };
  const frame = n => {
    const d = Math.min(.05, (n - before) / 1000), was = open; before = n; open = Math.min(200 + 8, open + d * 34);
    for (let i = Math.max(0, was - 8 | 0); i < Math.min(200, open); i++) { const k = clamp((open - i) / 8); flower(spots[i], .3 + .7 * (1 - (1 - k) ** 3)); }
    raf = open < 208 && seen ? requestAnimationFrame(frame) : 0;
  };
  if (!art) return { seen() {}, show() {} };
  if (calm.matches) open = 208;
  lay(); addEventListener('resize', lay);
  Promise.all([1, 4, 8].map(i => picture(art.petalSvg('blossom', i), 64)).concat([2, 9].map(i => picture(art.petalSvg('bud', i), 48)))).then(p => { pics = { open: p.slice(0, 3), shut: p.slice(3) }; lay(); }).catch(() => {});
  return { show(n) { open = n; lay(); }, seen(on) { seen = on; if (on && !raf && open < 208 && !calm.matches) { before = performance.now(); raf = requestAnimationFrame(frame); } } };
}
