// Small tools for the page's own cuts: the same few flat inks as the branch, printed one over the other.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ratio = () => Math.min(2, globalThis.devicePixelRatio || 1);
export const random = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const TAU = Math.PI * 2;

// a canvas at its layout size, ready to draw in CSS pixels
export function fit(canvas) {
  const W = canvas.clientWidth, H = canvas.clientHeight, D = ratio(), g = canvas.getContext('2d');
  canvas.width = Math.round(W * D); canvas.height = Math.round(H * D); g.setTransform(D, 0, 0, D, 0, 0);
  return { g, W, H };
}

// svg markup to a small picture that can be stamped
export const picture = (svg, size) => new Promise((yes, no) => {
  const im = new Image(), px = Math.ceil(size * ratio());
  im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(im, 0, 0, px, px); yes(c); };
  im.onerror = no; im.src = 'data:image/svg+xml,' + encodeURIComponent(svg.replace('<svg ', `<svg width="${px}" height="${px}" `));
});

// the crown's four inks: the shade inside it, the pink, the light pink, the light
const TONES = [['#6F4787', '#5D3A75'], ['#C678A6', '#A15586'], ['#EDA9C6', '#D9709F'], ['#FFF4F8', '#DE5C8E']];
function floret(g, x, y, r, turn, [petal, heart]) {
  g.fillStyle = petal;
  for (let i = 0; i < 5; i++) { const a = turn + i * TAU / 5; g.beginPath(); g.ellipse(x + Math.cos(a) * r * .56, y + Math.sin(a) * r * .56, r * .5, r * .43, a, 0, TAU); g.fill(); }
  g.fillStyle = heart; g.beginPath(); g.arc(x, y, r * .25, 0, TAU); g.fill();
}
const posies = new Map();
function posy(tone, v, r) {
  const D = ratio(), key = `${tone}/${v}/${r.toFixed(1)}/${D}`; let c = posies.get(key); if (c) return c;
  const R = random(tone * 40 + v + 5), w = r * 6.4, g = (c = document.createElement('canvas')).getContext('2d'); c.width = c.height = Math.ceil(w * D); g.scale(D, D); c.w = w;
  for (let i = 0; i < 6; i++) { const a = i * TAU / 5 + R() * .7, d = i === 5 ? 0 : r * (1.15 + R() * .6); floret(g, w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d, r * (.85 + R() * .3), R() * TAU, TONES[tone]); }
  posies.set(key, c); return c;
}

// a cherry tree in full bloom, from above: a few cushions of flowers, light from the upper left, a hard shadow on the ground
export function crown(g, X, Y, r, seed, shade) {
  const R = random(seed), f = Math.max(3.6, r * .062), pads = [[0, 0, .56]], n = 8, off = R() * TAU;
  for (let i = 0; i < n; i++) { const a = off + i * TAU / n + (R() - .5) * .5, q = .27 + R() * .2, d = .98 - q * (.86 + R() * .3); pads.push([Math.cos(a) * d, Math.sin(a) * d, q]); }
  const edge = pads.map(() => [R() * TAU, R() * TAU]), rim = (k, a) => 1 + .09 * Math.sin(3 * a + edge[k][0]) + .07 * Math.sin(5 * a + edge[k][1]);
  g.fillStyle = shade;
  pads.forEach(([x, y, q], k) => { g.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, d = q * r * rim(k, a) * (i % 2 ? 1.05 : .98); g.lineTo(X + x * r + r * .2 + Math.cos(a) * d, Y + y * r + r * .24 + Math.sin(a) * d); } g.fill(); });
  // the wood shows between the cushions
  g.fillStyle = '#33213F';
  for (const [x, y] of pads.slice(1)) { const l = Math.hypot(x, y), nx = -y / l, ny = x / l, w = r * .045; g.beginPath(); g.moveTo(X + nx * w, Y + ny * w); g.lineTo(X + x * r * 1.06, Y + y * r * 1.06); g.lineTo(X - nx * w, Y - ny * w); g.fill(); }
  const order = pads.map((_, i) => i).sort((a, b) => pads[a][1] - pads[b][1] || a - b); order.push(order.splice(order.indexOf(0), 1)[0]);
  for (const k of order) {
    const [px, py, q] = pads[k], rad = q * r, step = f * 1.95, at = [];
    for (let y = -rad * 1.15; y < rad * 1.15; y += step * .84) for (let x = -rad * 1.15 + R() * step; x < rad * 1.15; x += step) {
      const a = x + (R() - .5) * step * .7, b = y + (R() - .5) * step * .7, d = Math.hypot(a, b) / rad, e = rim(k, Math.atan2(b, a)); if (d > e) continue;
      at.push([X + px * r + a, Y + py * r + b, (-(a / rad) * .5 - (b / rad) * .78) + (R() - .5) * .2]);
    }
    for (const [tone, least, drop, part] of [[0, -9, 3.2, 1], [1, -.5, 1.2, 1], [2, -.12, -1, 1], [3, .34, -2.6, .62]]) for (const [x, y, light] of at) if (light > least && (part === 1 || R() < part)) { const c = posy(tone, R() * 4 | 0, f), s = .82 + R() * .3; g.save(); g.translate(x + drop * f * .28, y + drop * f * .34); g.rotate(R() * TAU); g.drawImage(c, -c.w * s / 2, -c.w * s / 2, c.w * s, c.w * s); g.restore(); }
  }
}

// petals that have already fallen
export function fallen(g, pictures, spots, size) {
  spots.forEach(([x, y, a], i) => { const s = size * (.8 + (i % 3) * .16); g.save(); g.translate(x, y); g.rotate(a); g.drawImage(pictures[i % pictures.length], -s / 2, -s / 2, s, s); g.restore(); });
}
