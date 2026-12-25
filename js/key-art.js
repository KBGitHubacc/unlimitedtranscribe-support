// The key's bow: one cherry blossom, drawn large. Each petal is a bent, notched sheet in space, so it can really unfold,
// and the whole flower can turn round the shaft. What is printed is only its flat faces and knife cuts, in the inks of the hero branch.
// Its own measure: the middle is 0,0 and an open petal reaches 100.
const { sin, cos, atan2, min, abs, PI, round } = Math, TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, soft = t => t * t * (3 - 2 * t), part = (x, a, b) => clamp((x - a) / (b - a));
const dice = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const LEAF = '#5DB58C';
const INK = { rim: '#F7C5D8', plate: '#FFF6FA', side: '#FCE4ED', vein: '#F6CADB', heart: '#DE5C8E', back: '#F1A9C6', back2: '#F7C5D8', deep: '#DE5C8E', wine: '#8A2D5E', shade: '#E9A5C1' };

// ---------------------------------------------------------------- one petal
const S = [0, .07, .16, .27, .38, .49, .6, .7, .79, .87, .94, 1], W = [.05, .075, .135, .225, .312, .382, .43, .455, .456, .432, .384, .3]; // half width along the petal
const Q = [-1, -.9, -.76, -.6, -.45, -.31, -.18, -.07, 0, .06, .17, .3, .44, .6, .77, .9, 1], T = [.845, .905, .958, .99, 1, .994, .964, .912, .872, .905, .958, .99, 1, .988, .955, .902, .845]; // how far the tip reaches; the notch is in the middle
const N = S.length, M = Q.length;
const read = (xs, ys, x) => { let i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++; return mix(ys[i], ys[i + 1], clamp((x - xs[i]) / (xs[i + 1] - xs[i]))); };

function makePetals(seed) {
  const R = dice(seed), j = a => (R() - .5) * a;
  return Array.from({ length: 5 }, (_, i) => {
    const p = { phi: i * TAU / 5 + j(.1), len: .95 + R() * .1, wid: 1 + R() * .09, notch: .75 + R() * .5, bend: j(.34) - .04, w: S.map(() => 1 + j(.05)), t: Q.map(() => j(.014)), skew: j(.05) };
    const at = pts => { // (along, across) pairs; what depends on the shape alone is worked out once
      const o = new Float32Array(pts.length * 2.5); for (let k = 0; k < pts.length / 2; k++) { const s = clamp(pts[k * 2]), q = clamp(pts[k * 2 + 1], -1, 1); let i = 0; while (i < N - 2 && s > S[i + 1]) i++; o.set([s, q, tip(p, q), i, (s - S[i]) / (S[i + 1] - S[i])], k * 5); } return o;
    };
    // the light plate; towards the middle it is cut into a comb
    const comb = [], teeth = 8; for (let k = 0; k < teeth; k++) { const q = mix(-.8, .72, k / (teeth - 1)), d = .3 + .16 * abs(q); comb.push(d + .1 + R() * .13, q - .07 + j(.05), d - .05 + j(.09), q + .035 + j(.04)); }
    p.plate = at([...comb, .55, .83, .7, .9, .82, .91, .905, .86, .95, .74, .968, .55, .967, .36, .958, .18, .93, .07, .905, -.02, .935, -.1, .963, -.24, .969, -.42, .965, -.6, .945, -.76, .89, -.88, .8, -.92, .66, -.92, .5, -.88]);
    // the side away from the light, its edge cut along the veins
    p.side = at([.36 + j(.05), .3, .62, .36 + j(.05), .5, .46, .82, .5 + j(.05), .66, .6, .93, .72, .86, .86, .7, .905, .52, .84, .42, .66]);
    // the heart: a few long cuts that run out into the petal
    const heart = [0, -1]; for (let k = 0; k < 6; k++) { const q = mix(-.7, .74, k / 5), l = [.3, .43, .36, .5, .34, .28][k] + j(.07); heart.push(l, q + j(.09), .155 + R() * .05, q + .15); } heart.push(0, 1); p.heart = at(heart);
    p.root = at([0, -1, .15 + R() * .04, -.35, .09, -.08, .2 + R() * .04, .12, .08, .36, .13, .62, 0, 1]);
    p.veins = Array.from({ length: 9 }, (_, k) => { const q = mix(-.72, .7, k / 8) + j(.06), a = .46 + R() * .16, l = .16 + R() * .24, b = min(.93 - .3 * (abs(q) < .1), a + l); return at([a, q - .028, b, q * 1.06, a + .02, q + .028]); });
    p.nicks = Array.from({ length: 3 }, () => { const q = j(1.3), a = .78 + R() * .08; return at([a, q - .012, a + .07 + R() * .05, q * 1.03, a + .01, q + .014]); });
    // the back
    const bc = []; for (let k = 0; k < 6; k++) { const q = mix(-.78, .7, k / 5); bc.push(.62 + R() * .12, q, .4 + R() * .08, q + .14); } p.back = at([...bc, .6, .86, .8, .86, .93, .74, .955, .4, .92, 0, .955, -.4, .93, -.76, .78, -.88]);
    p.back2 = at([0, -1, .34, -.52, .2, -.26, .5, -.04, .22, .2, .38, .5, 0, 1]);
    return p;
  });
}
function tip(p, q) { const t = read(Q, T, q); return q > -.31 && q < .31 ? 1 + (t - 1) * p.notch : t; }

const STEPS = 20, FLAT = { ax: 0, ay: 0, az: 1, ux: 1, uy: 0, uz: 0, vx: 0, vy: 1, vz: 0 }, F = { ...FLAT };
const POSE = Array.from({ length: 5 }, () => ({ C: new Float32Array(STEPS + 2), S: new Float32Array(STEPS + 2), f: new Float32Array(N), faces: [null, null] }));
let X = 0, Y = 0, Z = 0;
function put(P, u, x) { // u along the bent middle line, x across it
  const v = u * STEPS, i = min(STEPS, v | 0), f = v - i, c = mix(P.C[i], P.C[i + 1], f), s = mix(P.S[i], P.S[i + 1], f), psi = x / P.rho, side = P.rho * sin(psi) * P.len, up = P.rho * (1 - cos(psi));
  const r = P.foot + ((P.c0 - c) / P.k - up * c) * P.len, z = ((s - P.s0) / P.k + up * s) * P.len;
  X = 100 * (r * P.rx + side * P.tx + z * F.ax); Y = 100 * (r * P.ry + side * P.ty + z * F.ay); Z = r * P.rz + side * P.tz + z * F.az;
}
function pose(P, p, e, roll) { // e: 0 shut .. 1 open
  const phi = p.phi + roll, c = cos(phi), s = sin(phi); P.p = p; P.e = e;
  P.rx = c * F.ux + s * F.vx; P.ry = c * F.uy + s * F.vy; P.rz = c * F.uz + s * F.vz; P.tx = -s * F.ux + c * F.vx; P.ty = -s * F.uy + c * F.vy; P.tz = -s * F.uz + c * F.vz;
  P.a = mix(.42, 1.36, soft(clamp(e))); const end = mix(-.75, 1.62 + p.bend, e); P.k = end - P.a; if (abs(P.k) < 1e-3) P.k = 1e-3; P.c0 = cos(P.a); P.s0 = sin(P.a); P.rho = mix(.26, 1.25, clamp(e)); P.len = p.len * mix(.62, .97, soft(clamp(e))); P.foot = .035;
  for (let q = 0; q < STEPS + 2; q++) { const th = P.a + P.k * q / STEPS; P.C[q] = cos(th); P.S[q] = sin(th); }
  for (let i = 0; i < N; i++) { const th = P.a + P.k * S[i] * .96, g = sin(th) * F.az - cos(th) * P.rz, psi = P.tz >= 0 ? atan2(g, P.tz) : -atan2(g, -P.tz); P.f[i] = clamp(psi * P.rho / (W[i] * p.wid), -1, 1); }
  P.faces[0] = face(P, false); P.faces[1] = face(P, true); put(P, .62, 0); P.d = Z;
}
const width = (P, i) => W[i] * P.p.wid * P.p.w[i];
function face(P, inner) { // the visible part of one side of the petal, as a list of points; null if none of it is seen
  const left = P.tz >= 0 === inner, o = [], p = P.p; let area = 0;
  for (let i = 0; i < N; i++) { const f = P.f[i], a = left ? -1 : f; area += (left ? f : 1) - a; put(P, S[i] * tip(p, a), a * width(P, i)); o.push(X, Y); }
  const f = P.f[N - 1], a = left ? -1 : f, b = left ? f : 1;
  for (let i = 0; i < M; i++) if (Q[i] > a && Q[i] < b) { put(P, 1 + (T[i] - 1) * (i > 5 && i < 11 ? p.notch : 1) + p.t[i], (Q[i] + p.skew * (1 - abs(Q[i]))) * width(P, N - 1)); o.push(X, Y); }
  for (let i = N - 1; i >= 0; i--) { const q = left ? P.f[i] : 1; put(P, S[i] * tip(p, q), q * width(P, i)); o.push(X, Y); }
  return area > .08 ? o : null;
}
const trace = (g, o, dx = 0, dy = 0) => { g.moveTo(o[0] + dx, o[1] + dy); for (let i = 2; i < o.length; i += 2) g.lineTo(o[i] + dx, o[i + 1] + dy); g.closePath(); };
function cut(g, P, inner, a, dx = 0, dy = 0) { // a knife cut on one side, kept inside the part of it that is seen
  const left = P.tz >= 0 === inner;
  for (let i = 0; i < a.length; i += 5) { const j = a[i + 3], w = mix(width(P, j), width(P, j + 1), a[i + 4]), f = mix(P.f[j], P.f[j + 1], a[i + 4]); let q = a[i + 1], t = a[i + 2]; if (left ? q > f : q < f) { q = f; t = tip(P.p, q); } put(P, a[i] * t, q * w); i ? g.lineTo(X + dx, Y + dy) : g.moveTo(X + dx, Y + dy); }
  g.closePath();
}
const ink = (g, c, f) => { g.fillStyle = c; g.beginPath(); f(); g.fill(); };
const HEX = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), blend = (a, b, t) => { const p = HEX(a), q = HEX(b); return '#' + p.map((v, i) => round(mix(v, q[i], t)).toString(16).padStart(2, '0')).join(''); };

function printPetal(g, P, K, below) {
  const reg = 1.5, [back, front] = P.faces;
  for (const o of below) { g.save(); g.beginPath(); trace(g, o); g.clip(); ink(g, K.shade, () => { for (const q of P.faces) if (q) trace(g, q, 2.6, 3.6); }); g.restore(); }
  if (back) {
    ink(g, blend(K.deep, K.back, part(P.e, .12, .6)), () => trace(g, back));
    if (P.e > .16) { ink(g, blend(K.back, K.back2, part(P.e, .2, .6)), () => cut(g, P, false, P.p.back, -reg * .7, -reg * .7)); ink(g, K.deep, () => cut(g, P, false, P.p.back2)); }
  }
  if (front) {
    const pale = part(P.e, .5, .96), tint = (a, b) => (pale >= 1 ? b : blend(a, b, pale)); // it pales as it opens
    ink(g, tint(K.back, K.rim), () => trace(g, front)); ink(g, tint(K.back2, K.plate), () => cut(g, P, true, P.p.plate, -reg, -reg)); ink(g, tint(K.back2, K.side), () => cut(g, P, true, P.p.side, -reg, -reg));
    if (P.e > .3) { ink(g, tint(K.back, K.vein), () => { for (const v of P.p.veins) cut(g, P, true, v, -reg * .4, -reg * .4); }); ink(g, K.rim, () => { for (const v of P.p.nicks) cut(g, P, true, v); }); }
    ink(g, K.heart, () => cut(g, P, true, P.p.heart)); ink(g, K.wine, () => cut(g, P, true, P.p.root));
  }
}

// ---------------------------------------------------------------- the flower
export function flower(seed = 5) {
  const petals = makePetals(seed), R = dice(seed + 40), st = Array.from({ length: 19 }, (_, i) => [i * TAU / 19 * 1.0 + (R() - .5) * .34, .28 + R() * .74, .36 + R() * .2]);
  // `open`: five numbers, 0 shut .. 1 open. `turn`: how far the key has been turned, in radians. `roll`: where the first petal points.
  return function draw(g, open, { inks = INK, turn = 0, roll = 0, heart = 1 } = {}) {
    Object.assign(F, FLAT);
    const s = sin(turn), c = cos(turn); Object.assign(F, { ay: s, az: c, vy: c, vz: -s });
    petals.forEach((p, i) => pose(POSE[i], p, open[i], roll));
    const order = [0, 1, 2, 3, 4], sum = open.reduce((a, b) => a + clamp(b), 0), done = []; if (abs(turn) > .02) order.sort((a, b) => POSE[a].d - POSE[b].d);
    const front = c > 0, print = i => { const P = POSE[i]; if (open[i] <= .02) return; printPetal(g, P, inks, done); for (const o of P.faces) if (o) done.push(o); };
    if (front) sepals(g, inks, roll);
    for (const i of order) if (open[i] >= .5) print(i);
    if (front) bud(g, inks, roll, sum);
    for (const i of order) if (open[i] < .5) print(i);
    if (front) stamens(g, inks, st, roll, heart); else sepals(g, inks, roll);
  };
}
// what is still shut, seen from above: each petal is folded over the next, and only its pale edge shows.
// It unwinds by one petal with every petal that opens, so it always looks the same and always gets smaller.
function bud(g, K, roll, done) {
  const r = (20 + (5 - done) * 2.5) * soft(part(5 - done, .12, .62)), spin = roll + done * TAU / 5; if (r < 1) return;
  const blob = (R, c, x = 0, y = 0) => ink(g, c, () => { for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + spin, q = R * (1 + .045 * sin(i * TAU / 3) + .02 * sin(i * TAU / 5 + 1)); i ? g.lineTo(x + cos(a) * q, y + sin(a) * q) : g.moveTo(x + cos(a) * q, y + sin(a) * q); } });
  blob(r + 1.6, K.wine, 1.2, 1.6); blob(r, K.deep);
  const swirl = (from, sweep, r0, r1, thick, c) => ink(g, c, () => { const m = 8, at = (f, w) => { const a = from + sweep * f, q = r * mix(r0, r1, f ** .82) + w; return [cos(a) * q, sin(a) * q]; }; for (let i = 0; i <= m; i++) { const [x, y] = at(i / m, 0); i ? g.lineTo(x, y) : g.moveTo(x, y); } for (let i = m - 1; i > 0; i--) { const f = i / m, [x, y] = at(f, -thick * sin(PI * f ** .7) * (.9 + .2 * sin(i * 2.3))); g.lineTo(x, y); } });
  for (let i = 0; i < 5; i++) {
    const a = spin + i * TAU / 5 - .75, lit = clamp(cos(a + 2.86) + .35); // the light comes from the upper left
    if (lit > .02) swirl(a + .1, 1.75, .97, .3, r * .36 * lit, K.back);
    swirl(a, 2.25, 1.02, .1, r * .13, K.back2); swirl(a + .02, 2.25, 1.02, .1, -r * .07, K.wine);
  }
}
function sepals(g, K, roll) {
  const w = 1.5;
  ink(g, K.wine, () => { for (let i = 0; i < 5; i++) { const phi = roll + (i + .5) * TAU / 5, c = cos(phi), s = sin(phi), rx = c * F.ux + s * F.vx, ry = c * F.uy + s * F.vy, tx = -s * F.ux + c * F.vx, ty = -s * F.uy + c * F.vy; [[0, -7], [16, -8.6], [30, -4.4], [38, 0], [29, 4.6], [15, 8.4], [0, 7]].forEach(([l, q], k) => { const r = sin(w) * l, z = cos(w) * l, a = r * rx + q * tx + z * F.ax, b = r * ry + q * ty + z * F.ay; k ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); } });
}
function stamens(g, K, st, roll, k) {
  if (k <= 0) return; const at = (a, r, z) => { X = 100 * (r * (cos(a) * F.ux + sin(a) * F.vx) + z * F.ax); Y = 100 * (r * (cos(a) * F.uy + sin(a) * F.vy) + z * F.ay); };
  ink(g, K.heart, () => { at(0, 0, .03); g.arc(X, Y, 8.6 * mix(.6, 1, k), 0, TAU); });
  ink(g, K.heart, () => { for (const [a, b, l] of st) { const n = l * k; at(a + .16, .03, .04); g.moveTo(X, Y); at(a, .03 + sin(b) * n, .05 + cos(b) * n); const x = X, y = Y; g.lineTo(x, y); at(a - .16, .03, .04); g.lineTo(X, Y); g.closePath(); } });
  g.strokeStyle = K.heart; g.lineWidth = 1.25; g.beginPath(); for (const [a, b, l] of st) { const n = l * k; at(a, .03, .05); g.moveTo(X, Y); at(a, .03 + sin(b) * n, .05 + cos(b) * n); g.lineTo(X, Y); } g.stroke();
  ink(g, K.wine, () => { for (const [a, b, l] of st) { const n = l * k; at(a, .03 + sin(b) * n, .05 + cos(b) * n); const r = 2.7 * mix(.5, 1, k), t = a * 3; for (let q = 0; q < 6; q++) { const x = X + cos(t + q * TAU / 6) * r * (q % 2 ? 1 : 1.12), y = Y + sin(t + q * TAU / 6) * r; q ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); } });
  ink(g, LEAF, () => { at(0, 0, .08); g.arc(X, Y, 4, 0, TAU); });
}
