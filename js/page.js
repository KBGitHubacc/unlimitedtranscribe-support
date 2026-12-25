// UnlimitedTranscribe, the page. Everything here is an addition: without it all text, pictures and links are still there.
import { threeTexts } from './words.js';
import { garden } from './garden.js';
import { hours, trained } from './long.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 900px) and (min-aspect-ratio: 1/1)');

// The drawings come from branch.js. If it is missing or fails, the page goes on without them.
const drawing = Promise.all([
  import('./branch.js').catch(() => null),
  fetch('data/envelope.json').then(r => r.json()).catch(() => null),
]).then(([art, envelope]) => ({ art: art && tryTo(() => art.petalSvg('petal', 1)) ? art : null, envelope: envelope || [] }));
function tryTo(f) { try { return f(); } catch { return undefined; } }

// tells `f` when an element comes into view or leaves it; a hidden tab counts as out of view
function seen(el, f, options) {
  let inside = false, was = false; const need = options?.threshold || 0;
  const say = () => { const on = inside && !document.hidden; if (on !== was) { was = on; f(on); } };
  new IntersectionObserver(all => { const e = all[all.length - 1]; inside = e.isIntersecting && e.intersectionRatio >= need; say(); }, options).observe(el);
  document.addEventListener('visibilitychange', say);
}

/* ------------------------------------------------------------------ the player */
function player({ art, envelope }) {
  const hero = $('.hero'), canvas = $('.hero-art'), track = $('.track'), seek = $('.seek'), button = $('.play');
  const thumb = $('.thumb'), heard = $('.heard'), tip = $('.tip');
  const END = 31, lines = $$('.lines li').map(el => ({ el, t: +el.dataset.t }));
  const FROM = wide.matches ? 19.05 : 21.9; // where the opening begins, a little before the tree is found; upright, only the crown is in the first screen, so it comes sooner
  let t = END, playing = false, now = lines.findIndex(l => l.el.classList.contains('on')), before = 0, inView = false, touched = false, opening = 0, said = END;
  let branch = art && tryTo(() => art.createBranch(canvas, { envelope, hz: 40, from: 0, to: END, variant: 'hero', seed: 7 }));
  document.documentElement.classList.toggle('noart', !branch); // still pictures take the place of the drawings

  // where each moment sits on the branch, sampled once per layout
  let path = [];
  const measure = () => {
    const w = canvas.clientWidth || track.clientWidth, h = canvas.clientHeight;
    path = Array.from({ length: 249 }, (_, i) => { const p = i / 248, q = branch ? branch.pointAt(p) : { x: p * w * .96, y: h * .8 }; return { p, x: q.x, y: q.y }; });
  };
  const at = p => { const f = clamp(p) * 248, i = Math.min(247, f | 0), a = path[i], b = path[i + 1], k = f - i; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; };

  const show = (s, line = s) => { // `line` is the moment whose words are shown
    t = clamp(s, 0, END); said = line;
    const p = t / END, w = track.clientWidth || 1, a = at(p), x = Math.max(0, a.x);
    if (branch) tryTo(() => branch.setProgress(p));
    thumb.style.transform = `translateX(${x}px)`;
    heard.style.transform = `scaleX(${x / w})`;
    tip.style.transform = `translate(${a.x}px,${a.y + canvas.offsetTop}px)`;
    let i = lines.length - 1; while (i > 0 && lines[i].t > line + .001) i--;
    if (i !== now) { lines[now].el.classList.remove('on'); lines[i].el.classList.add('on'); now = i; }
    seek.value = Math.round(t);
    seek.setAttribute('aria-valuetext', `${Math.round(t)} of ${END} seconds`);
  };

  const step = n => {
    if (!playing) return;
    const d = Math.min(.1, (n - before) / 1000); before = n;
    show(calm.matches ? (lines[now + 1] && t + d >= lines[now + 1].t ? lines[now + 1].t : t + d) : t + d);
    speak();
    if (t >= END) stop(); else requestAnimationFrame(step);
  };
  const halt = () => { cancelAnimationFrame(opening); opening = 0; };
  const start = () => { halt(); if (playing) return; if (t >= END) show(0); playing = true; before = performance.now(); hero.classList.add('playing'); button.setAttribute('aria-label', 'Pause the demo recording'); requestAnimationFrame(step); };
  const stop = () => { playing = false; halt(); hush(); hero.classList.remove('playing'); button.setAttribute('aria-label', 'Play the demo recording'); if (inView && !calm.matches) tryTo(() => branch?.play()); };
  button.addEventListener('click', () => { touched = true; playing ? stop() : start(); });
  seek.addEventListener('input', () => { touched = true; stop(); show(+seek.value); });

  // dragging: on the time line by x, on the branch itself by the nearest point of the wood
  const nearest = (x, y) => { let best = null, d = 1e9; for (const q of path) { const e = y === null ? Math.abs(q.x - x) : Math.hypot(q.x - x, (q.y - y)); if (e < d) { d = e; best = q; } } return { p: best.p, d }; };
  const drag = (el, find) => {
    let id = null;
    el.addEventListener('pointerdown', e => { if (e.button) return; const p = find(e, true); if (p === null) return; id = e.pointerId; touched = true; stop(); tryTo(() => el.setPointerCapture(id)); hero.classList.add('dragging'); show(p * END); if (e.pointerType === 'mouse') { e.preventDefault(); seek.focus({ preventScroll: true, focusVisible: false }); } });
    el.addEventListener('pointermove', e => { if (e.pointerId === id) show(find(e, false) * END); else if (e.pointerType === 'mouse' && el === canvas) el.style.cursor = find(e, true) === null ? '' : 'ew-resize'; });
    for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, e => { if (e.pointerId === id) { id = null; hero.classList.remove('dragging'); } });
  };
  drag(track, e => nearest(e.clientX - track.getBoundingClientRect().left, null).p);
  drag(canvas, (e, first) => { const r = canvas.getBoundingClientRect(), n = nearest(e.clientX - r.left, e.clientY - r.top); return first && n.d > 56 ? null : n.p; });

  // The headline's width axis is an instrument: once, while the first sentence is heard, the letters of "an hour of talking"
  // take their width from its loudness. In the pause after it they are all alike again, and stay so.
  let letters = null, spoken = false, until = 0;
  const loud = s => { const f = s * 40, i = f | 0; return (envelope[i] || 0) + ((envelope[i + 1] || 0) - (envelope[i] || 0)) * (f - i); };
  const listen = to => {
    if (spoken || calm.matches || !envelope.length) return;
    spoken = true; until = to; letters = [];
    $('#promise').setAttribute('aria-label', $('#promise').textContent);
    for (const part of $$('.talk')) { part.dataset.text = part.textContent; part.textContent = ''; for (const c of part.dataset.text) { if (c === ' ') part.append(' '); else { const s = document.createElement('span'); s.textContent = c; s.w = 0; part.append(s); letters.push(s); } } }
  };
  const speak = () => {
    if (!letters) return; if (t > until) return hush();
    const v = letters.map((_, i) => loud(t - i * .052)), mean = v.reduce((a, b) => a + b, 0) / v.length, fade = clamp((until - t) / .5);
    letters.forEach((s, i) => { s.w += ((v[i] - mean) * 74 * fade - s.w) * .34; s.style.fontStretch = (72 + Math.round(clamp(s.w, -20, 46))) + '%'; });
  };
  const hush = () => { if (!letters) return; letters = null; for (const part of $$('.talk')) part.textContent = part.dataset.text; $('#promise').removeAttribute('aria-label'); };

  // it plays once by itself, as soon as it is in view: the branch shoots up to FROM, then goes on in real time
  // (upright, the branch lies low in the first screen or under it: it waits until the crown can be seen)
  let waiting = !calm.matches, lettered = false, crown = wide.matches;
  const open = () => {
    if (!waiting || !lettered || !inView || !crown) return; waiting = false; if (touched) return;
    const began = performance.now();
    const grow = n => { const k = clamp((n - began) / 1500); show(FROM * (1 - (1 - k) ** 3), FROM); if (k < 1) opening = requestAnimationFrame(grow); else { listen(FROM + 3.55); start(); } };
    opening = requestAnimationFrame(grow);
  };

  measure(); if (waiting) show(0, FROM); else show(END);
  addEventListener('resize', () => { tryTo(() => branch?.resize()); measure(); show(t, said); });
  let was = false;
  seen(hero, on => {
    inView = on;
    if (!on) { was = playing || !!opening; if (opening) show(FROM); if (was) stop(); tryTo(() => branch?.pause()); }
    else if (was) { was = false; start(); }
    else if (waiting) open();
    else if (!playing && !opening && !calm.matches) tryTo(() => branch?.play());
  }, { threshold: .25 });
  if (!crown) seen(canvas, on => { if (on) { crown = true; open(); } }, { threshold: Math.min(.62, .8 * innerHeight / (canvas.clientHeight || innerHeight)) });
  document.fonts.ready.then(() => { lettered = true; open(); });
}

/* ------------------------------------------------------------------ one recording, three texts */
function texts() {
  const root = $('.texts'), sheet = threeTexts(root, calm), tall = () => $('.sheet').getBoundingClientRect().bottom - $('#h-texts').getBoundingClientRect().top;
  let zone = 0, chosen = false;
  // on a wide screen the sheet stays put for a moment and the scroll turns it over; nothing is held back or taken over
  const fit = () => { root.classList.remove('pinned'); root.classList.toggle('pinned', wide.matches && !calm.matches && tall() <= innerHeight - 40); };
  const span = () => { const r = root.getBoundingClientRect(); return { top: r.top, room: r.height - innerHeight }; };
  const follow = () => {
    if (!root.classList.contains('pinned')) return;
    const { top, room } = span(), z = clamp(Math.floor(clamp(-top / room) * 3 + .02), 0, 2);
    if (z !== zone) { zone = z; sheet.go(z); }
  };
  root.addEventListener('choose', e => {
    chosen = true; sheet.go(e.detail);
    if (root.classList.contains('pinned')) { const { top, room } = span(); zone = e.detail; if (top <= 1 && top >= -room) scrollTo({ top: scrollY + top + room * (e.detail + .5) / 3, behavior: 'instant' }); }
  });
  fit(); addEventListener('resize', fit); document.fonts.ready.then(fit); addEventListener('scroll', follow, { passive: true });
  // elsewhere the sheet turns over once by itself, to show that it can
  seen($('.sheet'), on => { if (on && !root.classList.contains('pinned') && !calm.matches) setTimeout(() => { if (!chosen && !document.hidden && sheet.now === 0 && !root.contains(document.activeElement)) { chosen = true; sheet.go(1); } }, 1500); }, { threshold: .75 });
}

/* ------------------------------------------------------------------ where the recording goes */
function privacy(d) {
  const root = $('.garden'), plan = garden(root, d, calm);
  for (const r of $$('input[name=where]', root)) { r.addEventListener('change', () => plan.set(r.value)); if (r.checked) plan.set(r.value); }
  seen(root, on => (on ? plan.start() : plan.stop()));
  addEventListener('resize', plan.lay); document.fonts.ready.then(plan.lay);
}

/* ------------------------------------------------------------------ the long ones */
function long(d) {
  const root = $('.long'), h = hours(root, d, calm), t = trained($('.trained'), d, calm);
  seen($('.hours .longest', root), h.seen, { rootMargin: '0px 0px -18% 0px' }); seen($('.trained'), t.seen, { threshold: .35 });
}

/* ------------------------------------------------------------------ the evening tree */
function finale({ art }) {
  const canvas = $('.finale-art'); let k = 0, raf = 0, before = 0, on = false;
  const tree = art && tryTo(() => art.createBranch(canvas, { variant: 'finale', seed: 7 })); if (!tree) return;
  const show = p => { k = clamp(p); tryTo(() => tree.setProgress(k)); };
  const frame = n => { const d = Math.min(.05, (n - before) / 1000); before = n; show(k + d / 5.2); raf = k < 1 && on ? requestAnimationFrame(frame) : 0; if (k >= 1 && on) tryTo(() => tree.play()); };
  show(calm.matches ? 1 : 0);
  addEventListener('resize', () => tryTo(() => tree.resize()));
  seen(canvas, v => { on = v; if (calm.matches) return; if (!v) tryTo(() => tree.pause()); else if (k >= 1) tryTo(() => tree.play()); else if (!raf) { before = performance.now(); raf = requestAnimationFrame(frame); } }, { threshold: .25 });
}

/* ------------------------------------------------------------------ the key: its five petals open once, when it is seen */
function ownKey() {
  const box = $('.big-key'), near = new IntersectionObserver(all => {
    if (!all.some(e => e.isIntersecting)) return; near.disconnect(); if (calm.matches) return;
    const parts = ['place', 'twigs', 'shaft'].map(name => Object.assign(new Image(), { src: `img/key-${name}.svg`, alt: '' })), canvas = document.createElement('canvas');
    Promise.all([import('./key-art.js'), ...parts.map(p => p.decode())]).then(([{ flower }]) => {
      const draw = flower(5), g = canvas.getContext('2d'), open = [0, 0, 0, 0, 0]; let began = 0, heart = 0; canvas.setAttribute('aria-hidden', 'true');
      const paint = () => { const size = Math.round(canvas.clientHeight * Math.min(2, devicePixelRatio || 1)); if (!size) return; if (canvas.width !== size) canvas.width = canvas.height = size; const k = size / 222; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, size, size); g.setTransform(k, 0, 0, k, size / 2, size / 2); draw(g, open, { roll: -Math.PI * .6, heart }); };
      const frame = n => { began ||= n; const t = n - began; open.forEach((_, i) => { const q = clamp((t - i * 240) / 1100); open[i] = 1 - (1 - q) ** 3 + .07 * Math.sin(Math.PI * clamp(q * 1.35 - .35)); }); heart = 1 - (1 - clamp((t - 1500) / 800)) ** 3; paint(); if (t < 2500) requestAnimationFrame(frame); };
      box.replaceChildren(...parts, canvas); paint(); addEventListener('resize', paint);
      seen(box, on => { if (on && !began) requestAnimationFrame(frame); }, { threshold: .7 });
    }).catch(() => {});
  }, { rootMargin: '600px 0px' }); near.observe(box);
}

tryTo(texts); tryTo(ownKey);
drawing.then(d => { for (const make of [player, privacy, long, finale]) tryTo(() => make(d)); });

// on a phone the Mac's window is wider than the screen: it can be swiped, and scrolled with the keys
{
  const desk = $('.desk');
  const open = () => { const more = desk.scrollWidth > desk.clientWidth + 1; if (more) { desk.tabIndex = 0; desk.setAttribute('role', 'group'); desk.setAttribute('aria-label', 'The Mac window'); } else { desk.removeAttribute('tabindex'); desk.removeAttribute('role'); desk.removeAttribute('aria-label'); } };
  open(); addEventListener('resize', open);
}

// the other pictures are fetched when the table comes into view
seen($('.stage'), on => { if (on) $('.stage').classList.add('near'); }, { threshold: .15 });
// the label swings once when you get to it
seen($('.label-tag'), on => { if (on && !calm.matches) $('.swing').classList.add('swinging'); }, { threshold: .5 });
// past its end the page is evening, past its beginning it is morning
seen($('.ground'), on => document.documentElement.classList.toggle('night', on));
