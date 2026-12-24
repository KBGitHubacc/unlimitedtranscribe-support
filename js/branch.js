/* branch.js: a cherry branch cut from the loudness of one recording. Vanilla canvas 2D, no dependencies, nothing is loaded.

   createBranch(canvas, { envelope, hz: 40, from: 0, to: 31, variant: 'hero' | 'scale' | 'finale', seed: 7, still: false })
     .setProgress(p)   0..1, forwards or backwards. The picture depends on p alone, never on how p got there.
     .tip()            { x, y } of the growing end, in CSS pixels of the canvas.      .pointAt(p)   the same for any p.
     .play() .pause()  the quiet life only: a slight sway, a few petals coming loose once p > .9. The loop stops by itself when nothing moves.
     .resize()         call it when the canvas changes size; portrait and landscape are two compositions.      .destroy()
   paintSky(canvas, { top, mid, bottom, grain, seed })      a graded sky with wood grain, painted once.
   petalSvg('petal' | 'blossom' | 'bud', seed)              one ornament as SVG markup, on a 100 x 100 sheet.

   The canvas needs a CSS size. It is drawn at the screen's pixel ratio, 2 at the most. `still: true` never moves by itself.

   Options beyond the contract, all optional:
     clear   hero    [right, bottom] in CSS pixels of the canvas, or a function returning it: where the text above the branch ends.
                     Shoots under it stay low, and the branch starts to climb to the right of it. Without it the sizes measured on
                     index.html are used (wide canvases only), so change it when the text block changes.
     blooms  scale   how many clusters of flowers the cutting carries (one for each hour, on the page).
     align   finale  0..1, where the tree stands when the canvas is wider than the tree; .5 is the middle.
     ground  finale  colour of the ground, '#14204A'; null leaves out ground, grass, houses and fallen petals.
     ratio   all     forces the pixel ratio (used in lab/ to enlarge details).
     stops   paintSky  [[0..1, '#hex'], ...] from the top down, instead of top, mid and bottom.

   Where the pictures leave room:
     hero, wide      free above and left of the line from (47% of the width, 70% of the height) to (60%, 45%); flowers lie between
                     51% and 93% of the width and start 22% from the top. The page may cut off the lowest 9%.
     hero, portrait  free above 39% of the height.
     finale          stands on the lower edge. Wide: the tree is about 60% of the canvas width high, so a taller canvas has open sky above
                     it. Portrait: about 107% of the width high. The houses are dark shapes and need a light sky behind them.
   `seed: 7` is the arrangement chosen by eye for the hero and for the finale. */

// ---------------------------------------------------------------- small maths
const TAU = Math.PI * 2, HALF = Math.PI / 2;
const { sin, cos, tan, abs, min, max, sqrt, atan, atan2, PI, hypot, floor, ceil, round, exp } = Math;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const span = (x, a, b) => clamp((x - a) / (b - a));
const soft = t => t * t * (3 - 2 * t);
const out3 = t => 1 - (1 - t) * (1 - t) * (1 - t);
function rng(seed) {
  let a = Math.imul(seed + 11, 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- inks
// One block, one flat colour. Everything in the pictures is printed with these.
const BARK = '#33213F', BARK2 = '#5A3E63', CUT = '#C493B4', LEAF = '#5DB58C', LEAF2 = '#3B8276';
const TONES = [ // the front of the bloom, the side away from the light, the flowers behind
  { rim: '#F7C5D8', plate: '#FFF6FA', heart: '#DE5C8E', vein: '#F9D5E2', back: '#F1A9C6', back2: '#F7C5D8', deep: '#DE5C8E', wine: '#8A2D5E', shade: '#E79ABB' },
  { rim: '#F0A8C4', plate: '#FBDDE8', heart: '#D34F85', vein: '#F4C0D4', back: '#E890B3', back2: '#F0A8C4', deep: '#D34F85', wine: '#7E2959', shade: '#DB7BA2' },
  { rim: '#E08BAE', plate: '#F1B9CE', heart: '#BD4279', vein: '#EA9FBD', back: '#D26E98', back2: '#E08BAE', deep: '#BD4279', wine: '#6E2350', shade: '#C65E8C' },
  // the old tree in the evening: four blocks, from the shadow inside the crown to the light on top of it; the first three print nearly flat
  { rim: '#70478A', plate: '#7A5094', heart: '#663F80', vein: '#7A5094', back: '#70478A', back2: '#7A5094', deep: '#663F80', wine: '#663F80', shade: '#5D3A75' },
  { rim: '#BE72A3', plate: '#CB80AD', heart: '#B06498', vein: '#CB80AD', back: '#BE72A3', back2: '#CB80AD', deep: '#B06498', wine: '#B06498', shade: '#A15586' },
  { rim: '#EEAFCA', plate: '#F6C3D8', heart: '#E693B7', vein: '#F6C3D8', back: '#EEAFCA', back2: '#F6C3D8', deep: '#E693B7', wine: '#E08AB0', shade: '#D586AE' },
  { rim: '#F7C5D8', plate: '#FFF4F8', heart: '#DE5C8E', vein: '#F9D5E2', back: '#F1A9C6', back2: '#F7C5D8', deep: '#DE5C8E', wine: '#8A2D5E', shade: '#E79ABB' },
];

// ---------------------------------------------------------------- the voice
function makeVoice(env, hz) {
  const n = env.length;
  const smooth = sigma => {
    const w = ceil(sigma * hz * 2.5), res = new Float32Array(n), k = [];
    for (let j = -w; j <= w; j++) k.push(exp(-0.5 * (j / (sigma * hz)) ** 2));
    for (let i = 0; i < n; i++) {
      let s = 0, c = 0;
      for (let j = -w; j <= w; j++) { const q = i + j; if (q >= 0 && q < n) { s += env[q] * k[j + w]; c += k[j + w]; } }
      res[i] = s / c;
    }
    return res;
  };
  const read = a => t => { const x = clamp(t * hz, 0, n - 1), i = x | 0; return lerp(a[i], a[min(n - 1, i + 1)], x - i); };
  const syll = smooth(0.045), phrase = smooth(0.26);
  const peaks = (from, to, gap, least = 0.26) => { // the loud syllables
    const res = [];
    for (let i = max(1, floor(from * hz)); i < min(n - 1, to * hz); i++) {
      if (syll[i] >= syll[i - 1] && syll[i] > syll[i + 1] && syll[i] > least) {
        const t = i / hz, last = res[res.length - 1];
        if (last && t - last.t < gap) { if (syll[i] > last.v) { last.t = t; last.v = syll[i]; } } else res.push({ t, v: syll[i] });
      }
    }
    return res;
  };
  return { syll: read(syll), phrase: read(phrase), peaks };
}

// ---------------------------------------------------------------- wood
// Spine: the line the voice follows. Nodes are {x, y, t, bow}; it turns at the nodes and is nearly straight between them.
function makeSpine(nodes) {
  let s = 0; const N = nodes.map((n, i) => { if (i) s += hypot(n.x - nodes[i - 1].x, n.y - nodes[i - 1].y); return { ...n, s }; });
  const seg = (key, v) => { let i = 0; while (i < N.length - 2 && N[i + 1][key] <= v) i++; return i; };
  const point = (i, f) => {
    const a = N[i], b = N[i + 1], dx = b.x - a.x, dy = b.y - a.y, len = b.s - a.s || 1, tx = dx / len, ty = dy / len, w = (b.bow || 0) * len * sin(PI * clamp(f));
    return { x: a.x + dx * f + ty * w, y: a.y + dy * f - tx * w, tx, ty, nx: ty, ny: -tx, s: a.s + len * f, t: lerp(a.t, b.t, f) };
  };
  return {
    N, len: s,
    at: t => { const i = seg('t', t); return point(i, clamp((t - N[i].t) / (N[i + 1].t - N[i].t || 1))); },
    atS: q => { const i = seg('s', q); return point(i, clamp((q - N[i].s) / (N[i + 1].s - N[i].s || 1))); },
  };
}

// Limb: the cut shape round a spine. half(point) gives the half width; collars are swellings {s, side, h, w} where something grows out.
function cutLimb(spine, half, R, { facet = 12, rough = 0.07, knuckle = 0.24, thicken = 1, collars = [], limit = Infinity, mirror = 1 } = {}) {
  const at = [];
  for (const n of spine.N) { const w = half(spine.atS(n.s)); at.push([n.s - w * 1.2, 0], [n.s, 1], [n.s + w * 1.3, 0]); }
  for (const c of collars) at.push([c.s - c.w * 1.5, 0], [c.s - c.w * 0.4, 1], [c.s + c.w * 0.5, 1], [c.s + c.w * 1.15, 0]);
  for (let s = facet; s < spine.len; s += facet * (0.7 + R() * 0.6)) at.push([s, 0]);
  at.push([0, 1], [spine.len, 1]); at.sort((a, b) => a[0] - b[0]);
  const st = [];
  for (const [s, k] of at) { if (s < 0 || s > spine.len) continue; const l = st[st.length - 1]; if (l && s - l < facet * (k ? 0.22 : 0.42)) continue; st.push(s); }
  if (spine.len - st[st.length - 1] > 0.01) st.push(spine.len);
  const wave = facet * 2.1, wob = Array.from({ length: ceil(spine.len / wave) + 3 }, () => [R() - 0.5, R() - 0.5]); // slow unevenness, one side unlike the other
  const uneven = (s, k) => { const x = s / wave, i = floor(x); return 1 + 2.6 * rough * lerp(wob[i][k], wob[i + 1][k], soft(x - i)) + (R() - 0.5) * rough * 0.7; };
  const n = st.length, L = { n, thicken, spine };
  for (const k of ['x', 'y', 'nx', 'ny', 'up', 'lo', 't', 's', 'th']) L[k] = new Float32Array(n);
  st.forEach((s, i) => {
    const a = spine.atS(s), w0 = half(a), b0 = spine.atS(max(0, s - w0 * 0.5 - facet * 0.2)), b1 = spine.atS(min(spine.len, s + w0 * 0.5 + facet * 0.2)), dx = b1.tx + b0.tx, dy = b1.ty + b0.ty, d = hypot(dx, dy) || 1;
    let w = w0; for (const q of spine.N) if (q.s > 0 && q.s < spine.len) w += w0 * (q.k ?? knuckle) * max(0, 1 - abs(s - q.s) / (w0 * 2)) ** 1.4;
    let up = w * uneven(s, 0), lo = w * uneven(s, 1), cu = 0, cl = 0;
    for (const c of collars) { const e = s < c.s ? max(0, 1 - (c.s - s) / (c.w * 1.6)) : max(0, 1 - (s - c.s) / (c.w * 1.1)); if (c.side > 0) cu = max(cu, c.h * e * e); else cl = max(cl, c.h * e * e); }
    L.x[i] = a.x; L.y[i] = a.y; L.nx[i] = mirror * dy / d; L.ny[i] = -mirror * dx / d; L.up[i] = up + cu; L.lo[i] = lo + cl; L.t[i] = a.t; L.s[i] = s; L.th[i] = min(thicken, max(thicken * 0.04, limit - a.t));
  });
  L.limit = limit; L.end = min(limit, L.t[n - 1] + thicken); return L;
}
const swell = (L, i, t) => { const a = clamp((t - L.t[i]) / L.th[i]); return 1 - (1 - a) * (1 - a); };
const reach = (L, t) => { let m = L.n - 1; while (m > 0 && L.t[m] > t) m--; return m; }; // last station already passed

function limbPath(g, L, t, a, b, dx, dy, lap = 0) { // stations a..b as they are at time t
  if (t <= L.t[a]) return false;
  const m = min(b, reach(L, t)), tip = m < L.n - 1 && m < b;
  g.beginPath();
  for (let i = a; i <= m; i++) { const w = L.up[i] * swell(L, i, t), q = i === a ? lap : 0, x = L.x[i] + L.nx[i] * w + L.ny[i] * q + dx, y = L.y[i] + L.ny[i] * w - L.nx[i] * q + dy; i === a ? g.moveTo(x, y) : g.lineTo(x, y); }
  if (tip) { const f = (t - L.t[m]) / (L.t[m + 1] - L.t[m]); g.lineTo(lerp(L.x[m], L.x[m + 1], f) + dx, lerp(L.y[m], L.y[m + 1], f) + dy); }
  for (let i = m; i >= a; i--) { const w = L.lo[i] * swell(L, i, t), q = i === a ? lap : 0; g.lineTo(L.x[i] - L.nx[i] * w + L.ny[i] * q + dx, L.y[i] - L.ny[i] * w - L.nx[i] * q + dy); }
  g.closePath(); return true;
}
function rimPath(g, L, t, a, b, reg) { // only the lit upper edge
  const m = min(b, reach(L, t)); g.beginPath();
  for (let i = a; i <= m; i++) { const w = L.up[i] * swell(L, i, t), x = L.x[i] + L.nx[i] * w, y = L.y[i] + L.ny[i] * w; i === a ? g.moveTo(x, y) : g.lineTo(x - 0.8 * reg, y - 1.15 * reg); }
  for (let i = m; i >= a; i--) { const w = (L.up[i] - 0.6) * swell(L, i, t); g.lineTo(L.x[i] + L.nx[i] * w, L.y[i] + L.ny[i] * w); }
  g.closePath(); g.fill();
}
// A knife cut, given in the limb's own measure: pairs of (distance along, height from -1 lower edge to 1 upper edge).
function addCut(L, ink, pts) {
  const q = new Float32Array(pts.length), v = new Float32Array(pts.length / 2); let s0 = 1e9, s1 = -1;
  for (let i = 0; i < pts.length; i += 2) {
    const s = clamp(pts[i], 0, L.s[L.n - 1]); let j = 0; while (j < L.n - 2 && L.s[j + 1] <= s) j++;
    q[i] = j; q[i + 1] = (s - L.s[j]) / (L.s[j + 1] - L.s[j] || 1); v[i / 2] = pts[i + 1]; s0 = min(s0, s); s1 = max(s1, s);
  }
  const T = s => L.spine.atS(s).t;
  (L.cuts ||= []).push({ ink, q, v, i: q[0], t0: min(T(s0) + L.thicken * 0.25, L.limit - L.thicken * 0.06), t1: min(T(s1) + L.thicken * 0.8, L.limit) });
}
function drawCuts(g, L, t, a, b) {
  if (!L.cuts) return;
  for (const c of L.cuts) {
    if (c.i < a || c.i >= b || t <= c.t0) continue;
    const k = t >= c.t1 ? 1 : out3((t - c.t0) / (c.t1 - c.t0)), { q, v } = c; let X = 0, Y = 0;
    g.fillStyle = c.ink; g.beginPath();
    for (let i = 0; i < v.length; i++) {
      const j = q[i * 2], f = q[i * 2 + 1], w = v[i] > 0 ? lerp(L.up[j] * swell(L, j, t), L.up[j + 1] * swell(L, j + 1, t), f) : lerp(L.lo[j] * swell(L, j, t), L.lo[j + 1] * swell(L, j + 1, t), f);
      let x = lerp(L.x[j], L.x[j + 1], f) + lerp(L.nx[j], L.nx[j + 1], f) * w * v[i], y = lerp(L.y[j], L.y[j + 1], f) + lerp(L.ny[j], L.ny[j + 1], f) * w * v[i];
      if (!i) { X = x; Y = y; g.moveTo(x, y); } else { if (k < 1) { x = lerp(X, x, k); y = lerp(Y, y, k); } g.lineTo(x, y); }
    }
    g.closePath(); g.fill();
  }
}
function drawLimb(g, L, t, reg, a = 0, b = L.n - 1) { // light block first, a hair out of register, then the dark block with its cuts
  if (t <= L.t[a]) return; g.fillStyle = BARK2;
  if (a || b < L.n - 1 || L.inner) rimPath(g, L, t, a || L.inner || 0, b, reg); else { limbPath(g, L, t, a, b, -0.8 * reg, -1.1 * reg); g.fill(); }
  g.fillStyle = BARK; limbPath(g, L, t, a, b, 0, 0, a ? 1.3 : 0); g.fill();
  drawCuts(g, L, t, a, b);
}
// Light planes that end in long spikes, thin bright slivers, and the short cross strokes (lenticels) that make cherry bark cherry bark.
function carveLimb(L, R, u, { planes = 1, slivers = 1, ticks = 1, along = false } = {}) {
  const N = along ? [{ s: 0 }, { s: L.spine.len }] : L.spine.N, wAt = s => { let j = 0; while (j < L.n - 2 && L.s[j + 1] <= s) j++; return (L.up[j] + L.lo[j]) / 2; };
  for (let k = 0; k < N.length - 1; k++) {
    const s0 = N[k].s, len = N[k + 1].s - s0; let w = wAt(s0 + len * 0.5); if (w < 2.6 * u) continue;
    const pieces = max(1, round(len / (w * 6.5)));
    for (let j = 0; j < pieces; j++) {
      if (along) { w = wAt(s0 + len * (j + 0.5) / pieces); if (w < 2.6 * u) continue; }
      const a = s0 + len * (j + 0.08 + R() * 0.12) / pieces, l = len / pieces * (0.62 + R() * 0.36), b = a + l, lo = 0.02 + R() * 0.24;
      if (R() < planes * 0.92) addCut(L, BARK2, [a, 0.62, a + l * 0.1, 0.86, a + l * 0.45, 0.9, a + l * 0.8, 0.84, b, 0.7, a + l * 0.78, 0.66, b - l * 0.08, 0.5, a + l * 0.62, 0.48, a + l * (0.74 + R() * 0.12), lerp(0.4, lo, 0.6), a + l * 0.42, 0.33, a + l * (0.5 + R() * 0.12), lo, a + l * 0.16, 0.34]);
      if (w > 4 * u && R() < slivers * 0.8) { const c = a + l * R() * 0.35, m = l * (0.22 + R() * 0.4), v = 0.62 + R() * 0.2, h = min(0.09, 1.5 * u / w); addCut(L, CUT, [c, v, c + m * 0.3, v + h, c + m, v + 0.03, c + m * 0.4, v - h * 0.4]); }
      if (w > 7 * u && R() < planes * 0.7) { const c = a + l * (0.15 + R() * 0.3), m = l * (0.3 + R() * 0.3), v = -0.35 - R() * 0.25; addCut(L, BARK2, [c, v, c + m * 0.35, v + 0.07, c + m, v - 0.02, c + m * 0.45, v - 0.05]); }
      for (let q = 0; q < ticks * w / u * 0.22; q++) {
        const c = a + R() * l, v = -0.62 + R() * 0.95, group = 1 + (R() * 2.4 | 0);
        for (let i = 0; i < group; i++) { const x = c + i * (2.6 + R() * 2) * u, h = 0.1 + R() * 0.16, m = v + (R() - 0.5) * 0.18, e = 0.75 * u; addCut(L, R() < 0.55 ? CUT : BARK2, [x, m - h, x + e, m - h * 0.2, x + e * 0.7, m + h, x - e * 0.6, m + h * 0.3]); }
      }
    }
  }
}
// A shoot is too thin for planes: one long sliver on its lit side and a few cross strokes.
function carveShoot(L, R, u) {
  const len = L.s[L.n - 1], w = L.up[0]; if (w < 1.9 * u) return;
  const lit = cos(atan2(L.ny[1], L.nx[1]) + 2.4) >= 0 ? 1 : -1; // the side that faces upper left
  for (let s = w * 3; s < len * 0.8; s += (26 + R() * 30) * u) { const m = (14 + R() * 26) * u; addCut(L, BARK2, [s, 0.7 * lit, s + m * 0.4, 0.86 * lit, s + m, 0.6 * lit, s + m * 0.4, 0.28 * lit]); }
  for (let i = 0, n = len / (15 * u); i < n; i++) { const s = w * 2 + R() * len * 0.7, v = (R() - 0.6) * 0.7, h = 0.24 + R() * 0.16, e = 0.7 * u; addCut(L, R() < 0.5 ? CUT : BARK2, [s, v - h, s + e, v, s, v + h, s - e * 0.6, v]); }
}
// Old wood: long thin cuts that run with the grain, close together on the lit side, few in the shade.
function carveFlow(L, R, u, from = 0, to = 1, density = 1) {
  const len = L.spine.len, wAt = s => { let j = 0; while (j < L.n - 2 && L.s[j + 1] <= s) j++; return (L.up[j] + L.lo[j]) / 2; };
  for (let s = from * len; s < to * len; s += (9 + R() * 12) * u) {
    const w = wAt(s); if (w < 9 * u) continue;
    for (let q = 0; q < density * w / u / 15; q++) {
      const v = 0.92 - R() ** 0.8 * 1.75, l = (26 + R() * R() * 120) * u, h = (0.5 + R() * 0.75) * u / w, d = (R() - 0.5) * 0.16; if (R() < 0.35 - v * 0.3) continue;
      addCut(L, v > 0.45 && R() < 0.16 ? CUT : BARK2, [s, v, s + l * 0.3, v + d * 0.4 + h, s + l * 0.7, v + d * 0.8 + h * 0.8, s + l, v + d, s + l * 0.6, v + d * 0.7 - h * 0.7, s + l * 0.25, v + d * 0.3 - h * 0.6]);
    }
  }
}

// ---------------------------------------------------------------- blossom
// A flower is a small model in space: five bent, notched petals round an axis. All its views (face on, three quarter, side, back,
// half open, bud), the overlaps and the unfolding follow from that model; what is printed is only its flat faces and knife cuts.
const SS = [0, 0.13, 0.28, 0.45, 0.62, 0.78, 0.9, 1], SW = [0.05, 0.105, 0.225, 0.35, 0.435, 0.45, 0.4, 0.29]; // half width along the petal
const TQ = [-1, -0.8, -0.56, -0.32, -0.12, 0, 0.12, 0.32, 0.56, 0.8, 1], TU = [0.84, 0.93, 0.985, 1, 0.968, 0.885, 0.968, 1, 0.985, 0.93, 0.84]; // the notched tip
const NS = SS.length, NT = TQ.length;
const read = (xs, ys, x) => { let i = 0; const n = xs.length - 2; while (i < n && x > xs[i + 1]) i++; const f = (x - xs[i]) / (xs[i + 1] - xs[i]); return ys[i] + (ys[i + 1] - ys[i]) * (f < 0 ? 0 : f > 1 ? 1 : f); };
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => round(lerp(v, q[i], t)).toString(16).padStart(2, '0')).join(''); };
for (const T of TONES) T.turn = Array.from({ length: 9 }, (_, i) => mix(T.deep, T.back, i / 8)); // a bud is dark; it pales as it opens

function makeFlower(R, size, ax, ay, az, tone = 0, full = 1) {
  const n = hypot(ax, ay, az) || 1, petals = [], m = 13 + (R() * 6 | 0), st = new Float32Array(m * 3), j = () => (R() - 0.5) * 0.1;
  for (let i = 0; i < 5; i++) {
    const notch = 0.55 + R() * 0.75, w = [0.46 + j(), 0.27 + j(), 0.5 + j(), 0.25 + j(), 0.47 + j(), 0.23 + j(), 0.49 + j(), 0.27 + j(), 0.44 + j()];
    petals.push({
      phi: i * TAU / 5 + (R() - 0.5) * 0.22, len: 0.92 + R() * 0.15, wid: 0.96 + R() * 0.17, notch, bend: (R() - 0.62) * 0.5, lag: R() * 0.17, over: R() * 0.04 + i * 0.012,
      plate: template([w[0], -0.8, w[1], -0.6, w[2], -0.42, w[3], -0.26, w[4], -0.08, w[5], 0.08, w[6], 0.26, w[7], 0.44, w[8], 0.62, 0.42, 0.8, 0.63, 0.875, 0.78, 0.885, 0.9, 0.86, 0.95, 0.78, 0.957, 0.55, 0.955, 0.32, 0.945, 0.12, 0.925, 0, 0.945, -0.12, 0.955, -0.32, 0.957, -0.55, 0.95, -0.78, 0.9, -0.86, 0.78, -0.885, 0.63, -0.875], notch),
      heart: template([0, -1, 0.13, -0.9, 0.27 + j(), -0.55, 0.16, -0.34, 0.38 + 2 * j(), -0.05, 0.16, 0.2, 0.3 + 2 * j(), 0.5, 0.13, 0.9, 0, 1], notch),
    });
  }
  for (let i = 0; i < m; i++) { st[i * 3] = i * TAU / m + (R() - 0.5) * 0.4; st[i * 3 + 1] = 0.2 + R() * 0.75; st[i * 3 + 2] = 0.34 + R() * 0.25; }
  return { size, ax: ax / n, ay: ay / n, az: az / n, roll: R() * TAU, petals, st, tone, full };
}

// Points of a petal are given as (s along, q across). What only depends on the shape is worked out once: how far the tip reaches at q,
// how wide the petal is at s, and between which two stations s lies.
const NU = 16, ST = 6;
function template(pts, notch = 1) {
  const n = pts.length / 2, a = new Float32Array(n * ST);
  for (let i = 0; i < n; i++) { const s = pts[i * 2], q = pts[i * 2 + 1]; let j = 0; while (j < NS - 2 && s > SS[j + 1]) j++; a.set([s, q, tipAt(q, notch), read(SS, SW, s), j, (s - SS[j]) / (SS[j + 1] - SS[j])], i * ST); }
  return a;
}
const tipAt = (q, notch) => { const U = read(TQ, TU, q); return q > -0.32 && q < 0.32 ? 1 + (U - 1) * notch : U; };
const VEIN = [[0.5, -0.36, 0.86, -0.42, 0.5, -0.3], [0.44, 0.02, 0.8, 0.04, 0.44, 0.09], [0.52, 0.36, 0.84, 0.45, 0.52, 0.43]].map(p => template(p));
const BACK = [0.36, -0.7, 0.62, -0.5, 0.42, -0.34, 0.66, -0.08, 0.46, 0.06, 0.64, 0.3, 0.4, 0.46, 0.58, 0.72, 0.8, 0.84, 0.94, 0.72, 0.95, 0.35, 0.92, 0, 0.95, -0.35, 0.94, -0.72, 0.8, -0.84], DEEPEST = [0, -1, 0.3, -0.5, 0.18, -0.24, 0.5, -0.02, 0.2, 0.22, 0.34, 0.5, 0, 1];
const BACKCUT = template(BACK), BACKDEEP = template(DEEPEST), BUDLIGHT = template([0.3, -0.5, 0.62, -0.62, 0.86, -0.3, 0.6, -0.34]);

// scratch space, so that nothing is allocated while a flower is being drawn
const A = Array.from({ length: 5 }, () => ({ p: null, e: 0, rx: 0, ry: 0, rz: 0, tx: 0, ty: 0, tz: 0, a: 0, k: 0, c0: 0, s0: 0, rho: 1, len: 1, d: 0, C: new Float32Array(NU + 2), N: new Float32Array(NU + 2), f: new Float32Array(NS), out: new Float32Array(120), n0: 0, n1: 0, show0: false, show1: false }));
const order = [0, 1, 2, 3, 4], F = { x: 0, y: 0, L: 1, ax: 0, ay: 0, az: 1, ux: 1, uy: 0, vx: 0, vy: 1, vz: 0 };
let X = 0, Y = 0, D = 0;
function place(P, u, x) { // u along the bent middle line, x across: the point on the picture plane
  const v = u * NU, i = v | 0, f = v - i, c = P.C[i] + (P.C[i + 1] - P.C[i]) * f, n = P.N[i] + (P.N[i + 1] - P.N[i]) * f, psi = x / P.rho;
  const lat = P.rho * sin(psi) * P.len, up = P.rho * (1 - cos(psi)), r = 0.05 + ((P.c0 - c) / P.k - up * c) * P.len, z = ((n - P.s0) / P.k + up * n) * P.len;
  X = F.x + F.L * (r * P.rx + lat * P.tx + z * F.ax); Y = F.y + F.L * (r * P.ry + lat * P.ty + z * F.ay); D = r * P.rz + lat * P.tz + z * F.az;
}
const spot = (P, s, q) => place(P, s * tipAt(q, P.p.notch), q * read(SS, SW, s) * P.p.wid);
function outline(P, inner, at) { // the visible part of one face of a petal, as points kept in P.out
  const left = P.tz >= 0 === inner, o = P.out, wid = P.p.wid, n0 = at; let area = 0;
  for (let i = 0; i < NS; i++) { const f = P.f[i], a = left ? -1 : f; area += (left ? f : 1) - a; place(P, SS[i] * tipAt(a, P.p.notch), a * SW[i] * wid); o[at++] = X; o[at++] = Y; }
  const f = P.f[NS - 1], a = left ? -1 : f, b = left ? f : 1;
  for (let i = 0; i < NT; i++) if (TQ[i] > a && TQ[i] < b) { place(P, 1 + (TU[i] - 1) * (i > 3 && i < 7 ? P.p.notch : 1), TQ[i] * SW[NS - 1] * wid); o[at++] = X; o[at++] = Y; }
  for (let i = NS - 1; i >= 0; i--) { const q = left ? P.f[i] : 1; place(P, SS[i] * tipAt(q, P.p.notch), q * SW[i] * wid); o[at++] = X; o[at++] = Y; }
  if (inner) { P.show1 = area > 0.06; P.n1 = at; } else { P.show0 = area > 0.06; P.n0 = at; } return at;
}
function trace(g, P, inner, dx = 0, dy = 0) { const o = P.out, b = inner ? P.n1 : P.n0; let i = inner ? P.n0 : 0; g.moveTo(o[i] + dx, o[i + 1] + dy); for (i += 2; i < b; i += 2) g.lineTo(o[i] + dx, o[i + 1] + dy); g.closePath(); }
function cut(g, P, inner, a, mx, my, more = false) { // a knife cut on one face, kept inside its visible part
  const left = P.tz >= 0 === inner, wid = P.p.wid; if (!more) g.beginPath();
  for (let i = 0; i < a.length; i += ST) {
    const j = a[i + 4], f = P.f[j] + (P.f[j + 1] - P.f[j]) * a[i + 5]; let q = a[i + 1], U = a[i + 2]; if (left ? q > f : q < f) { q = f; U = tipAt(q, P.p.notch); }
    place(P, a[i] * U, q * a[i + 3] * wid); i ? g.lineTo(X + mx, Y + my) : g.moveTo(X + mx, Y + my);
  }
  g.closePath(); if (!more) g.fill();
}

function calyx(g, T, f, o, flat) {
  const { x, y, L, ax, ay, ux, uy, vx, vy } = F, h = hypot(ax, ay), wing = lerp(0.3, 1.75, soft(clamp(o)));
  g.fillStyle = flat || T.wine;
  if (h > 0.12) {
    const px = -ay / h * L, py = ax / h * L, bx = -ax * L, by = -ay * L;
    g.beginPath(); g.moveTo(x + px * 0.09, y + py * 0.09); g.lineTo(x + px * 0.1 + bx * 0.14, y + py * 0.1 + by * 0.14); g.lineTo(x + px * 0.035 + bx * 0.34, y + py * 0.035 + by * 0.34);
    g.lineTo(x - px * 0.035 + bx * 0.34, y - py * 0.035 + by * 0.34); g.lineTo(x - px * 0.1 + bx * 0.14, y - py * 0.1 + by * 0.14); g.lineTo(x - px * 0.09, y - py * 0.09); g.closePath(); g.fill();
  }
  for (let i = 0; i < 5; i++) {
    const phi = f.roll + (i + 0.5) * TAU / 5, c = cos(phi), s = sin(phi), rx = c * ux + s * vx, ry = c * uy + s * vy, tx = -s * ux + c * vx, ty = -s * uy + c * vy;
    g.beginPath();
    for (let q = 0; q < 5; q++) { const l = [0, 0.19, 0.4, 0.19, 0][q], w = [-0.07, -0.085, 0, 0.085, 0.07][q], r = 0.06 + sin(wing) * l, z = cos(wing) * l, a = x + L * (r * rx + w * tx + z * ax), b = y + L * (r * ry + w * ty + z * ay); q ? g.lineTo(a, b) : g.moveTo(a, b); }
    g.closePath(); g.fill();
  }
}
function stamens(g, T, f, o) {
  const k = span(o, 0.42, 0.9), { x, y, L, ax, ay, ux, uy, vx, vy } = F, s = f.st, rad = max(0.55, L * 0.031); if (!k) return;
  g.fillStyle = T.heart; g.beginPath(); g.arc(x + L * 0.03 * ax, y + L * 0.03 * ay, L * 0.085, 0, TAU); g.fill();
  g.strokeStyle = T.heart; g.lineWidth = max(0.5, L * 0.02); g.beginPath();
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < s.length; i += 3) {
      const c = cos(s[i] + f.roll), n = sin(s[i] + f.roll), r = 0.03 + sin(s[i + 1]) * s[i + 2] * k, z = 0.05 + cos(s[i + 1]) * s[i + 2] * k;
      const a = x + L * (r * (c * ux + n * vx) + z * ax), b = y + L * (r * (c * uy + n * vy) + z * ay);
      if (pass) { g.moveTo(a + rad, b); g.arc(a, b, rad, 0, TAU); } else { g.moveTo(x + L * 0.05 * ax, y + L * 0.05 * ay); g.lineTo(a, b); }
    }
    if (pass) g.fill(); else { g.stroke(); g.fillStyle = T.wine; g.beginPath(); }
  }
  if (f.az > 0.45 && L > 14) { g.fillStyle = LEAF; g.beginPath(); g.arc(x + L * 0.08 * ax, y + L * 0.08 * ay, L * 0.042, 0, TAU); g.fill(); }
}
// o: 0 bud .. 1 open. shade: first print its whole silhouette in one ink, a little lower, only on what is already printed there.
// flat: print nothing but the silhouette.
function drawFlower(g, f, x, y, o, k = 1, shade = null, flat = null) {
  const T = TONES[f.tone], { ax, ay, az } = f, h = hypot(ax, ay), L = f.size * k, np = f.petals.length;
  F.x = x; F.y = y; F.L = L; F.ax = ax; F.ay = ay; F.az = az;
  if (h > 0.02) { F.ux = -ay / h; F.uy = ax / h; F.vx = -az * ax / h; F.vy = -az * ay / h; F.vz = h; } else { F.ux = 1; F.uy = 0; F.vx = 0; F.vy = 1; F.vz = 0; }
  for (let i = 0; i < np; i++) {
    const P = A[i], p = f.petals[i], e = P.e = soft(clamp(o * 1.17 - p.lag)), phi = p.phi + f.roll, c = cos(phi), s = sin(phi), th1 = lerp(-0.62, 1.6 + p.bend, e);
    P.p = p; P.rx = c * F.ux + s * F.vx; P.ry = c * F.uy + s * F.vy; P.rz = s * F.vz; P.tx = -s * F.ux + c * F.vx; P.ty = -s * F.uy + c * F.vy; P.tz = c * F.vz;
    P.a = lerp(0.3, 1.3, e); P.k = th1 - P.a; if (abs(P.k) < 1e-3) P.k = 1e-3; P.c0 = cos(P.a); P.s0 = sin(P.a); P.rho = lerp(0.2, 1.1, e); P.len = p.len * lerp(0.6, 1, e);
    for (let q = 0; q < NU + 2; q++) { const th = P.a + P.k * q / NU; P.C[q] = cos(th); P.N[q] = sin(th); }
    for (let q = 0; q < NS; q++) { const th = P.a + P.k * SS[q] * 0.95, d = atan2(P.tz, sin(th) * F.az - cos(th) * P.rz), psi = (P.tz >= 0 ? HALF : -HALF) - d; P.f[q] = clamp(psi * P.rho / (SW[q] * p.wid), -1, 1); } // where, across the petal, its surface turns away from the eye
    outline(P, true, outline(P, false, 0)); spot(P, 0.62, 0); P.d = D + p.over;
  }
  const sil = flat || shade;
  if (sil) {
    const dx = flat ? 0 : f.size * 0.05, dy = flat ? 0 : f.size * 0.075; if (!flat) g.globalCompositeOperation = 'source-atop'; g.fillStyle = sil;
    for (let q = 0; q < 2; q++) { g.beginPath(); for (let i = 0; i < np; i++) if (q ? A[i].show1 : A[i].show0) trace(g, A[i], !!q, dx, dy); g.fill(); }
    F.x += dx; F.y += dy; calyx(g, T, f, o, sil); F.x = x; F.y = y; if (flat) return; g.globalCompositeOperation = 'source-over';
  }
  for (let i = 0; i < np; i++) order[i] = i;
  for (let i = 1; i < np; i++) { const q = order[i]; let j = i - 1; while (j >= 0 && A[order[j]].d > A[q].d) { order[j + 1] = order[j]; j--; } order[j + 1] = q; }
  const reg = L * 0.02, front = az > 0.12; let done = false;
  if (front) calyx(g, T, f, o, null);
  for (let i = 0; i < np; i++) {
    const P = A[order[i]], e = P.e;
    if (!done && P.d > 0.12 * az + 0.17) { done = true; stamens(g, T, f, o); }
    if (P.show0) {
      g.fillStyle = T.turn[round(clamp((e - 0.1) * 2.2) * 8)]; g.beginPath(); trace(g, P, false); g.fill();
      if (e > 0.25 && L > 7) { g.fillStyle = T.back2; cut(g, P, false, BACKCUT, -reg, -reg); g.fillStyle = T.deep; cut(g, P, false, BACKDEEP, reg * 0.5, 0); }
      else if (e < 0.3) { g.fillStyle = T.back; cut(g, P, false, BUDLIGHT, 0, 0); }
    }
    if (P.show1) {
      g.fillStyle = T.rim; g.beginPath(); trace(g, P, true); g.fill();
      if (L > 5) {
        g.fillStyle = T.plate; cut(g, P, true, P.p.plate, -reg, -reg);
        if (L > 20 && e > 0.6) { g.fillStyle = T.vein; g.beginPath(); for (let v = 0; v < 3; v++) cut(g, P, true, VEIN[v], 0, 0, true); g.fill(); }
        g.fillStyle = T.heart; cut(g, P, true, P.p.heart, reg, reg * 0.4);
      }
    }
  }
  if (!done && az > -0.2) stamens(g, T, f, o);
  if (!front) calyx(g, T, f, o, null);
}
// a closed winter bud: a slim cone, dark scales below, rose where they part
function drawBud(g, x, y, ang, size, k, ink = '#D34F85') {
  const c = cos(ang) * size * k, s = sin(ang) * size * k, P = (l, w) => { X = x + c * l - s * w; Y = y + s * l + c * w; };
  g.fillStyle = BARK; g.beginPath(); P(-0.2, 0.1); g.moveTo(X, Y); P(0.22, 0.2); g.lineTo(X, Y); P(0.5, 0.19); g.lineTo(X, Y); P(0.86, 0.04); g.lineTo(X, Y); P(0.5, -0.19); g.lineTo(X, Y); P(0.22, -0.2); g.lineTo(X, Y); P(-0.2, -0.1); g.lineTo(X, Y); g.closePath(); g.fill();
  g.fillStyle = ink; g.beginPath(); P(0.4, 0.21); g.moveTo(X, Y); P(0.68, 0.16); g.lineTo(X, Y); P(1.16, 0); g.lineTo(X, Y); P(0.72, -0.17); g.lineTo(X, Y); P(0.58, -0.02); g.lineTo(X, Y); g.closePath(); g.fill();
}
// a flowering spur: short, knuckled, ringed by the scars of earlier years
function drawSpur(g, q, k) {
  const c = cos(q.a) * k, s = sin(q.a) * k, l = q.l, w = q.w, P = (a, b) => { X = q.x + c * a - s * b; Y = q.y + s * a + c * b; };
  g.fillStyle = BARK; g.beginPath(); P(-w, w * 1.5); g.moveTo(X, Y); P(l * 0.3, w * 0.8); g.lineTo(X, Y); P(l * 0.55, w * 1.05); g.lineTo(X, Y); P(l * 0.72, w * 0.8); g.lineTo(X, Y); P(l * 0.95, w * 1.2); g.lineTo(X, Y); P(l * 1.12, 0); g.lineTo(X, Y); P(l * 0.95, -w * 1.2); g.lineTo(X, Y); P(l * 0.72, -w * 0.8); g.lineTo(X, Y); P(l * 0.55, -w * 1.05); g.lineTo(X, Y); P(l * 0.3, -w * 0.8); g.lineTo(X, Y); P(-w, -w * 1.5); g.lineTo(X, Y); g.closePath(); g.fill();
}

// ---------------------------------------------------------------- growing things out of the wood
let SEC = 1; // one second of growth, in the time of the drawing being printed
// Shoot: a young twig. It leaves the wood at a slant and turns towards the light, with a small change of direction at every bud.
function growShoot(R, u, x, y, dir0, dir1, h, w, t0, dur, { gap = 26, zig = 0.16, turn = 0.42, tipw = 0.4, thicken = 0.9, flare = 0.9 } = {}) {
  const n = max(2, round(h / (gap * u))), nodes = [{ x, y, t: t0 }], joints = []; let side = R() < 0.5 ? 1 : -1;
  for (let i = 1; i <= n; i++) {
    const f = i / n, step = h / n * (0.86 + R() * 0.28), dir = lerp(dir0, dir1, clamp((i - 0.5) / n / turn)) + side * zig * (0.6 + R() * 0.8) * (i > 1 ? 1 : 0.3), l = nodes[i - 1];
    nodes.push({ x: l.x + cos(dir) * step, y: l.y + sin(dir) * step, t: t0 + dur * f, bow: (R() - 0.5) * 0.06, k: 0.42 });
    joints.push({ x: nodes[i].x, y: nodes[i].y, t: t0 + dur * f, dir, side, f }); side = -side;
  }
  const spine = makeSpine(nodes), L = cutLimb(spine, a => lerp(w, w * tipw, a.s / spine.len) * (1 + flare * max(0, 1 - a.s / (w * 4)) ** 2), R, { facet: 9 * u, rough: 0.1, thicken });
  return { L, joints };
}
// Umbel: the way cherry flowers sit, a handful of stalks from one spur, each flower looking out along its own stalk.
function umbel(R, u, x, y, dir, n, size, tone, t, { wide = 2.5, full = 1, late = 0.13, dur = 1.5, eye = 0.35, long = 1, sag = 0.07 } = {}) {
  const res = [];
  for (let j = 0; j < n; j++) {
    const a = dir + (n > 1 ? (j / (n - 1) - 0.5) * wide : 0) + (R() - 0.5) * 0.5, b = lerp(-0.35, 1.25, R()) * (n > 1 ? 1 : 0.7) + eye * 0.4, L = size * u * (0.86 + R() * 0.28), len = L * (0.6 + R() * 0.5) * long;
    const cb = cos(b), px = cos(a) * cb, py = sin(a) * cb, pz = sin(b), f = makeFlower(R, L, px, py - 0.06 + sag * 1.6, pz + eye, typeof tone === 'function' ? tone(R) : tone, typeof full === 'function' ? full(R) : full);
    const fx = x + px * len, fy = y + py * len + len * sag, ex = fx - f.ax * L * 0.3, ey = fy - f.ay * L * 0.3; // the stalk ends at the flower's cup
    res.push({ f, z: pz, sx: x, sy: y, x: fx, y: fy, ex, ey, cx: ex - f.ax * len * 0.42, cy: ey - f.ay * len * 0.42 });
  }
  res.sort((p, q) => p.z - q.z).forEach((q, j) => { q.ts = t + j * 0.05; q.to = t + 0.45 + j * late; q.dur = dur; q.t1 = q.to + dur; });
  return res;
}
function drawStem(g, q, t, u) {
  const k = out3(span(t, q.ts, q.ts + 0.5 * SEC)); if (k <= 0) return;
  g.strokeStyle = TONES[q.f.tone].wine; g.lineWidth = max(0.7, 1.4 * u); g.beginPath(); g.moveTo(q.sx, q.sy);
  const ax = lerp(q.sx, q.cx, k), ay = lerp(q.sy, q.cy, k); g.quadraticCurveTo(ax, ay, lerp(ax, lerp(q.cx, q.ex, k), k), lerp(ay, lerp(q.cy, q.ey, k), k)); g.stroke(); // the curve, cut at k
}
const S = { k: 0, o: 0 };
function flowerState(q, t) { S.k = out3(span(t, q.ts, q.ts + 0.6 * SEC)); S.o = q.f.full * soft(span(t, q.to, q.t1)); return t > q.ts; }
function drawBloom(g, q, t, shade) {
  if (!flowerState(q, t)) return; const { f } = q;
  drawFlower(g, f, lerp(q.sx, q.x, S.k), lerp(q.sy, q.y, S.k), S.o, lerp(0.35, 1, S.k), shade ? TONES[f.tone].shade : null);
}
const budAt = (g, b, t) => { const k = out3(span(t, b.t, b.t + 0.55 * SEC)); if (k > 0) drawBud(g, b.x, b.y, b.a, b.s, k, b.ink); };
// a young leaf, folded along its rib: two halves in two tones, opening as it grows
function drawLeaf(g, q, k) {
  const c = cos(q.a) * q.s * lerp(0.35, 1, k), s = sin(q.a) * q.s * lerp(0.35, 1, k), w = lerp(0.07, 0.31, k), e = q.flip ? -1 : 1, P = (l, a) => { const b = (a * w + 0.13 * l * l) * e; X = q.x + c * l - s * b; Y = q.y + s * l + c * b; };
  for (let i = 0; i < 2; i++) { const m = i ? -1 : 0.82; g.fillStyle = i ? LEAF2 : LEAF; g.beginPath(); P(-0.12, 0); g.moveTo(X, Y); P(0.14, m * 0.5); g.lineTo(X, Y); P(0.36, m * 0.98); g.lineTo(X, Y); P(0.52, m); g.lineTo(X, Y); P(0.76, m * 0.66); g.lineTo(X, Y); P(0.98, m * 0.22); g.lineTo(X, Y); P(1.24, 0); g.lineTo(X, Y); P(0.6, 0); g.lineTo(X, Y); g.closePath(); g.fill(); }
}
const leafAt = (g, q, t) => { const k = out3(span(t, q.t, q.t + 1.1 * SEC)); if (k > 0) drawLeaf(g, q, k); };
// where a side branch was sawn off long ago: the pale face of the cut
function drawCap(g, q, k) {
  const c = cos(q.a), s = sin(q.a);
  for (let i = 0; i < 3; i++) { const f = [1, 0.62, 0.3][i] * k; g.fillStyle = i === 1 ? BARK2 : CUT; g.beginPath(); g.ellipse(q.x + c * q.w * 0.06 * i, q.y + s * q.w * 0.06 * i, q.w * 0.36 * f, q.w * f, q.a, 0, TAU); g.fill(); }
}

// ---------------------------------------------------------------- the branch, composed by hand
// [second, x, y] on a 1440 x 900 sheet and on a 390 x 844 one. The branch turns where the voice pauses.
const WIDE = [[0, -34, 737], [1.6, 56, 741], [3.7, 140, 759], [5.4, 202, 768], [6.6, 250, 750], [9.6, 366, 744], [11.2, 422, 730], [13.9, 526, 758], [14.6, 556, 739], [16.75, 642, 750], [18.05, 694, 708], [18.7, 720, 713], [20.55, 790, 645], [22.65, 872, 620], [24.2, 954, 556], [26.65, 1104, 541], [28.0, 1188, 495], [28.8, 1230, 492], [30.45, 1312, 447], [31, 1344, 414]];
const TALL = [[0, -16, 640], [1.6, 12, 661], [3.7, 34, 701], [5.4, 49, 727], [6.6, 63, 733], [9.6, 94, 769], [11.2, 111, 770], [13.9, 140, 789], [14.6, 150, 777], [16.75, 170, 764], [18.05, 182, 737], [18.7, 189, 736], [20.55, 203, 703], [22.65, 219, 686], [24.2, 242, 648], [26.65, 290, 638], [28.0, 314, 607], [28.8, 328, 603], [30.45, 354, 566], [31, 366, 536]];
// The bloom: [second, kind, length, lean in degrees, flowers, size, tone, 1 = only on the wide sheet]. Heights follow the loudness of that moment.
// Printed in this order. Upright shoots and side limbs go behind the main limb, clusters that sit on it or hang under it in front.
const BLOOM = [
  [23.3, 'up', 178, -14, 2, 29, 2], [24.55, 'up', 262, -8, 2, 29, 1, 1], [25.7, 'up', 316, 0, 2, 30, 2], [27.0, 'up', 236, 5, 2, 29, 1, 1], [28.45, 'up', 168, 16, 2, 28, 2, 1],
  [25.75, 'side', 122, 33, 2, 31, 1],
  [12.4, 'early', 15, -16, 2, 21, 0], [17.5, 'early', 13, 12, 1, 21, 0, 1], [19.6, 'up', 86, -10, 1, 27, 0], [21.3, 'up', 112, -12, 1, 29, 0, 1],
  [22.35, 'up', 92, -20, 1, 30, 0], [23.9, 'up', 172, -13, 2, 36, 0], [25.0, 'up', 214, -4, 2, 38, 0], [26.2, 'up', 288, 1, 2, 38, 0, 1], [27.4, 'up', 176, 10, 2, 37, 0], [27.95, 'up', 252, 5, 2, 36, 0], [29.05, 'up', 112, 18, 1, 31, 0, 1],
  [23.45, 'under', 9, 0, 3, 33, 1], [25.3, 'under', 10, -10, 4, 34, 1, 1], [27.5, 'under', 10, 10, 4, 34, 1],
  [22.95, 'sit', 9, -26, 3, 39, 0], [24.4, 'sit', 9, 4, 3, 36, 0, 1], [25.75, 'sit', 10, -8, 4, 45, 0], [26.7, 'sit', 9, 12, 3, 36, 0, 1], [28.3, 'sit', 9, 8, 3, 35, 0],
];
const SAWN = [[3.6, 1, -30, 24, 9.5], [9.5, -1, 34, 21, 8]]; // side branches that were cut off, in two of the pauses: [second, side, lean, length, half width]
const BUDS = Array.from({ length: 7 }, (_, i) => mix('#66325C', '#D9558A', i / 6)); // winter at the start of the recording, spring at the end

function planBranch(W, H, voice, from, to, seed, o) {
  let R = rng(seed); const wide = W / H > 0.95, sheet = wide ? WIDE : TALL, sw = wide ? 1440 : 390, sh = wide ? 900 : 844, T = (to - from) / 31;
  const u = wide ? sqrt(W / sw * H / sh) : 0.6 * W / sw, tt = t => from + t * T;
  // The text above the branch ends here: [right, bottom]. Without the option, the sizes measured on the page itself.
  const clear = (typeof o.clear === 'function' ? o.clear() : o.clear) || (wide ? [max(W * 0.472, W > 1100 ? (W < 1700 ? 640 + W * 0.026 : 880) : 0), H * (0.702 + 0.05 * clamp((700 - H) / 60))] : [0, 0]);
  // Where the text reaches far to the right the branch rises later: its line is pushed along there, most of all where it starts to climb.
  const push = wide ? clamp(clear[0] + 18 * u - W * 0.505, 0, W * 0.11) : 0, along = x => x / sw * W + push * soft(span(x, 380, 700)) * (1 - soft(span(x, 800, 1290)));
  const roomAt = a => (a.x < clear[0] + 16 * u ? clamp((a.y - clear[1] - 15 * u) / (118 * u), 0.12, 1) : 1); // how much of its height a shoot may have there, to stay under the text
  const spine = makeSpine(sheet.map(([t, x, y], i) => ({ t: tt(t), x: along(x), y: y / sh * H, bow: i ? (R() - 0.5) * 0.09 : 0 })));
  const base = a => read([0, 0.45, 0.73, 0.9, 1], wide ? [29, 18.5, 11.5, 5.4, 1.3] : [22, 16.5, 11, 5.4, 1.3], (a.t - from) / (to - from)) * u * (0.58 + 0.76 * voice.phrase(a.t));
  const bars = [], collars = [], sprays = [];
  const buds = (joints, awake) => { // small buds up the shoot, a stronger one at its end; they swell and redden from left to right
    const res = [], ink = BUDS[round(awake * 6)], z = lerp(0.74, 1.06, awake) * u;
    for (const j of joints) if (j.f < 0.99) { if (R() < 0.7) res.push({ x: j.x, y: j.y, a: j.dir + j.side * (0.5 + R() * 0.25), s: (5 + R() * 2) * z, t: j.t + 0.3, ink }); }
      else { if (R() < 0.5) res.push({ x: j.x - cos(j.dir) * 3 * u, y: j.y - sin(j.dir) * 3 * u, a: j.dir + j.side * 0.5, s: 6 * z, t: j.t + 0.3, ink }); res.push({ x: j.x, y: j.y, a: j.dir, s: (8 + R() * 2.4) * z, t: j.t + 0.25, ink }); }
    return res;
  };
  // bars of the wave: one upright shoot for each loud syllable, as tall as it was loud
  const speed = spine.len / (to - from); let k = 0;
  for (const q of voice.peaks(from, to, max(0.16, (wide ? 10.5 : 12) * u / speed), 0.22)) {
    const s31 = (q.t - from) / T; if (s31 > 22.2 && s31 < 29.1) continue; if (s31 > 29 && k % 2) { k++; continue; }
    if (BLOOM.some(b => b[1] === 'early' && (wide || !b[7]) && abs(b[0] - s31) < 0.42)) continue;
    R = rng(seed * 31 + round(q.t * 40)); const a = spine.at(q.t), w = base(a), young = (q.t - from) / (to - from), up = ++k % 5 !== 0, v = clamp((q.v - 0.24) / 0.72) ** 1.55, awake = soft(span(s31, 4, 24));
    const room = roomAt(a);
    const h = (up ? lerp(9, lerp(118, 92, young), v) * room : lerp(8, 34, v)) * u, tw = min(w * 0.5, lerp(1.4, up ? 3.7 : 2.6, R() * 0.35 + v * 0.65) * u), tang = atan2(a.ty, a.tx);
    const d1 = up ? -HALF + (R() - 0.4) * 0.24 : HALF - 0.4 + (R() - 0.5) * 0.7, d0 = up ? lerp(tang, -HALF, 0.5) : lerp(tang, HALF, 0.55);
    const grown = growShoot(R, u, a.x + a.nx * (up ? 1 : -1) * w * 0.5, a.y + a.ny * (up ? 1 : -1) * w * 0.5, d0, d1, h + w * 0.4, tw, q.t, 0.4 + h / u * 0.005, { gap: up ? 22 : 13, zig: 0.13, turn: 0.32 });
    collars.push({ s: a.s, side: up ? 1 : -1, h: tw * 1.3, w: tw * 2.4 });
    carveShoot(grown.L, R, u); const bar = { shoots: [grown.L], buds: buds(grown.joints, awake), t: q.t };
    if (up && h > 70 * u && R() < 0.5) { // a fork
      const j = grown.joints[max(0, floor(grown.joints.length * 0.42))], f = growShoot(R, u, j.x, j.y, j.dir + j.side * 0.75, -HALF + j.side * 0.16, h * (0.3 + R() * 0.2), tw * 0.62, j.t, 0.4, { gap: 20, zig: 0.12, turn: 0.4 });
      bar.shoots.unshift(f.L); bar.buds = bar.buds.filter(b => b.x !== j.x); bar.buds.push(...buds(f.joints, awake));
    }
    bar.end = max(...bar.shoots.map(L => L.end), ...bar.buds.map(b => b.t + 0.55)); bars.push(bar);
  }
  for (const [t31, side, lean, len, wd] of SAWN) {
    const t = tt(t31), a = spine.at(t), w = base(a), d = (side > 0 ? -HALF : HALF) + lean * PI / 180, l = len * u + w, q = wd * u, x = a.x + cos(d) * l, y = a.y + sin(d) * l;
    const S = makeSpine([{ x: a.x, y: a.y, t }, { x: lerp(a.x, x, 0.6), y: lerp(a.y, y, 0.6), t: t + 0.4, k: 0 }, { x, y, t: t + 0.6 }]), L = cutLimb(S, p => q * (1.12 - 0.3 * sin(PI * p.s / S.len)), R, { facet: 7 * u, rough: 0.1 });
    collars.push({ s: a.s, side, h: q * 0.8, w: q * 2.1 }); bars.push({ shoots: [L], buds: [], caps: [{ x, y, a: d, w: q * 1.12, t: t + 0.6 }], t, end: L.end + 0.6 });
  }
  for (const [t31, kind, h0, lean, n, size, tone, wideOnly] of BLOOM) {
    if (wideOnly && !wide) continue; R = rng(seed * 97 + round(t31 * 100));
    const t = tt(t31), a = spine.at(t), w = base(a), tang = atan2(a.ty, a.tx), h = h0 * u, long = kind === 'up' || kind === 'side', sgn = kind === 'under' || kind === 'side' ? -1 : 1, first = t31 < 22;
    if (kind === 'early' && roomAt(a) < 0.46) continue;
    const flowers = [], spurs = [], leaves = [], sp = { shoots: [], flowers, spurs, leaves, buds: [], behind: long, phase: a.x * 0.006 + R() * 0.9, amp: long ? 0.009 : 0.02, t0: t };
    const leaf = (x, y, dir, s, at) => leaves.push({ x, y, a: dir, s: s * u, t: at, flip: R() < 0.5 });
    if (long) {
      const dir = kind === 'up' ? -HALF + lean * PI / 180 : tang + lean * PI / 180, tw = lerp(2.7, 4.3, h0 / 300) * u; sp.x = a.x; sp.y = a.y;
      const s = growShoot(R, u, a.x, a.y, kind === 'up' ? lerp(tang, dir, 0.55) : tang + 0.95, dir, h + w, tw, t, 1.05, { gap: 37, zig: 0.17, turn: 0.32, tipw: 0.42 });
      carveShoot(s.L, R, u); sp.shoots.push(s.L); collars.push({ s: a.s, side: sgn, h: tw * 1.4, w: tw * 2.8 });
      for (const j of s.joints) {
        if (j.f < (kind === 'up' ? 0.34 : 0.24)) continue; const tipd = j.f > 0.99, len = (tipd ? 4 : 7 + R() * 4) * u;
        const m = first || j.f > 0.78 ? 1 : max(1, n - (R() < 0.3 ? 1 : 0) + (R() < 0.25 ? 1 : 0)), d = tipd ? j.dir : kind === 'up' ? j.dir + j.side * 1.05 : HALF - 0.2 + j.side * 0.5, ex = j.x + cos(d) * len, ey = j.y + sin(d) * len;
        const full = tipd ? r => (r() < 0.6 ? 0.05 : 0.3) : j.f > 0.72 ? r => (r() < 0.5 ? 0.4 : 0.75) : r => (r() < 0.1 ? 0.55 : 1);
        spurs.push({ x: j.x, y: j.y, a: d, l: len, w: (tipd ? 1.5 : 2.3) * u, t: j.t });
        flowers.push(...umbel(R, u, ex, ey, d, m, size * lerp(1.1, 0.8, j.f), tone, j.t + 0.12, kind === 'up' ? { full, wide: 1.9 } : { full, wide: 1.7, sag: 0.3, long: 1.1, eye: 0.2 }));
        if (tone < 2 && j.f > 0.5 && R() < (first ? 0.9 : 0.42)) leaf(j.x, j.y, j.dir - j.side * (0.5 + R() * 0.4), 13 + R() * 6, j.t + 0.5);
      }
    } else {
      const d = sgn > 0 ? -HALF + lean * PI / 180 : HALF - lean * PI / 180, x = a.x + a.nx * sgn * w * 0.7, y = a.y + a.ny * sgn * w * 0.7; sp.x = x; sp.y = y;
      spurs.push({ x, y, a: d, l: h, w: 3 * u, t });
      const ex = x + cos(d) * h, ey = y + sin(d) * h, one = (dir, z, full, long, at) => { const q = umbel(R, u, ex, ey, dir, 1, z, tone, t + at, { full, long, eye: 0.75 }); flowers.push(...q); };
      if (kind === 'early') { if (n > 1) one(-HALF - 0.75, size, 1, 1.5, 0.1); one(-HALF + 0.42, size * 0.8, n > 1 ? 0.12 : 0.42, 2.1, 0.3); leaf(ex, ey, n > 1 ? -0.35 : -2.5, 16, t + 0.6); }
      else {
        flowers.push(...umbel(R, u, ex, ey, d, n, size, tone, t + 0.1, sgn > 0 ? { wide: 2.9, long: 0.95, full: r => (r() < 0.1 ? 0.5 : 1) } : { wide: 2.5, long: 1.15, eye: 0.16, sag: 0.34, full: r => (r() < 0.22 ? 0.45 : 1) }));
        if (R() < 0.5) leaf(ex, ey, d + (R() < 0.5 ? -1 : 1) * 1.15, 13 + R() * 5, t + 0.6);
      }
    }
    flowers.forEach((q, i) => { if (i && q.t1 < flowers[i - 1].t1 + 0.01) { const e = flowers[i - 1].t1 + 0.01 - q.t1; q.t1 += e; q.to += e; } });
    sp.wood = max(t + 0.6, ...sp.shoots.map(L => L.end), ...flowers.map(q => q.ts + 0.6), ...leaves.map(q => q.t + 1.1)); sprays.push(sp);
  }
  // nothing may still be opening when the recording ends
  for (const sp of sprays) { let e = 0; for (const q of sp.flowers) e = max(e, q.t1 - to + 0.05); if (e > 0) for (const q of sp.flowers) { q.to = max(q.ts + 0.1, q.to - e); q.t1 = min(q.t1 - e, to - 0.05); } sp.wood = min(sp.wood, to - 0.02); }
  R = rng(seed + 3); const limb = cutLimb(spine, base, R, { facet: 13 * u, rough: 0.09, knuckle: wide ? 0.26 : 0.18, thicken: 4.4 * T, collars, limit: to }); carveLimb(limb, R, u, { ticks: wide ? 1 : 0.6 });
  // finished stretches of wood are kept as pictures; only the stretch that is still growing is drawn again
  const segs = []; for (let i = 0, a = 0; i < sheet.length - 1; i++) { let b = a; while (b < limb.n - 1 && limb.t[b] < tt(sheet[i + 1][0]) - 1e-4) b++; if (b > a) { const t0 = limb.t[a], t1 = limb.t[b]; segs.push({ a, b, bars: bars.filter(q => q.t >= t0 && (q.t < t1 || b === limb.n - 1)), t0 }); a = b; } }
  for (const s of segs) s.done = min(to - 0.001, max(limb.t[s.b] + limb.thicken, ...s.bars.map(q => q.end)));
  return { u, from, to, spine, limb, segs, sprays, W, H };
}

// ---------------------------------------------------------------- the slim branch for the chart: a cutting of any length
function planScale(W, H, voice, from, to, seed, blooms) {
  const R = rng(seed), u = H / 330, fine = max(u, 0.34), T = to - from, n = max(2, round(W / (H * 0.62))), nodes = [], end = W - max(3, H * 0.05);
  const y = H * 0.66, steps = Array.from({ length: n }, () => 0.45 + R() * 1.1), sum = steps.reduce((p, q) => p + q, 0); let f = 0, turn = 1; // long reaches and short ones, sharp knees and mild ones
  for (let i = 0; i <= n; i++) { nodes.push({ t: from + f * T, x: 1 + (end - 1) * f, y: y + (i ? turn * (0.008 + R() * R() * 0.056) * H : 0) - f * H * 0.02, bow: (R() - 0.5) * 0.1 }); if (R() < 0.8) turn = -turn; f = i < n - 1 ? f + steps[i] / sum : 1; }
  const spine = makeSpine(nodes), rate = 1 / (H * 0.5), tau = s => 1.7 + (s * rate + seed * 3.1) % 44; // the same voice again and again, at a scale that can be seen
  const thick = clamp(0.4 + 0.42 * sqrt(W / (H * 9)), 0.42, 1), base = a => max(0.75, lerp(27, 5, (a.s / spine.len) ** 0.85) * u * thick * (0.6 + 0.72 * voice.phrase(tau(a.s))));
  const bars = [], collars = [], sprays = []; let k = 0, lastX = -99;
  const heads = max(1, blooms ?? round(W / (H * 1.9))), at = []; for (let i = 0; i < heads; i++) at.push(spine.len * (heads === 1 ? (W < H ? 0.5 : 0.7) : (i + 0.62 + (R() - 0.5) * 0.3) / (heads + 0.1)));
  for (let s = H * 0.07; s < spine.len - H * 0.03; s += H * 0.018) {
    const v0 = voice.syll(tau(s)), hot = v0 > 0.3 && v0 >= voice.syll(tau(s - H * 0.018)) && v0 > voice.syll(tau(s + H * 0.018)); if (!hot || s - lastX < max(3.2, H * 0.055) || at.some(q => abs(q - s) < H * 0.05)) continue; lastX = s;
    const a = spine.atS(s), w = base(a), up = ++k % 6 !== 0, v = clamp((v0 - 0.24) / 0.72) ** 1.4, h = (up ? lerp(0.045, 0.41, v) : lerp(0.03, 0.1, v)) * H * lerp(1, 0.7, s / spine.len), tw = max(0.55, lerp(2.1, 3.3, v) * u);
    const g = growShoot(R, fine, a.x, a.y, up ? -0.9 : 0.9, (up ? -HALF : HALF - 0.3) + (R() - 0.4) * 0.3, h + w, tw, a.t, 0.02 * T, { gap: 15, zig: 0.14, turn: 0.35, tipw: 0.6, thicken: 0.02 * T, flare: 0.6 }), j = g.joints[g.joints.length - 1];
    const buds = [{ x: j.x, y: j.y, a: j.dir, s: 8.5 * fine, t: j.t }]; bars.push({ shoots: [g.L], buds, t: a.t, end: max(g.L.end, j.t + 0.55) });
  }
  at.forEach((s, i) => {
    const a = spine.atS(s), t = a.t, up = i % 4 !== 2, d = up ? -HALF + (R() - 0.5) * 0.4 : HALF - 0.2, w = base(a), L = max(6.2, 34 * u), h = L * (up ? 0.9 : 0.4), x = a.x + cos(d) * (w + h), y = a.y + sin(d) * (w + h), sp = { shoots: [], spurs: [], buds: [], behind: false, phase: R() * TAU, amp: 0.02, t0: t, x: a.x, y: a.y };
    const g = growShoot(R, fine, a.x, a.y, d, d, w + h, max(0.6, 3 * u), t, 0.02 * T, { gap: 16, thicken: 0.02 * T }); sp.shoots.push(g.L);
    sp.flowers = umbel(R, 1, x, y, d, H < 34 || W < H * 0.7 ? 2 : 3, L, 0, t, { wide: 2.3, long: 0.8, dur: 0.05 * T, late: 0.012 * T, eye: 0.86 }); for (const q of sp.flowers) { q.ts = t; q.to = min(t + 0.01 * T + (q.to - t - 0.45), to - 0.06 * T); q.t1 = q.to + 0.05 * T; } sp.wood = min(to - 0.01, max(t + 0.6, g.L.end)); sprays.push(sp);
  });
  const limb = cutLimb(spine, base, R, { facet: max(3.4, 13 * u), rough: 0.09, knuckle: 0.2, thicken: 0.06 * T, collars }); if (u > 0.1) carveLimb(limb, R, u, { slivers: u > 0.2 ? 1 : 0, ticks: u > 0.2 ? 0.7 : 0 });
  const segs = [], step = max(8, ceil(H * 1.5 / (13 * u))); for (let a = 0; a < limb.n - 1; a += step) { const b = min(limb.n - 1, a + step), t0 = limb.t[a], t1 = limb.t[b]; segs.push({ a, b, t0, bars: bars.filter(q => q.t >= t0 && (q.t < t1 || b === limb.n - 1)), done: 0 }); }
  for (const s of segs) s.done = min(to - 0.001, max(limb.t[s.b] + limb.thicken, ...s.bars.map(q => q.end)));
  return { u, from, to, spine, limb, segs, sprays, W, H, cut: { w: base(spine.atS(0)) } };
}

// ---------------------------------------------------------------- the old cherry tree
// Composed on a 1440 x 880 sheet that stands on the ground. The trunk is several stems grown into one, each running from the ground
// to the end of its own branch, so there are no joints. Blossom follows the wood, in pads with sky between them.
const GROUND = 812;
const STEMS = [ // [x, y, half width]
  [[986, 832, 34], [962, 790, 33], [930, 728, 35], [899, 660, 34], [874, 596, 33], [860, 536, 31], [868, 470, 27], [902, 404, 23], [905, 330, 18.5], [952, 262, 14], [956, 196, 9.5], [1000, 138, 5.5], [1020, 92, 0.8]],
  [[1036, 834, 28], [1010, 800, 31], [968, 748, 36], [936, 690, 37], [918, 628, 36], [946, 566, 32], [1012, 530, 27], [1090, 472, 21], [1172, 458, 16], [1244, 408, 12], [1320, 420, 8], [1402, 468, 0.9]],
  [[902, 834, 34], [902, 792, 33], [884, 730, 38], [850, 668, 39], [822, 600, 38], [790, 530, 35], [746, 462, 29], [724, 392, 24], [662, 330, 19], [628, 262, 14], [564, 214, 9.5], [528, 152, 5.5], [486, 112, 0.8]],
  [[852, 834, 28], [866, 800, 31], [864, 750, 34], [838, 696, 38], [800, 642, 40], [742, 598, 36], [662, 594, 31], [574, 550, 26], [482, 562, 21], [396, 520, 16.5], [308, 538, 12.5], [222, 506, 9], [136, 530, 6], [52, 572, 0.8]],
];
const ROOTS = [ // they run out over the ground: [1 to the right, -1 to the left, points]
  [-1, [880, 776, 25], [826, 806, 15], [772, 817, 9.5], [722, 836, 5.5], [688, 838, 0.8]], [-1, [896, 794, 24], [858, 830, 15], [820, 848, 8], [800, 866, 0.8]], [1, [1004, 780, 25], [1062, 806, 15.5], [1118, 813, 10], [1160, 832, 5.5], [1206, 836, 0.8]], [1, [974, 796, 26], [1008, 832, 15], [1052, 850, 8], [1084, 868, 0.8]], [1, [930, 800, 24], [934, 840, 13], [916, 860, 6], [918, 874, 0.8]],
];
const SIDES = [ // side limbs: [stem, then the same]
  [3, [574, 548, 15], [546, 480, 11.5], [492, 432, 8.4], [452, 372, 5.4], [404, 336, 0.8]], [3, [396, 520, 10], [360, 458, 7.4], [306, 416, 5.2], [268, 362, 0.8]], [3, [222, 506, 6.4], [184, 452, 4.6], [134, 420, 0.8]], [3, [482, 562, 9], [436, 612, 6.6], [372, 642, 4.6], [326, 696, 0.8]],
  [2, [724, 392, 13], [640, 404, 9.4], [566, 364, 6.8], [488, 344, 0.8]], [2, [662, 330, 11], [714, 262, 8.4], [740, 196, 5.8], [790, 138, 0.8]],
  [0, [905, 334, 12], [974, 344, 8.8], [1034, 304, 6.2], [1094, 244, 0.8]], [0, [870, 464, 11], [826, 396, 8], [820, 330, 5.2], [788, 276, 0.8]],
  [1, [1090, 472, 13], [1116, 396, 9.8], [1166, 336, 7.2], [1186, 266, 4.8], [1234, 208, 0.8]], [1, [1012, 530, 11], [1078, 576, 8.4], [1146, 586, 6.2], [1204, 628, 4.2], [1232, 674, 0.8]], [1, [1244, 408, 8], [1292, 346, 5.4], [1354, 314, 0.8]],
];
// pads of blossom: [branch (stems, then side limbs), from, to (parts of its length), step, half width, half height, how many of them lie behind the wood]
const PADS = [[0, .62, 1, 62, 74, 34, .5], [1, .5, 1, 70, 78, 32, .45], [2, .58, 1, 62, 76, 34, .5], [3, .5, 1, 72, 78, 30, .45], [4, .3, 1, 58, 68, 30, .5], [5, .3, 1, 58, 64, 28, .5], [6, .3, 1, 52, 56, 25, .4], [7, .4, 1, 58, 48, 24, .2], [8, .3, 1, 60, 68, 28, .5], [9, .3, 1, 58, 68, 30, .5], [10, .3, 1, 60, 70, 30, .5], [11, .35, 1, 56, 58, 28, .6], [12, .3, 1, 60, 68, 30, .5], [13, .42, 1.06, 58, 54, 26, .2], [14, .35, 1, 56, 58, 27, .4]];
// the far side of the crown, seen through the branches: [x, y, half width, half height]
const FAR = [[610, 268, 92, 44], [706, 214, 84, 40], [900, 214, 92, 46], [1010, 236, 76, 40], [1110, 330, 84, 40], [470, 292, 84, 36], [556, 430, 84, 34], [330, 470, 84, 32], [200, 482, 70, 28], [760, 330, 88, 40], [960, 398, 84, 36], [1240, 332, 70, 34], [1180, 420, 70, 30], [660, 500, 70, 26]];
// cuts made by hand in the trunk: [ink, points]
const DEEP = '#22142F', FURROWS = [
  [DEEP, 936, 566, 930, 620, 938, 676, 964, 742, 992, 806, 976, 786, 944, 728, 924, 678, 919, 620], [DEEP, 860, 640, 884, 690, 908, 752, 916, 812, 906, 790, 892, 742, 868, 696], [DEEP, 780, 640, 826, 684, 858, 738, 866, 790, 850, 748, 818, 700],
  [BARK2, 944, 690, 958, 742, 984, 792, 960, 758], [BARK2, 872, 690, 894, 742, 902, 786, 884, 744],
  // a hollow where a limb once broke away, with a healed lip
  [BARK2, 884, 598, 900, 592, 914, 604, 918, 626, 910, 646, 896, 652, 884, 640, 880, 618], [DEEP, 888, 604, 899, 599, 909, 609, 912, 626, 906, 641, 896, 645, 888, 635, 885, 618], [CUT, 881, 616, 885, 602, 892, 597, 887, 606, 884, 622],
];

const posies = new Map();
function posy(tone, v, stage, size, ratio) { // a handful of flowers printed in one tone; stage 0..3 is how far they have opened. v 5..9: a single flower
  const key = `${tone}/${v}/${stage}/${size.toFixed(1)}/${ratio}`; let s = posies.get(key); if (s) return s;
  const R = rng(tone * 50 + v * 7 + 3), c = document.createElement('canvas'), one = v > 4, w = size * (one ? 3.2 : 6.4), g = c.getContext('2d'); c.width = c.height = ceil(w * ratio); g.setTransform(ratio, 0, 0, ratio, 0, 0);
  const n = one ? 1 : tone === 6 ? 2 + v % 3 : 6; for (let i = 0; i < n; i++) {
    const a = i * TAU / max(1, n - 1) + R() * 0.7, d = i === n - 1 ? 0 : size * (1.1 + R() * 0.6), own = tone === 5 && !one && i === n - 1 && v < 3 ? 1 : tone; // here and there one flower is printed in full
    const f = makeFlower(R, size * (0.8 + R() * 0.35) * (tone === 6 || own !== tone ? 1.14 : 1), cos(a) * (one ? 1 : 0.6) * R(), sin(a) * (one ? 1 : 0.6) * R(), 0.75, own); drawFlower(g, f, w / 2 + cos(a) * d, w / 2 + sin(a) * d, [0.3, 0.55, 0.8, 1][stage], [0.7, 0.85, 0.95, 1][stage]);
  }
  s = { c, s: w }; posies.set(key, s); return s;
}
function makeMass(R, x, y, k, rx, ry, slope, plane, when, size, lit = 0) { // x, y in px; rx, ry on the sheet; plane 0 far side, 1 behind the wood, 2 in front
  const c = cos(slope), s = sin(slope), a1 = R() * TAU, a2 = R() * TAU, a3 = R() * TAU, stamps = [], d = size / k * 2.05, L = [];
  for (let v = -1.35 * ry; v < 1.35 * ry; v += d * 0.82) for (let q = -1.3 * rx + R() * d; q < 1.3 * rx; q += d) {
    const p = q + (R() - 0.5) * d * 0.6, r = v + (R() - 0.5) * d * 0.6, th = atan2(r / ry, p / rx), rad = hypot(p / rx, r / ry), edge = 1 + 0.2 * sin(2 * th + a1) + 0.14 * sin(5 * th + a2) + 0.09 * sin(9 * th + a3);
    const one = rad > edge; if (rad > edge * (plane ? 1.17 : 1.08) || (one && R() < 0.5)) continue; // past the edge only single flowers
    L.push([p, r, min(1.2, rad / edge), -(p / rx) * 0.36 - (r / ry) * 0.86 + 0.24 * sin(p * 0.055 + a2) + (R() - 0.5) * 0.12 + lit, one]);
  }
  const put = ([p, r, rad, , one], tone, lift, t) => stamps.push({ x: x + (p * c - r * s - lift * 0.5) * k, y: y + (p * s + r * c - lift) * k, tone, v: (R() * 5 | 0) + (one ? 5 : 0), a: R() * TAU, z: 0.8 + R() * 0.35, t: when + t + rad * 0.045 });
  const mid = plane === 0 ? 0.3 : plane === 1 ? -0.16 : -0.44, light = plane === 0 ? 9 : plane === 1 ? 0.6 : 0.04;
  for (const q of L) if (q[3] < mid + 0.45) put(q, 3, -3, 0);
  for (const q of L) if (q[3] > mid && q[3] < light + 0.5) put(q, 4, 2, 0.06);
  for (const q of L) if (q[3] > light) put(q, 5, 5, 0.13);
  if (plane === 2) for (const q of L) if (q[3] > 0.55 && R() < 0.55) put(q, 6, 7, 0.2);
  return { stamps, x, y: y + ry * k, plane, behind: plane < 2, t0: when, phase: R() * TAU, amp: 0.006, size };
}
const settle = m => { m.stamps.sort((p, q) => p.t - q.t); for (const q of m.stamps) q.t1 = q.t + 0.05; return m; };
function planTree(W, H, seed, o) {
  let R = rng(seed + 5); const wide = W / H > 0.95, k = wide ? min(W / 1440, H / 880) : W / 800, X0 = wide ? (W - 1440 * k) * (o.align ?? 0.5) : W * 0.5 - 826 * k, Y0 = H - 880 * k;
  const speed = 1330 / 0.56, size = max(5.2, 9.4 * k), all = [], masses = [], X = x => X0 + x * k, Y = y => Y0 + y * k;
  const line = (pts, t0, v = speed) => { let s = 0; return makeSpine(pts.map(([x, y], i) => { if (i) s += hypot(x - pts[i - 1][0], y - pts[i - 1][1]); return { x: X(x), y: Y(y), t: t0 + s / v, bow: i ? (R() - 0.5) * 0.1 : 0 }; })); };
  const limb = (pts, t0, facet, v, flow = 0, mirror = 1) => { R = rng(seed * 11 + pts[0][0] + pts[0][1] * 3); const spine = line(pts, t0, v), ws = pts.map(p => p[2] * k), ss = spine.N.map(q => q.s), L = cutLimb(spine, a => read(ss, ws, a.s), R, { facet: facet * k, rough: 0.09, knuckle: 0.13, thicken: 0.26, limit: 1, mirror }); carveLimb(L, R, k * 1.1, { planes: 1, slivers: 0.7, ticks: 0.55, along: true }); if (flow) carveFlow(L, R, k, 0, 0.62, flow); return L; };
  const stems = STEMS.map((p, i) => { const L = limb(p, [0.004, 0.02, 0, 0.012][i], 17, speed, 1); for (let j = 0; j < L.n; j++) L.th[j] = min(L.th[j], lerp(0.2, 0.3, clamp(L.s[j] / (520 * k)))); return L; }), near = (L, x, y) => { let b = 0, d = 1e9; for (let i = 0; i < L.n; i++) { const e = hypot(L.x[i] - X(x), L.y[i] - Y(y)); if (e < d) { d = e; b = i; } } return L.t[b]; };
  // while the tree is young its stems stand close together as one trunk; they move apart as they grow stout
  const pull = (L, x) => { L.pull = (930 - x) * k; return L; }; stems.forEach((L, i) => pull(L, STEMS[i][1][0]));
  const sides = SIDES.map(([p, ...pts]) => pull(limb(pts, near(stems[p], pts[0][0], pts[0][1]) - 0.01, 13), STEMS[p][1][0])); all.push(...stems, ...sides);
  const roots = ROOTS.map(([m, ...p]) => { const L = pull(limb(p, 0.05, 12, speed * 0.6, 1.3, m), p[0][0]); L.inner = 0; while (L.s[L.inner] < 52 * k) L.inner++; return L; });
  for (const [x, y, rx, ry] of FAR) { R = rng(seed * 5 + x + y); masses.push(settle(makeMass(R, X(x), Y(y), k, rx, ry, (x - 800) / 2600, 0, 0.36 + hypot(x - 860, y - 560) / 2600, size * 0.94))); }
  const twigs = [];
  for (const [i, from, to, step, rx, ry, back] of PADS) {
    const L = all[i].spine, len = L.len / k, Q = rng(seed * 17 + i); let side = 1, n = 0;
    for (let s = from * len + step * 0.3; s < to * len + step * 0.2; s += step * (0.75 + Q() * 0.5)) {
      R = rng(seed * 1009 + i * 50 + n++);
      const a = L.atS(min(s * k, L.len)), dir = atan2(a.ty, a.tx), f = s / len, big = 0.7 + R() * R() * 0.75, up = -10 - R() * 24, slope = clamp(atan(tan(dir)) * 0.45, -0.5, 0.5), shrink = lerp(1.08, 0.74, (f - from) / (1 - from)) * big, px = a.x + (R() - 0.5) * 34 * k, py = a.y + up * k;
      const m = makeMass(R, px, py, k, rx * shrink * (0.9 + R() * 0.3), ry * shrink, slope, R() < back ? 1 : 2, a.t + 0.1, size, clamp((820 - (px - X0) / k) / 5200 + (420 - (py - Y0) / k) / 2100, -0.2, 0.2));
      side = -side; const d = dir + side * (0.6 + R() * 0.5), g = growShoot(R, k * 0.9, a.x, a.y, d, lerp(d, -HALF, 0.45), (50 + R() * 62) * k, (1.5 + R()) * k, a.t + 0.02, 0.08, { gap: 22, zig: 0.2, thicken: 0.08 }); twigs.push(g.L);
      for (const j of g.joints) if (j.f > 0.3) { const tip = j.f > 0.99; for (let q = 0; q < (j.f > 0.8 ? 2 : 1) + (R() < 0.4); q++) { const r = tip && !q ? 2 : 15; m.stamps.push({ x: j.x + (R() - 0.5) * r * k, y: j.y + (R() - 0.35) * r * k, tone: j.y < a.y && R() < 0.6 ? 6 : R() < 0.55 ? 5 : 4, v: 5 + (R() * 5 | 0), a: R() * TAU, z: 0.72 + R() * 0.45, t: a.t + 0.3 + j.f * 0.03 }); } }
      masses.push(settle(m));
    }
  }
  const back = stems.slice(0, 2), front = stems.slice(2), shoots = [...twigs, ...sides, ...back, ...front, ...roots];
  R = rng(seed + 9); masses.sort((p, q) => p.plane - q.plane || (p.plane < 2 ? p.t0 - q.t0 : p.y - q.y));
  const furrows = FURROWS.map(([ink, ...p]) => ({ ink, p: p.map((v, i) => (i % 2 ? Y(v) : X(v))), t: 0.2 + (820 - p[1]) / 900 }));
  const land = o.ground === null ? null : makeLand(R, X, Y, k, W, H, o.ground || '#14204A');
  return { u: k, from: 0, to: 1, sec: 0.045, spine: stems[2].spine, pull: stems[2].pull, tree: { shoots, furrows, spurs: [], buds: [], flowers: [], t0: 0, done: max(...shoots.map(L => L.end)) }, masses, segs: [], sprays: [plantCutting(R, X(606), Y(GROUND + 9), k)], W, H, land };
}
// Under the long limb stands a young one in a pail: "the tree will continue elsewhere". It is the last to flower.
function plantCutting(R, x, y, k) {
  const t0 = 0.8, sp = { shoots: [], spurs: [], buds: [], flowers: [], behind: false, phase: 2, amp: 0.022, t0, x, y: y - 30 * k, pail: { x, y, k } }, top = y - 33 * k;
  const s = growShoot(R, k * 0.8, x + 1 * k, top, -HALF - 0.05, -HALF + 0.05, 104 * k, 2.3 * k, t0 + 0.02, 0.09, { gap: 26, zig: 0.13, tipw: 0.5, thicken: 0.05 }); sp.shoots.push(s.L);
  s.joints.forEach((j, i) => {
    const tip = j.f > 0.99, n = [0, 1, 2, 2, 2][i] ?? 1, d = tip ? j.dir : j.dir + j.side * 0.95;
    if (i && !tip) { const b = growShoot(R, k * 0.8, j.x, j.y, d, lerp(d, -HALF, 0.5), 30 * k, 1.4 * k, j.t, 0.04, { gap: 15, zig: 0.16, thicken: 0.04 }), e = b.joints[b.joints.length - 1]; sp.shoots.unshift(b.L); sp.flowers.push(...umbel(R, k, e.x, e.y, e.dir, n, 11.5, 0, j.t, { wide: 1.9, long: 0.8, eye: 0.5 })); }
    if (tip) sp.flowers.push(...umbel(R, k, j.x, j.y, -HALF, 2, 11.5, 0, j.t, { wide: 1.7, long: 0.8, eye: 0.5 }));
  });
  sp.flowers.forEach((q, i) => { q.ts = 0.89 + i * 0.002; q.to = 0.92 + i * 0.0045; q.t1 = q.to + 0.04; }); sp.wood = 0.918 + sp.flowers.length * 0.002; return sp;
}
const shape = (g, ink, p) => { g.fillStyle = ink; g.beginPath(); for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
function drawPail(g, { x, y, k }, t) { // enamel pail, three flat blues
  const h = out3(span(t, 0.8, 0.84)) * 36 * k, a = 17 * k, b = 22.5 * k, r = 3.4 * k; if (h <= 0) return;
  g.strokeStyle = '#14204A'; g.lineWidth = 1.3 * k; g.beginPath(); g.moveTo(x - b, y - h + r); g.quadraticCurveTo(x - b * 1.35, y - h * 0.3, x - a * 0.2, y - h * 0.34); g.stroke();
  shape(g, '#2F8FE0', [x - b, y - h, x + b, y - h, x + a, y, x + a * 0.6, y + r * 0.7, x - a * 0.6, y + r * 0.7, x - a, y]);
  shape(g, '#0F3B8C', [x + b * 0.42, y - h, x + b, y - h, x + a, y, x + a * 0.6, y + r * 0.7, x + a * 0.2, y + r * 0.9, x + b * 0.32, y - h * 0.5]);
  shape(g, '#DDEBF7', [x - b * 0.72, y - h + r, x - b * 0.42, y - h + r, x - a * 0.56, y - r, x - a * 0.7, y - r * 1.4]);
  g.fillStyle = '#DDEBF7'; g.beginPath(); g.ellipse(x, y - h, b * 1.04, r, 0, 0, TAU); g.fill(); g.fillStyle = BARK; g.beginPath(); g.ellipse(x, y - h + 0.3 * k, b * 0.9, r * 0.62, 0, 0, TAU); g.fill();
  if (h > 34 * k) { const e = out3(span(t, 0.83, 0.87)); g.strokeStyle = BARK2; g.lineWidth = 1.7 * k; g.beginPath(); g.moveTo(x + 5 * k, y - h); g.lineTo(x + 8 * k, y - h - 74 * k * e); g.stroke(); } // the stake it is tied to
}
// The land: an old station and a few roofs in the dusk, a wire fence, and the dark ground with its cut edge. What lies on it comes
// in front of the tree: grass, an old tyre, and the petals the tree has let fall.
const TOWN = '#4D54A3', ROOF = '#3D4490', TOWN2 = '#6A6DB3', LAMP = '#F7C5D8';
function makeLand(R, X, Y, k, W, H, ink) {
  const edge = [], tufts = [], fallen = [], l = -X(0) / k - 30, r = (W - X(0)) / k + 30, at = x => GROUND - 9 * exp(-(((x - 950) / 190) ** 2)) - 3 * sin(x * 0.007) - 2 * sin(x * 0.019 + 1);
  for (let x = l; x < r; x += 22 + R() * 40) edge.push(X(x), Y(at(x) + (R() - 0.5) * 2.4)); edge.push(X(r), Y(at(r)));
  const tuft = (x, n, h, dy = 0) => { for (let i = 0; i < n; i++) { const a = (i / max(1, n - 1) - 0.5) * 1.1 + (R() - 0.5) * 0.3, q = h * (0.55 + R() * 0.6), b = x + (i - n / 2) * 1.9 + (R() - 0.5) * 2, e = at(b) + dy; tufts.push([X(b), Y(e + 3), X(b + sin(a) * q), Y(e - cos(a) * q), 1.5 * k]); } };
  for (let x = l; x < r; x += 26 + R() * 120) if (x < 660 || x > 1180) tuft(x, 3 + (R() * 4 | 0), 8 + R() * 9); for (const x of [716, 742, 792, 846, 1052, 1092, 1140, 1176, 578, 634, 640]) tuft(x, 5 + (R() * 3 | 0), 12 + R() * 11); tuft(1258, 4, 15, 24);
  for (let i = 0; i < 460; i++) {
    const d = R() + R() + R() - 1.5, x = 850 + d * 560, f = R() ** 1.5, y = at(x) + 4 + f * (45 + 7 * sin(x * 0.013) + 4 * sin(x * 0.041 + 2)), /* clear of the lower edge, where the page goes on */ z = (2.1 + 3.6 * f) * (0.8 + R() * 0.45); if (x < l || x > r) continue;
    fallen.push([X(x), Y(y), z * k, (R() - 0.5) * 1.3, R() < 0.3 ? TONES[4].plate : R() < 0.55 ? '#8E6CA6' : R() < 0.7 ? TONES[3].plate : TONES[5].plate, 0.62 + R() * 0.37, R() < 0.5 ? 1 : -1]);
  }
  fallen.sort((a, b) => a[5] - b[5]);
  const roofs = []; for (let x = l - 20, s = rng(77); x < r;) { const w = 26 + s() * 44, h = 13 + s() * 17, gap = s() < 0.36 ? 30 + s() * 90 : 0; if (x + w < 640 || x > 1090) roofs.push([x, w, h, 5 + s() * 9, s()]); x += w * 0.92 + gap; }
  return { ink, edge, tufts, fallen, roofs, X, Y, k, x0: X(l), x1: X(r), y0: Y(660), m: 0 };
}
function drawTown(g, q, H) {
  const { X, Y, k } = q, B = GROUND + 6, p = (ink, ...a) => shape(g, ink, a.map((v, i) => (i % 2 ? Y(v) : X(v)))), box = (ink, x, y, w, h) => p(ink, x, y, x + w, y, x + w, y + h, x, y + h);
  for (const [x, w, h, a, s] of q.roofs) { const y = B - h; p(TOWN2, x, B, x, y, x - 3, y + 1, x + w * (s < 0.5 ? 0.5 : 0.24), y - a, x + w * (s < 0.5 ? 0.5 : 0.78), y - a, x + w + 3, y + 1, x + w, y, x + w, B); if (s > 0.3 && s < 0.72) box(TOWN2, x + w * 0.62, y - a - 3, 4.5, a + 4); if (s > 0.62) box(LAMP, x + w * 0.4, y + 5, 3.6, 5); }
  // the station: a tall middle with a clock, two low wings, a platform roof
  const c = 1338; box(TOWN, c - 104, 772, 208, 46); box(TOWN, c - 42, 733, 84, 84); p(ROOF, c - 110, 773.5, c - 98, 757, c - 42, 757, c - 42, 773.5); p(ROOF, c + 42, 773.5, c + 42, 757, c + 98, 757, c + 110, 773.5); p(ROOF, c - 48, 734.5, c - 34, 710, c + 34, 710, c + 48, 734.5);
  box(ROOF, c - 30, 699, 7, 14); box(ROOF, c + 22, 699, 7, 14); p(TOWN, c - 17, 736, c, 716, c + 17, 736); p(ROOF, c - 176, 775, c - 104, 771, c - 104, 776, c - 176, 779); box(TOWN, c - 166, 777, 2.4, 40); box(TOWN, c - 136, 776, 2.4, 40);
  g.fillStyle = LAMP; g.beginPath(); g.arc(X(c), Y(729), 5.2 * k, 0, TAU); g.fill(); p(ROOF, c - 0.6, 729.4, c - 0.6, 725.4, c + 0.6, 725.4, c + 0.6, 728.8, c + 3, 730.4, c + 2.4, 731.2);
  for (const [x, y, w, h, on] of [[-30, 746, 8, 13, 0], [-4, 746, 8, 13, 1], [22, 746, 8, 13, 0], [-31, 780, 10, 24, 1], [-5, 780, 10, 24, 1], [21, 780, 10, 24, 0], [-86, 782, 8, 15, 0], [-64, 782, 8, 15, 1], [56, 782, 8, 15, 0], [78, 782, 8, 15, 0]]) box(on ? LAMP : ROOF, c + x, y, w, h);
  // the fence round the lot
  g.strokeStyle = TOWN; g.lineWidth = 0.9 * k; const s = rng(5); let px = 0, py = 0; for (let x = 1064; X(x) < X(1440) + 400 * k; x += 34 + s() * 8) { const l = (s() - 0.5) * 5, y = 796 + s() * 4; p(ROOF, x - 1.6, 818, x - 1.4 + l, y, x + 1.6 + l, y + 1, x + 1.6, 818); if (px) for (const d of [3, 10]) { g.beginPath(); g.moveTo(X(px), Y(py + d)); g.quadraticCurveTo(X((px + x) / 2), Y((py + y) / 2 + d + 3), X(x + l), Y(y + d)); g.stroke(); } px = x + l; py = y; }
  g.fillStyle = q.ink; g.beginPath(); g.moveTo(q.x0, H + 2); for (let i = 0; i < q.edge.length; i += 2) g.lineTo(q.edge[i], q.edge[i + 1]); g.lineTo(q.x1, H + 2); g.closePath(); g.fill();
}
function drawGrass(g, q) {
  const { X, Y, k } = q, ring = (ink, y, rx, ry) => { g.fillStyle = ink; g.beginPath(); g.ellipse(X(1262), Y(y), rx * k, ry * k, 0.06, 0, TAU); g.fill(); }; // a tyre lies half sunk in the grass
  ring('#0B1330', 834.5, 27, 11.5); for (let i = 0; i < 13; i++) { const a = 0.2 + i * 0.225, c = cos(a), s = sin(a); shape(g, '#2C3A7C', [X(1262 + c * 26.4), Y(832.5 + s * 9.6), X(1262 + c * 26.8 + 1.5), Y(833 + s * 9.8), X(1262 + c * 26.6 + 0.8), Y(835 + s * 10.6), X(1262 + c * 26.2 - 0.5), Y(835 + s * 10.6)]); }
  ring('#2C3A7C', 829.5, 26, 9.6); ring('#0B1330', 830.4, 24.6, 8.8); ring('#2C3A7C', 830.6, 15.4, 5); ring(q.ink, 831.6, 14.6, 4.6);
  g.fillStyle = q.ink; g.beginPath(); for (const [a, b, c, d, w] of q.tufts) { g.moveTo(a - w, b); g.lineTo(c, d); g.lineTo(a + w, b); } g.fill();
}
function drawFallen(g, [x, y, z, a, ink, , e]) { // a petal lying flat, seen from low down, notch and all
  const c = cos(a) * z, s = sin(a) * z, P = (u, v) => { X = x + e * (c * u - s * v * 0.8); Y = y + (s * u + c * v) * 0.42; };
  g.fillStyle = ink; g.beginPath(); P(-1.15, 0); g.moveTo(X, Y); P(-0.45, -0.52); g.lineTo(X, Y); P(0.42, -0.74); g.lineTo(X, Y); P(1, -0.4); g.lineTo(X, Y); P(0.78, 0); g.lineTo(X, Y); P(1.04, 0.36); g.lineTo(X, Y); P(0.42, 0.76); g.lineTo(X, Y); P(-0.45, 0.5); g.lineTo(X, Y); g.closePath(); g.fill();
}

// ---------------------------------------------------------------- loose petals
// A petal falls like a small card.
function petalPicture(size, ratio, back, seed) {
  const c = document.createElement('canvas'), s = ceil(size * 1.5 * ratio), g = c.getContext('2d'); c.width = c.height = s;
  const R = rng(seed), f = makeFlower(R, size, 0, 0, back ? -1 : 1, 0); f.petals.length = 1; f.st = new Float32Array(0); f.roll = (back ? 1 : -1) * HALF - f.petals[0].phi;
  g.setTransform(ratio, 0, 0, ratio, 0, 0); drawPetalFlat(g, f.petals[0], size * 0.75, size * 0.75, size, back); return { c, s: s / ratio };
}
const pairs = a => { const r = []; for (let i = 0; i < a.length; i += ST) r.push(a[i], a[i + 1]); return r; };
function drawPetalFlat(g, p, x, y, L, back, reg = L * 0.02) {
  const T = TONES[0], put = (pts, mx = 0, my = 0) => { g.beginPath(); for (let i = 0; i < pts.length; i += 2) { const s = pts[i], q = pts[i + 1]; let U = read(TQ, TU, q); if (abs(q) < 0.32) U = 1 + (U - 1) * p.notch; const a = x + q * read(SS, SW, s) * p.wid * L + mx, b = y + L * (0.5 - s * U) + my; i ? g.lineTo(a, b) : g.moveTo(a, b); } g.closePath(); g.fill(); };
  const rim = []; for (const s of SS) rim.push(s, -1); for (const q of TQ) rim.push(1, q); for (let i = NS - 1; i >= 0; i--) rim.push(SS[i], 1);
  g.fillStyle = back ? T.back : T.rim; put(rim); g.fillStyle = back ? T.back2 : T.plate; put(back ? BACK : pairs(p.plate), -reg, -reg);
  g.fillStyle = T.heart; put(back ? DEEPEST : pairs(p.heart), reg * 0.5, 0);
}
// It swings from side to side, slowest where it turns back; now and then it goes right over. A function of its age alone.
function placePetal(q) {
  const t = q.age * q.age / (q.age + 0.5), a = q.om * t + q.ph, s = sin(a), c = cos(a), ramp = min(1, t * 0.9), b = q.b0 + 0.5 * sin(t * 0.55 + q.ph), over = (t / q.T + q.off) % 1;
  q.cb = cos(b); q.sb = sin(b); q.th = 0.95 * c * ramp + TAU * soft(clamp((over - 0.76) / 0.24)) * q.dir; q.spin = q.spin0 + q.ds * t;
  q.x = q.x0 + (q.A * (s - q.s0) * ramp * q.cb - 25 * t - 15 * (sin(t * 0.37 + q.off * 6) - sin(q.off * 6))) * q.u; q.y = q.y0 + q.v * q.u * (0.99 * t + 0.27 * (sin(2 * a) - q.s2) / (2 * q.om));
}
function drawPetal(g, q, pics, ratio) {
  const flat = q.rest ? min(1, q.rest * 5) : 0, th = q.th * (1 - flat), c = cos(th), s = sin(th), sp = sin(lerp(0.85, 0.42, flat)), cp = cos(0.85); let ax = c * q.cb, ay = s * cp - c * q.sb * sp, bx = -q.sb, by = -q.cb * sp; const d = ax * by - ay * bx;
  const front = d < 0; if (abs(d) < 0.13) { const l = hypot(ax, ay) || 1, m = (front ? -1 : 1) * 0.13; bx += -ay / l * m; by += ax / l * m; } // never thinner than a petal is
  const e = cos(q.spin), f = sin(q.spin), k = min(1, q.age * 4) * clamp(6 - q.rest) * ratio, pic = pics[front ? 0 : 1], z = pic.s;
  g.setTransform((ax * e + bx * f) * k, (ay * e + by * f) * k, (bx * e - ax * f) * k, (by * e - ay * f) * k, q.x * ratio, q.y * ratio); g.drawImage(pic.c, -z / 2, -z / 2, z, z);
}

// ---------------------------------------------------------------- createBranch
export function createBranch(canvas, options = {}) {
  const o = { envelope: [], hz: 40, from: 0, to: 31, variant: 'hero', seed: 7, still: false, ratio: 0, ...options };
  o.seed += o.variant === 'finale' ? 5 : o.variant === 'hero' ? -4 : 0; // seed 7 is the arrangement chosen by eye, out of a sheet of proofs
  const g = canvas.getContext('2d'), voice = makeVoice(o.envelope.length > 1 ? o.envelope : [0.5, 0.5], o.hz);
  let W = 0, H = 0, ratio = 1, plan = null, p = o.still ? 1 : 0, raf = 0, playing = false, clock = 0, last = 0, dead = false, wake = 0, cost = 0, drawn = 0;
  let petals = [], pics = null, wait = 0.6, dropped = 0, live = 0; const RP = rng(o.seed + 91);

  const layout = () => {
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height, r = o.ratio || min(2, globalThis.devicePixelRatio || 1);
    if (!w || !h || (plan && abs(w - W) < 1 && abs(h - H) < 1 && r === ratio)) return false;
    W = w; H = h; ratio = r; canvas.width = round(W * r); canvas.height = round(H * r); petals = []; pics = null;
    plan = o.variant === 'finale' ? planTree(W, H, o.seed, o) : o.variant === 'scale' ? planScale(W, H, voice, o.from, o.to, o.seed, o.blooms) : planBranch(W, H, voice, o.from, o.to, o.seed, o); return true;
  };
  const sheet = (x0, y0, x1, y1) => { const c = document.createElement('canvas'), x = floor(x0), y = floor(y0), w = ceil(x1) - x, h = ceil(y1) - y; c.width = ceil(w * ratio); c.height = ceil(h * ratio); const q = c.getContext('2d'); q.setTransform(ratio, 0, 0, ratio, -x * ratio, -y * ratio); return { c, q, x, y, w: c.width / ratio, h: c.height / ratio }; };
  const grow = (b, L, a = 0, e = L.n - 1) => { for (let i = a; i <= e; i++) { const m = max(L.up[i], L.lo[i]) + 3; b[0] = min(b[0], L.x[i] - m); b[1] = min(b[1], L.y[i] - m); b[2] = max(b[2], L.x[i] + m); b[3] = max(b[3], L.y[i] + m); } return b; };

  const endGrain = (c, t) => { const k = out3(span(t, plan.from, plan.from + (plan.to - plan.from) * 0.05)) * plan.cut.w, x = plan.spine.N[0].x, y = plan.spine.N[0].y; for (const [ink, f, dx] of [[CUT, 1, 0], [BARK2, 0.55, 0.1], [CUT, 0.3, 0.15]]) { c.fillStyle = ink; c.beginPath(); c.ellipse(x + k * dx * 0.4, y, k * 0.42 * f, k * 0.98 * f, 0.08, 0, TAU); c.fill(); } };
  const drawSeg = (c, s, t) => { for (const b of s.bars) { for (const L of b.shoots) drawLimb(c, L, t, plan.u); for (const d of b.buds) budAt(c, d, t); if (b.caps) for (const d of b.caps) { const k = out3(span(t, d.t, d.t + 0.6 * SEC)); if (k > 0) drawCap(c, d, k); } } drawLimb(c, plan.limb, t, plan.u, s.a, s.b); if (plan.cut && !s.a) endGrain(c, t); };
  const young = t => 1 - soft(clamp(t / 0.25));
  const drawWood = (c, s, t) => { if (s.pail) drawPail(c, s.pail, t); for (const L of s.shoots) { const d = L.pull ? L.pull * young(t) : 0; if (d) c.translate(d, 0); drawLimb(c, L, t, plan.u); if (d) c.translate(-d, 0); } for (const q of s.spurs) { const k = out3(span(t, q.t, q.t + 0.5 * SEC)); if (k > 0) drawSpur(c, q, k); } for (const q of s.flowers) drawStem(c, q, t, plan.u); if (s.leaves) for (const q of s.leaves) leafAt(c, q, t); for (const d of s.buds) budAt(c, d, t); };
  const bakeSeg = s => { const b = grow([1e9, 1e9, -1e9, -1e9], plan.limb, s.a, s.b); for (const q of s.bars) { for (const L of q.shoots) grow(b, L); for (const d of q.buds) { b[0] = min(b[0], d.x - 12); b[1] = min(b[1], d.y - 12); b[2] = max(b[2], d.x + 12); b[3] = max(b[3], d.y + 12); } } s.pic = sheet(...b); drawSeg(s.pic.q, s, s.done); };
  const bakeSpray = (s, m) => {
    if (!s.pic) { const b = [1e9, 1e9, -1e9, -1e9]; for (const L of s.shoots) grow(b, L); if (s.pail) { const q = s.pail, r = 36 * q.k; b[0] = min(b[0], q.x - r); b[1] = min(b[1], q.y - r * 4); b[2] = max(b[2], q.x + r); b[3] = max(b[3], q.y + r * 0.3); } for (const q of s.spurs) { b[0] = min(b[0], q.x - 14); b[1] = min(b[1], q.y - 14); b[2] = max(b[2], q.x + 14); b[3] = max(b[3], q.y + 14); } for (const q of s.flowers) { const r = q.f.size * 1.25; b[0] = min(b[0], q.x - r); b[1] = min(b[1], q.y - r); b[2] = max(b[2], q.x + r); b[3] = max(b[3], q.y + r); } s.pic = sheet(...b); s.under = sheet(...b); s.m = -1; }
    if (s.m > m) { for (const k of [s.pic, s.under]) { k.q.save(); k.q.setTransform(1, 0, 0, 1, 0, 0); k.q.clearRect(0, 0, k.c.width, k.c.height); k.q.restore(); } s.m = -1; }
    if (s.m < 0) { drawWood(s.pic.q, s, 1e6); s.m = 0; }
    for (; s.m < m; s.m++) { const q = s.flowers[s.m], z = q.f.size; drawBloom(s.pic.q, q, 1e6, true); drawFlower(s.under.q, q.f, q.x + z * 0.05, q.y + z * 0.075, q.f.full, 1, null, TONES[q.f.tone].shade); }
  };
  const drawSpray = (s, t) => {
    if (t <= s.t0) return; const sway = s.amp * wake * (sin(clock * 1.15 + s.phase) * 0.62 + sin(clock * 0.71 + s.phase * 2.3) * 0.38), c = cos(sway) * ratio, n = sin(sway) * ratio;
    g.setTransform(c, n, -n, c, s.x * ratio, s.y * ratio); g.translate(-s.x, -s.y); let m = 0;
    if (t < s.wood) drawWood(g, s, t); else {
      while (m < s.flowers.length && t >= s.flowers[m].t1) m++;
      if (s.m !== m) bakeSpray(s, m); const a = s.pic, b = s.under;
      if (m) { g.globalCompositeOperation = 'source-atop'; g.drawImage(b.c, b.x, b.y, b.w, b.h); g.globalCompositeOperation = 'source-over'; } g.drawImage(a.c, a.x, a.y, a.w, a.h);
    }
    for (; m < s.flowers.length; m++) { if (t > s.flowers[m].ts) live++; drawBloom(g, s.flowers[m], t, true); }
  };
  const stamp = (c, q, t, size) => { const a = span(t, q.t, q.t1), z = posy(q.tone, q.v, a >= 1 ? 3 : a * 4 | 0, size, ratio), k = lerp(0.35, 1, out3(a)) * q.z, m = cos(q.a) * k, n = sin(q.a) * k, w = z.s; c.save(); c.transform(m, n, -n, m, q.x, q.y); c.drawImage(z.c, -w / 2, -w / 2, w, w); c.restore(); };
  const drawMass = (s, t) => {
    if (t <= s.t0) return; const sway = s.amp * wake * (sin(clock * 0.9 + s.phase) * 0.62 + sin(clock * 0.53 + s.phase * 2.3) * 0.38), c = cos(sway) * ratio, n = sin(sway) * ratio, Q = s.stamps; let m = 0;
    g.setTransform(c, n, -n, c, s.x * ratio, s.y * ratio); g.translate(-s.x, -s.y);
    if (s.m > 0 && s.m <= Q.length && t >= Q[s.m - 1].t1) m = s.m; while (m < Q.length && t >= Q[m].t1) m++;
    if (!s.pic) { const b = [1e9, 1e9, -1e9, -1e9], r = s.size * 3.6; for (const q of Q) { b[0] = min(b[0], q.x - r); b[1] = min(b[1], q.y - r); b[2] = max(b[2], q.x + r); b[3] = max(b[3], q.y + r); } s.pic = sheet(...b); s.m = 0; }
    if (s.m > m) { s.pic.q.save(); s.pic.q.setTransform(1, 0, 0, 1, 0, 0); s.pic.q.clearRect(0, 0, s.pic.c.width, s.pic.c.height); s.pic.q.restore(); s.m = 0; }
    for (; s.m < m; s.m++) stamp(s.pic.q, Q[s.m], 9, s.size);
    if (m) g.drawImage(s.pic.c, s.pic.x, s.pic.y, s.pic.w, s.pic.h);
    for (; m < Q.length && t > Q[m].t; m++) stamp(g, Q[m], t, s.size);
  };
  const show = a => g.drawImage(a.c, a.x, a.y, a.w, a.h), plain = () => g.setTransform(ratio, 0, 0, ratio, 0, 0);
  const drawOld = (c, w, t) => { drawWood(c, w, t); for (const q of w.furrows) if (t > q.t) shape(c, q.ink, q.p); };
  const drawTree = t => {
    const w = plan.tree, q = plan.land; plain();
    if (q) { if (!q.pic) { q.pic = sheet(0, q.y0, W, H); drawTown(q.pic.q, q, H); q.top = sheet(0, q.y0, W, H); drawGrass(q.top.q, q); } show(q.pic); }
    for (const s of plan.masses) if (s.behind) drawMass(s, t);
    plain();
    if (t < min(1, w.done)) drawOld(g, w, t); else { if (!w.pic) { const b = [1e9, 1e9, -1e9, -1e9]; for (const L of w.shoots) grow(b, L); w.pic = sheet(...b); drawOld(w.pic.q, w, t); } show(w.pic); }
    for (const s of plan.masses) if (!s.behind) drawMass(s, t);
    plain();
    if (q) { // petals on the ground are added to the picture of the grass one by one
      let m = q.m; while (m < q.fallen.length && q.fallen[m][5] <= t) m++; while (m && q.fallen[m - 1][5] > t) m--;
      if (m < q.m) { const c = q.top; c.q.save(); c.q.setTransform(1, 0, 0, 1, 0, 0); c.q.clearRect(0, 0, c.c.width, c.c.height); c.q.restore(); drawGrass(c.q, q); q.m = 0; }
      for (; q.m < m; q.m++) drawFallen(q.top.q, q.fallen[q.m]); show(q.top);
    }
    for (const s of plan.sprays) drawSpray(s, t);
    for (const s of petals) drawPetal(g, s, pics[s.kind], ratio);
  };
  const draw = () => {
    if (!plan || dead) return; const a = performance.now(), t = lerp(plan.from, plan.to, p); SEC = plan.sec || 1; live = 0;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
    if (plan.tree) { drawTree(t); drawn = performance.now(); cost = drawn - a; return; }
    for (const s of plan.sprays) if (s.behind) drawSpray(s, t);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (const s of plan.segs) if (t > s.t0) { if (t >= s.done) { if (!s.pic) bakeSeg(s); g.drawImage(s.pic.c, s.pic.x, s.pic.y, s.pic.w, s.pic.h); } else drawSeg(g, s, t); }
    for (const s of plan.sprays) if (!s.behind) drawSpray(s, t);
    for (const q of petals) drawPetal(g, q, pics[q.kind], ratio);
    drawn = performance.now(); cost = drawn - a;
  };

  const blooming = () => plan && lerp(plan.from, plan.to, p) > (plan.masses || plan.sprays)[0]?.t0;
  const newPetal = (x, y, u, tree) => { const ph = RP() * TAU, om = 2.3 + RP() * 0.9; return { x0: x, y0: y, x, y, u, ph, om, s0: sin(ph), s2: sin(2 * ph), A: (tree ? 14 : 28) + RP() * (tree ? 12 : 24), v: (tree ? 40 : 82) + RP() * (tree ? 14 : 26), b0: (RP() - 0.5) * 1.5, T: 3.4 + RP() * 3, off: RP() * 0.7, dir: RP() < 0.5 ? 1 : -1, spin0: RP() * TAU, ds: (RP() - 0.5) * 0.8, th: 0, spin: 0, cb: 1, sb: 0, age: 0, kind: dropped++ % 3, land: plan.land ? H - (14 + RP() * 42) * u : 1e9, rest: 0 }; };
  const loosen = () => { // one petal comes off an open flower
    const u = plan.u, tree = !!plan.tree, z = (tree ? 9.5 : 22) * u; if (!pics) pics = [3, 8, 14].map(s => [petalPicture(z, ratio, false, s), petalPicture(z, ratio, true, s)]);
    let n = 0; const all = plan.masses || plan.sprays; for (const s of all) if (s.m > 1) n++; if (!n) return;
    n = RP() * n | 0; let s = null; for (const c of all) if (c.m > 1 && n-- === 0) s = c; const f = (s.stamps || s.flowers)[RP() * s.m | 0];
    petals.push(newPetal(f.x, f.y, u, tree));
  };
  const frame = now => {
    raf = 0; if (!playing || dead) return; const dt = min(0.05, (now - (last || now)) / 1000), tree = !!plan.tree; last = now; clock += dt; wake = min(1, wake + dt * 0.5);
    if (p > 0.9) { wait -= dt; if (wait < 0 && petals.length < (tree ? 12 : 7)) { loosen(); wait = (tree ? 0.5 : 1.1) + RP() * (tree ? 1.3 : 2.2); } }
    for (let i = petals.length - 1; i >= 0; i--) {
      const q = petals[i]; if (q.y < q.land) { q.age += dt; placePetal(q); } else q.rest += dt;
      if (q.rest > 6 || q.y > H + 40 || q.x < -60 || q.x > W + 60) { petals[i] = petals[petals.length - 1]; petals.pop(); }
    }
    draw(); if (blooming() || petals.length) raf = requestAnimationFrame(frame);
  };
  const start = () => { if (playing && !raf && !dead) { last = 0; raf = requestAnimationFrame(frame); } };
  const api = {
    setProgress(q) { if (dead) return; q = clamp(+q || 0); if (q !== p) { p = q; if (!raf || performance.now() - drawn > 60) draw(); } start(); },
    tip() { return api.pointAt(p); },
    pointAt(q) { if (!plan) return { x: 0, y: 0 }; const t = lerp(plan.from, plan.to, clamp(q)), a = plan.spine.at(t); return { x: a.x + (plan.pull ? plan.pull * young(t) : 0), y: a.y }; },
    play() { if (o.still) return; playing = true; start(); },
    pause() { playing = false; cancelAnimationFrame(raf); raf = 0; },
    resize() { if (!dead && layout()) draw(); },
    destroy() { dead = true; cancelAnimationFrame(raf); plan = null; petals = []; canvas.width = canvas.height = 0; },
    // for the lab: advance the ambient life by hand, and read what the last frame cost
    advance(seconds) { const was = playing; playing = true; for (let i = 0, n = round(seconds * 60); i < n; i++) { last = 1; clearLoop(); frame(1 + 1000 / 60); } clearLoop(); playing = was; },
    trail(c) { for (const s of petals) drawPetal(c, s, pics[s.kind], ratio); },
    stats() { return { ms: cost, live, petals: petals.length, sprays: plan.sprays.length, flowers: plan.sprays.reduce((a, s) => a + s.flowers.length, 0) }; },
  };
  const clearLoop = () => { cancelAnimationFrame(raf); raf = 0; };
  layout(); draw(); return api;
}

// ---------------------------------------------------------------- the sky
// Printed from one plank: the tints lie in steps that follow the grain, and the grain itself shows, running round a knot or two.
export function paintSky(canvas, { top = '#0F3B8C', mid = '#2F8FE0', bottom = '#DDEBF7', stops = null, grain = 0.5, seed = 3 } = {}) {
  const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height, r = min(2, globalThis.devicePixelRatio || 1); if (!w || !h) return;
  canvas.width = round(w * r); canvas.height = round(h * r);
  const g = canvas.getContext('2d'), R = rng(seed), S = (stops || [[0, top], [0.52, mid], [1, bottom]]).map(([a, c]) => [a, hex(c)]); g.setTransform(r, 0, 0, r, 0, 0);
  const ink = f => { let i = 0; while (i < S.length - 2 && f > S[i + 1][0]) i++; const a = S[i], b = S[i + 1], k = soft(clamp((f - a[0]) / (b[0] - a[0]))) * 0.35 + clamp((f - a[0]) / (b[0] - a[0])) * 0.65; return `rgb(${a[1].map((v, q) => round(lerp(v, b[1][q], k))).join()})`; };
  const unit = 900, p1 = R() * TAU, p2 = R() * TAU, p3 = R() * TAU, knots = Array.from({ length: max(1, round(w * h / 520000)) }, () => ({ x: (0.1 + R() * 0.8) * w, y: (0.12 + R() * 0.76) * h, a: 90 + R() * 130, b: 26 + R() * 30, s: 9 + R() * 12 }));
  const bend = (x, y) => { let d = 9 * sin(x / unit * 2.3 + p1 + y * 0.0016) + 5 * sin(x / unit * 5.9 + p2 - y * 0.0031) + 1.6 * sin(x / unit * 14 + p3 + y * 0.011); for (const k of knots) { const q = (y - k.y) / k.b; d += k.s * q * 2.2 / (1 + q * q) * exp(-(((x - k.x) / k.a) ** 2)); } return d; };
  const step = max(16, w / 72), steps = max(18, round(h / 26));
  g.fillStyle = ink(0); g.fillRect(0, 0, w, h);
  for (let i = 1; i < steps; i++) { const y = h * i / steps; g.fillStyle = ink((i + 0.5) / steps); g.beginPath(); g.moveTo(-4, h + 4); for (let x = -4; x <= w + step; x += step) g.lineTo(x, y + bend(x, y) + (R() - 0.5) * 1.1); g.lineTo(w + step, h + 4); g.closePath(); g.fill(); }
  g.lineCap = 'round';
  for (let y = -20; y < h + 20; y += 2.2 + R() * 5.2) for (let x = -R() * w * 0.4; x < w;) { // each grain line comes and goes
    const len = w * (0.08 + R() * R() * 0.55), light = R() < 0.62, a = (light ? 0.034 + 0.03 * clamp(y / h) : 0.05) * (0.35 + R()) * grain * 2; g.strokeStyle = light ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(20,32,74,${a.toFixed(3)})`; g.lineWidth = 0.4 + R() * R() * 1.7; g.beginPath();
    for (let q = x; q <= x + len; q += step) q === x ? g.moveTo(q, y + bend(q, y)) : g.lineTo(q, y + bend(q, y)); g.stroke(); x += len + w * (0.02 + R() * 0.2);
  }
}

// ---------------------------------------------------------------- small ornaments as SVG
export function petalSvg(kind = 'petal', seed = 1) {
  const R = rng(seed * 31 + 5), res = []; let d = '';
  const n = v => +v.toFixed(2), pen = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, beginPath() { d = ''; }, moveTo(x, y) { d += `M${n(x)} ${n(y)}`; }, lineTo(x, y) { d += `L${n(x)} ${n(y)}`; },
    quadraticCurveTo(a, b, x, y) { d += `Q${n(a)} ${n(b)} ${n(x)} ${n(y)}`; }, arc(x, y, r) { d += `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 1 0 .01z`; }, closePath() { d += 'Z'; },
    fill() { if (d) res.push(`<path fill="${this.fillStyle}" d="${d}"/>`); }, stroke() { res.push(`<path fill="none" stroke="${this.strokeStyle}" stroke-width="${n(this.lineWidth)}" stroke-linecap="round" d="${d}"/>`); },
  };
  if (kind === 'petal') { const f = makeFlower(R, 80, 0, 0, 1); drawPetalFlat(pen, f.petals[0], 50, 52, 84, false); }
  else if (kind === 'bud') drawFlower(pen, makeFlower(R, 92, 0.25, -1, 0.25), 44, 70, 0.04);
  else drawFlower(pen, makeFlower(R, 46, 0.15, -0.2, 1), 50, 50, 1);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">${res.join('')}</svg>`;
}
