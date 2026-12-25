// The key guide. Five steps, five petals. Without this file all steps stand on the page one after the other, with all their links.
import { flower } from './key-art.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, tryTo = f => { try { return f(); } catch { return undefined; } };
const calm = matchMedia('(prefers-reduced-motion: reduce)'), lying = matchMedia('(min-width: 900px) and (min-aspect-ratio: 1/1) and (min-height: 540px)'), page = document.documentElement, setup = $('.setup');
const ACTS = ['start', 'step-1', 'step-2', 'step-3', 'step-4', 'step-5', 'done'].map(id => document.getElementById(id));
const out = t => 1 - (1 - t) ** 3, inOut = t => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const still = () => calm.matches || document.hidden;
const act = hash => ACTS.findIndex(a => '#' + a.id === hash), url = () => (location.hash ? act(location.hash) : 0); // -1: the address names no step
let at = +page.dataset.at || 0;

/* ------------------------------------------------------------------ the living key */
const HALF = .55; // how far the petal of the step you are on is open
const key = (() => {
  const el = $('.key'), canvas = $('.bow'), twigs = $('.twigs'), g = canvas.getContext('2d'), draw = flower(5), roll = -Math.PI / 2 - Math.PI / 10;
  const open = [0, 0, 0, 0, 0]; let heart = 0, turn = 0, raf = 0, pose = null, moving = null, free = true;
  const goal = s => open.map((_, i) => (i + 1 < s || s === 6 ? 1 : i + 1 === s ? HALF : 0));
  const paint = () => {
    const D = Math.min(2, devicePixelRatio || 1), size = Math.round(canvas.clientHeight * D); if (!size) return;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, size, size); const k = size / 222; g.setTransform(k, 0, 0, k, size / 2, size / 2);
    draw(g, open, { roll, turn, heart }); twigs.style.transform = turn ? `scaleY(${Math.cos(turn)})` : '';
  };
  // the key lies in the empty slot of the act on stage
  const place = () => { const s = $('.slot', ACTS[at]).getBoundingClientRect(), r = setup.getBoundingClientRect(); return { x: s.left - r.left, y: s.top - r.top, w: s.width }; };
  const lay = (p = place()) => { pose = p; el.style.setProperty('--w', p.w + 'px'); el.style.transform = `translate(${p.x}px,${p.y}px)`; el.classList.add('lies'); paint(); };
  const move = () => { // the blossom's middle travels, and the key grows or shrinks round it
    const from = pose, to = place(), mid = p => [p.x + p.w * .1642, p.y + p.w * .1642]; moving?.cancel(); lay(to);
    if (still() || Math.abs(from.x - to.x) + Math.abs(from.y - to.y) + Math.abs(from.w - to.w) < 1) return;
    const a = mid(from), b = mid(to);
    moving = el.animate([{ transform: `translate(${to.x + a[0] - b[0]}px,${to.y + a[1] - b[1]}px) scale(${from.w / to.w})` }, { transform: `translate(${to.x}px,${to.y}px) scale(1)` }], { duration: 900, easing: 'cubic-bezier(.5, 0, .15, 1)' });
  };
  const run = (length, step, end) => { cancelAnimationFrame(raf); free = false; const began = performance.now(); const frame = n => { const t = n - began; step(Math.max(0, t)); paint(); if (t < length) raf = requestAnimationFrame(frame); else { free = true; end?.(); } }; raf = requestAnimationFrame(frame); };
  const set = s => { cancelAnimationFrame(raf); free = true; goal(s).forEach((v, i) => { open[i] = v; }); heart = s === 6 ? 1 : 0; turn = 0; paint(); };
  // the finished petal opens first, then the next one begins; going back they fold again in the other order
  const bloom = s => {
    if (still()) return set(s);
    const to = goal(s), from = open.slice(), h0 = heart, h1 = s === 6 ? 1 : 0, on = to.map((v, i) => i).filter(i => to[i] > from[i] + .01), off = to.map((v, i) => i).filter(i => to[i] < from[i] - .01).reverse();
    const delay = to.map((v, i) => 130 * Math.max(0, on.indexOf(i), off.indexOf(i)) + (v === HALF && !from[i] ? 180 : 0)), T = 1000;
    turn = 0;
    run(Math.max(...delay) + T + (h1 ? 500 : 0), t => {
      to.forEach((v, i) => { const q = clamp((t - delay[i]) / T), e = v > from[i] ? out(q) + .07 * Math.sin(Math.PI * clamp(q * 1.35 - .35)) * (v === 1) : inOut(q); open[i] = mix(from[i], v, e); });
      heart = mix(h0, h1, out(clamp((t - (h1 ? 750 : 0)) / 700)));
    });
  };
  const spin = (wait, length) => run(wait + length, t => { const q = clamp((t - wait) / length); goal(6).forEach((v, i) => { open[i] = mix(open[i], v, clamp(t / 700)); }); heart = Math.max(heart, out(clamp((t - 500) / 700))); turn = q < 1 ? Math.PI * 2 * inOut(q) : 0; }, () => { turn = 0; paint(); });
  // the petal under the pointer lifts a little
  const peek = i => { if (still() || !free) return; const from = open.slice(), to = goal(at).map((v, j) => (j === i ? Math.min(1, v + .24) : v)); if (from.some((v, j) => Math.abs(v - to[j]) > .004)) run(340, t => { to.forEach((v, j) => { open[j] = mix(from[j], v, out(clamp(t / 340))); }); free = true; }); };
  // the opening shows what is going to happen: the five petals unfold one by one, and close again
  const promise = () => { if (still()) return; run(3300, t => { open.forEach((_, i) => { open[i] = .82 * out(clamp((t - 350 - i * 170) / 650)) * (1 - inOut(clamp((t - 1900 - (4 - i) * 90) / 850))); }); }, () => set(at)); };
  return { el, lay, move, bloom, set, spin, promise, peek };
})();

/* ------------------------------------------------------------------ what to press
   Every drawing is finished as it stands in the page. A scene plays up to that state from an earlier one. */
const SHUT = { x: -128, y: 4 }; // where the blossom is, seen from the sheet: the petal comes from there
const scenes = [null,
  s => { s.sway('.other', 520); s.press(1250, 'a'); },
  s => { s.press(1250); s.play('.sum', [{ transform: 'translateY(62px)' }, { transform: 'none' }], 1620, 520); s.play('.switch', [{ transform: 'none' }, { transform: 'translate(-3px,0)' }, { transform: 'translate(3px,0)' }, { transform: 'none' }], 2350, 380); },
  s => { s.press(1250); s.play('.slip', [0, .3, .42, .72, .84, 1].map((offset, i) => ({ offset, transform: `translateY(${[-122, -80, -80, -30, -30, 0][i]}px)`, easing: 'cubic-bezier(.3, 0, .5, 1)' })), 1620, 1100); },
  s => { s.play('.pick', [{ transform: 'scale(0)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], 250, 360); if (s.carried) s.play('.slip', [{ opacity: 0 }, { opacity: 0 }], 0, 1230); else s.play('.slip', [{ transform: `translate(18px,${s.below}px) rotate(10deg)` }, { offset: .62, transform: 'translate(-5px,-17px) rotate(-4deg)' }, { offset: .86, transform: 'translate(0,3px) rotate(.6deg)' }, { transform: 'none' }], 600, 1000); s.press(s.carried ? 2050 : 2250); },
  s => {
    s.press(1250); s.play('.knob', [{ transform: 'translateX(-28px)' }, { transform: 'none' }], 1380, 220); s.play('.way', [{ fill: '#5E78B8' }, { fill: '#DE5C8E' }], 1380, 220);
    s.play('.leaf-a', [{ transform: 'rotate(88deg)' }, { transform: 'rotate(-9deg)' }, { transform: 'none' }], 1650, 700); s.play('.leaf-b', [{ transform: 'rotate(-88deg)' }, { transform: 'rotate(9deg)' }, { transform: 'none' }], 1650, 700);
    s.play('.voice:not(.out)', [{ strokeDashoffset: 104 }, { strokeDashoffset: 0 }], 1500, 750, 'linear'); s.play('.voice.out', [{ strokeDashoffset: 104 }, { strokeDashoffset: 0 }], 2250, 380, 'linear');
  },
];
const stage = (() => {
  let running = [], timer = 0;
  const stop = () => { clearTimeout(timer); running.forEach(a => a.cancel()); running = []; };
  const start = (n, wait = 0, carried = null) => {
    stop(); const root = $('.scene', ACTS[n]); if (!root || still()) return; if (carried) running.push(carried);
    const below = ($('.sky', ACTS[n]).clientHeight - root.offsetParent.offsetTop - root.offsetTop) * 360 / root.offsetWidth - 166; // so far down the paper hides it
    const play = (sel, frames, delay, duration, easing = 'cubic-bezier(.4, 0, .2, 1)') => { for (const el of $$(sel, root)) running.push(el.animate(frames, { delay: wait + delay, duration, easing, fill: 'backwards' })); };
    const sway = (sel, delay) => play(sel, [0, 3.2, -2.2, 1.2, -.5, 0].map(a => ({ transform: `rotate(${a}deg)` })), delay, 1300, 'ease-in-out');
    // the petal sails over, presses once, and rests on the corner of what it pressed
    const press = down => {
      const p = $('.petal', root), c = getComputedStyle(p), X = parseFloat(c.getPropertyValue('--x')), Y = parseFloat(c.getPropertyValue('--y')), N = 26, fly = Math.min(1150, down), all = fly + 420, frames = [];
      for (let i = 0; i <= N; i++) { const t = i / N, e = inOut(t), a = (1 - t) ** 1.4; frames.push({ offset: t * fly / all, opacity: clamp(t * 9), transform: `translate(${mix(SHUT.x, X, e) + 16 * Math.sin(t * 7) * a}px,${mix(SHUT.y, Y, e) - 40 * Math.sin(Math.PI * t) * (1 - t * .4) + 12 * Math.sin(t * 9) * a}px) rotate(${-150 * a + 34 * Math.sin(t * 8) * a}deg) scale(${.62 + .38 * out(t)},${(.62 + .38 * out(t)) * (1 - .55 * Math.abs(Math.sin(t * 6.5)) * a)})` }); }
      const rest = `translate(${X}px,${Y}px)`; frames.push({ offset: (fly + 60) / all, opacity: 1, transform: `${rest} rotate(0deg) scale(1.08,1.08)` }, { offset: (fly + 150) / all, opacity: 1, transform: `translate(${X + 4}px,${Y + 5}px) rotate(-5deg) scale(.9,.9)` }, { offset: (fly + 240) / all, opacity: 1, transform: `translate(${X + 4}px,${Y + 5}px) rotate(-5deg) scale(.9,.9)` }, { offset: 1, opacity: 1, transform: `${rest} rotate(0deg) scale(1,1)` });
      running.push(p.animate(frames, { delay: wait + down - fly, duration: all, easing: 'linear', fill: 'backwards' }));
      play('.press .face', [{ transform: 'none' }, { offset: .3, transform: 'translate(4px,5px)' }, { offset: .55, transform: 'translate(4px,5px)' }, { transform: 'none' }], down + 70, 360);
    };
    tryTo(() => scenes[n]({ play, sway, press, carried, below }));
  };
  const busy = () => running.some(a => a.playState === 'running');
  return { start, stop, busy };
})();

// the edge between picture and paper glides to its new place
function level(n, was) {
  const act = ACTS[n], m = $('.margin', act), now = m.getBoundingClientRect().top, d = was - now; if (still() || Math.abs(d) < 2 || Math.abs(d) > 500) return;
  if (d > 0) act.style.background = `linear-gradient(var(--low) 0 0) 0 0 / 100% ${m.offsetTop + d}px no-repeat`;
  m.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.4, 0, .15, 1)' }).finished.catch(() => {}).then(() => { act.style.background = ''; });
}

// a sheet swings down from the shaft; the last one is torn off and falls behind the edge
function hang(n, old) {
  const scene = $('.scene', ACTS[n]);
  if (still()) return;
  if (old) {
    const sky = $('.sky', ACTS[n]), r = sky.getBoundingClientRect(), fall = old.el; fall.style.cssText = `left:${old.x - r.left}px;top:${old.y - r.top}px;width:${old.w}px`; fall.setAttribute('aria-hidden', 'true'); fall.className = 'scene falls'; sky.append(fall);
    fall.animate([{ transform: 'none', easing: 'cubic-bezier(.3, 0, .6, 1)' }, { offset: .26, transform: 'rotate(9deg)', easing: 'cubic-bezier(.5, 0, .9, .6)' }, { transform: `translate(4%,${r.bottom - old.y + 40}px) rotate(24deg)` }], { duration: 760, fill: 'forwards' }).finished.catch(() => {}).then(() => fall.remove());
  }
  scene?.animate([{ transform: 'rotateX(-90deg)', opacity: 0 }, { offset: .02, transform: 'rotateX(-86deg)', opacity: 1 }, { offset: .5, transform: 'rotateX(20deg)' }, { offset: .74, transform: 'rotateX(-9deg)' }, { offset: .9, transform: 'rotateX(3deg)' }, { transform: 'rotateX(0deg)' }], { delay: old ? 170 : 560, duration: 900, easing: 'ease-in-out', fill: 'backwards' });
}
const loose = n => { const s = $('.scene', ACTS[n]); if (!s) return null; const r = s.getBoundingClientRect(), el = s.cloneNode(true); $('.replay', el)?.remove(); el.innerHTML = el.innerHTML.replace(/(id="|url\(#)(slit|till)/g, '$1old-$2'); return { el, x: r.left, y: r.top, w: r.width }; };

// the key you have made stays in the air while its sheet falls, and then sails into the field of the app
const seen = (el, n) => { const r = el.getBoundingClientRect(), s = $('.sky', ACTS[n]).getBoundingClientRect(); return { x: r.left - s.left, y: r.top - s.top, w: r.width }; };
function carry(from) {
  const slip = $('.on-app .slip'), to = seen($('use', slip), 4), box = seen($('path', slip), 4), k = from.w / to.w, x = from.x - to.x, y = from.y - to.y, u = box.w / 197;
  $('.sky', ACTS[4]).insertAdjacentHTML('beforeend', `<svg class="strip" viewBox="43 213 197 33" aria-hidden="true" style="left:${box.x}px;top:${box.y}px;width:${box.w}px;transform-origin:${to.x - box.x}px ${to.y - box.y}px"><path fill="#0A2C6B" d="M47 219L243 218L244 250L48 251Z"/>${slip.innerHTML}</svg>`);
  const strip = $('.strip', ACTS[4]), put = (offset, a, b, turn, scale) => ({ offset, transform: `translate(${a}px,${b}px) rotate(${turn}deg) scale(${scale})`, easing: 'ease-in-out' });
  const a = strip.animate([put(0, x, y, 0, k), put(.12, x - 3 * u, y - 7 * u, 3, k * 1.03), put(.42, 58 * u, -112 * u, -9, 1.12), put(.62, 44 * u, -116 * u, -4, 1.1), put(.9, -4 * u, -7 * u, 3, 1.03), put(1, 0, 0, 0, 1)], { duration: 2150, fill: 'forwards' });
  a.finished.catch(() => {}).then(() => strip.remove()); return a;
}

/* ------------------------------------------------------------------ the end: the garden comes up to the key, the key turns, the gate opens */
let ending = [];
function finish() {
  ending.forEach(a => a.cancel()); ending = []; if (still()) return key.set(6);
  const root = ACTS[6], from = Math.max(300, (innerWidth - $('.slot', root).getBoundingClientRect().left) / $('.slot', root).clientWidth * 676 - 380);
  const play = (sel, frames, delay, duration, easing) => { for (const el of $$(sel, root)) ending.push(el.animate(frames, { delay, duration, easing, fill: 'backwards' })); };
  play('.land', [{ transform: `translateX(${from}px)` }, { transform: 'none' }], 450, 1500, 'cubic-bezier(.3, 0, .15, 1)');
  play('.door-a', [{ transform: 'rotate(0deg)' }, { offset: .62, transform: 'rotate(-103deg)' }, { transform: 'rotate(-97deg)' }], 3150, 900, 'cubic-bezier(.45, 0, .3, 1)');
  play('.door-b', [{ transform: 'rotate(0deg)' }, { offset: .62, transform: 'rotate(103deg)' }, { transform: 'rotate(97deg)' }], 3150, 900, 'cubic-bezier(.45, 0, .3, 1)');
  play('.yard .voice:not(.out)', [{ strokeDashoffset: 104 }, { strokeDashoffset: 0 }], 3300, 620, 'linear'); play('.yard .voice.out', [{ strokeDashoffset: 104 }, { strokeDashoffset: 0 }], 3920, 1100, 'linear');
  key.spin(1950, 1250);
}

/* ------------------------------------------------------------------ from step to step */
const title = n => $('h1, h2', ACTS[n]);
function go(n, to = title(n)) { // the words are there at once, only the drawings move
  if (n !== at) {
    const made = at === 3 && n === 4 && !still() && !stage.busy() && seen($('.slip use', ACTS[3]), 3), old = loose(at), edge = $('.margin', ACTS[at]).getBoundingClientRect().top; if (made) $('.slip use', old.el).remove(); stage.stop(); home(); tag.hidden = true; at = n; page.dataset.at = n; mark();
    key.move(); if (n === 6) finish(); else key.bloom(n);
    const strip = made ? tryTo(() => carry(made)) : null; level(n, edge); hang(n, old); if (n && n < 6) stage.start(n, old ? 900 : 1300, strip);
  }
  const h = title(n).getBoundingClientRect(), near = !lying.matches, y = near && n ? h.top + scrollY - 14 : setup.getBoundingClientRect().top + scrollY;
  if (to === title(n) && (near ? Math.abs(h.top - 14) > 60 || h.top < 0 || n : h.top < 0 || h.bottom > innerHeight)) scrollTo({ top: Math.max(0, y), behavior: calm.matches || Math.abs(y - scrollY) > 260 ? 'instant' : 'smooth' });
  to.focus({ preventScroll: true });
}
/* a petal names its step while it is pointed at or has the keyboard's focus */
const tag = document.createElement('p'); tag.className = 'tag'; tag.setAttribute('aria-hidden', 'true'); tag.hidden = true; setup.append(tag);
const unname = () => { if (tag.hidden) return; tag.hidden = true; key.peek(-1); };
$$('.key a').forEach((a, i) => {
  const name = () => { const r = $('.key ol').getBoundingClientRect(), s = setup.getBoundingClientRect(); tag.textContent = a.textContent; tag.hidden = false; const w = tag.offsetWidth; tag.style.transform = `translate(${clamp(r.left + r.width / 2 - s.left - w / 2, 10, s.width - w - 10)}px,${r.bottom - s.top}px)`; key.peek(i); };
  a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') name(); }); a.addEventListener('pointerleave', unname);
  a.addEventListener('focus', () => { if (a.matches(':focus-visible')) name(); }); a.addEventListener('blur', unname);
});
const mark = () => $$('.key a').forEach((a, i) => { if (i + 1 === at) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });

/* the address names the step, and each step somebody chooses is one page for the browser's Back; so is the way down to the cost section */
const turn = (hash, here, there) => tryTo(() => { history.scrollRestoration = 'manual'; history.replaceState(here, ''); history.pushState(there, '', hash || location.pathname + location.search); });
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
  const to = a.getAttribute('href'), n = act(to), place = $(to); if (!place) return; e.preventDefault();
  if (n >= 0) { if (n !== at) turn(n && to, null, null); go(n); }
  else if (place.id === 'main') go(at); // "Skip to the content"
  else { if (history.state !== to) turn(location.hash, scrollY, to); place.scrollIntoView({ behavior: calm.matches ? 'instant' : 'smooth' }); $('h2', place).focus({ preventScroll: true }); }
});
addEventListener('popstate', e => {
  const n = url(), was = e.state; if (n < 0) return;
  if (was === '#cost') { go(n, $('#cost h2')); $('#cost').scrollIntoView(); }
  else if (n === at && typeof was === 'number') { scrollTo(0, was); $('a[href="#cost"]', ACTS[n]).focus({ preventScroll: true }); } // up again to the link that led there
  else go(n);
});
addEventListener('hashchange', () => { if (url() >= 0 && document.activeElement === document.body) go(url()); }); // an address typed by hand

/* ------------------------------------------------------------------ coming back from OpenAI's page: the petal goes over to "Done, next step" */
let gone = 0, guest = null;
function home() { gone = 0; guest?.remove(); guest = null; $$('.petal').forEach(p => { p.style.visibility = ''; }); $$('.onward').forEach(b => b.classList.remove('called')); }
setup.addEventListener('click', e => { if (e.target.closest('.open')) gone = at; });
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !gone || gone !== at || guest) return;
  const act = ACTS[at], button = $('.onward', act), petal = $('.petal', act); if (!button) return;
  setTimeout(() => {
    if (gone !== at || guest) return;
    const a = petal.getBoundingClientRect(); button.insertAdjacentHTML('beforeend', '<svg class="guest" viewBox="-3 -2 40 44" aria-hidden="true"><use href="#petal" x="-3" y="-2" width="40" height="44"/></svg>'); guest = $('.guest', button); button.classList.add('called');
    if (calm.matches) return; stage.stop(); petal.style.visibility = 'hidden';
    const b = guest.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top, k = a.width / b.width, N = 24;
    guest.animate(Array.from({ length: N + 1 }, (_, i) => { const t = i / N, e = inOut(t), q = 1 - t; return { transform: `translate(${dx * (1 - e) + 26 * Math.sin(t * 7) * q}px,${dy * (1 - e) - 30 * Math.sin(Math.PI * t)}px) rotate(${-200 * e + 200 + 30 * Math.sin(t * 9) * q - 200}deg) scale(${mix(k, 1, e)})` }; }), { duration: 1500, easing: 'linear' });
  }, 350);
});

/* ------------------------------------------------------------------ iPhone or Mac */
for (const r of $$('input[name=on]')) { r.checked = r.value === page.dataset.on; r.addEventListener('change', () => { $('.which').classList.add('live'); page.dataset.on = r.value; stage.start(4, 200); }); }

/* ------------------------------------------------------------------ a drawing can be played again */
for (let n = 1; n < 6; n++) {
  const scene = $('.scene', ACTS[n]), b = document.createElement('button'); b.type = 'button'; b.className = 'replay'; b.innerHTML = '<span class="sr">Play the drawing again</span>'; scene.append(b);
  b.addEventListener('click', () => { if (!stage.busy()) stage.start(n); }); b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !stage.busy()) stage.start(n); });
}

/* ------------------------------------------------------------------ what an hour costs: OpenAI's list price for gpt-transcribe, in cents a minute */
const CENTS = .45;
(() => {
  const box = $('.ruler'), input = $('.minutes'), canvas = $('.limb canvas'), mark = $('.tip-mark'), ticket = $('.ticket'), time = $('.time b', ticket), money = $('.money b', ticket);
  let branch = null, ways = [], now = +input.value, shown = now, lean = 0, speed = 0, raf = 0, before = 0, grown = calm.matches;
  const words = m => { const h = m / 60 | 0, r = m % 60; return [h && `${h}\u00a0hour${h > 1 ? 's' : ''}`, r && `${r}\u00a0minutes`].filter(Boolean).join(' '); };
  const price = m => '$' + (Math.round(m * CENTS * 10) / 10 + 1e-9).toFixed(3).replace(/(\d+)\.(\d+)/, (_, a, b) => (Math.round(+`${a}.${b}`) / 100).toFixed(2));
  const point = f => { // true to scale: the tip is where the hour is, whatever turns the wood takes on the way
    if (!branch) return { x: f * box.clientWidth, y: canvas.clientHeight * .6 + 5.5, p: f };
    let k = 0; while (k < 63 && ways[k + 1] < f) k++; const p = f >= 1 ? 1 : (k + clamp((f - ways[k]) / (ways[k + 1] - ways[k] || 1))) / 64; return { ...branch.pointAt(p), p, x: f * box.clientWidth };
  };
  const show = m => {
    shown = m; const f = m / 480, q = point(f), W = box.clientWidth, w = ticket.offsetWidth, x = clamp(q.x - w / 2, 0, W - w), hole = clamp(q.x - x, 26, w - 26), at = x + hole;
    if (branch) tryTo(() => branch.setProgress(q.p)); box.style.setProperty('--at', f * 100 + '%');
    mark.style.transform = `translate(${q.x}px,${q.y}px)`; ticket.style.setProperty('--hole', hole + 'px'); const dx = q.x - at, dy = Math.max(1, ticket.offsetTop - q.y + 21); ticket.style.setProperty('--string', Math.hypot(dx, dy) + 'px'); ticket.style.setProperty('--slant', Math.atan2(dx, dy) + 'rad');
    ticket.style.transformOrigin = `${hole}px ${q.y - ticket.offsetTop}px`; ticket.style.transform = `translateX(${x}px) rotate(${lean}deg)`; return at;
  };
  const say = () => { time.textContent = words(now); money.textContent = price(now); input.setAttribute('aria-valuetext', `${words(now)} of audio: about ${price(now)} to transcribe`); };
  const frame = n => { // the branch follows the hand, the ticket swings after it
    const d = Math.min(.034, (n - before) / 1000); before = n; const last = shown; shown += (now - shown) * (1 - Math.exp(-d * (grown ? 26 : 4.2))); if (Math.abs(now - shown) < .4) shown = now;
    speed += (-lean * 120 - speed * 7.5 - (shown - last) / d * .9) * d; lean = clamp(lean + speed * d, -9, 9); show(shown);
    if (shown !== now || Math.abs(lean) > .05 || Math.abs(speed) > .4) raf = requestAnimationFrame(frame); else { raf = 0; lean = speed = 0; grown = true; show(now); }
  };
  const wake = () => { if (still()) { shown = now; return show(now); } if (!raf) { before = performance.now(); raf = requestAnimationFrame(frame); } };
  input.addEventListener('input', () => { grown = true; now = +input.value; say(); wake(); });
  const fit = () => { if (branch) { tryTo(() => branch.resize()); const x = Array.from({ length: 65 }, (_, i) => branch.pointAt(i / 64).x), a = x[0], z = x[64] - a; ways = x.map(v => (v - a) / z); } show(shown); };
  $('.an-hour').textContent = price(60); say(); fit(); addEventListener('resize', fit); document.fonts.ready.then(fit);
  // the branch is fetched when it is nearly in view
  const near = new IntersectionObserver(all => { if (!all.some(e => e.isIntersecting)) return; near.disconnect();
    Promise.all([import('./branch.js'), fetch('data/envelope.json').then(r => r.json())]).then(([art, envelope]) => { branch = art.createBranch(canvas, { envelope, hz: 40, from: 0, to: 31, variant: 'scale', seed: 2, blooms: 8 }); box.classList.add('drawn'); if (!grown) shown = 0; fit(); }).catch(() => { branch = null; box.classList.remove('drawn'); }).then(() => seen());
  }, { rootMargin: '700px 0px' }); near.observe(box);
  const seen = () => { const o = new IntersectionObserver(all => { if (!all.some(e => e.isIntersecting)) return; o.disconnect(); wake(); }, { threshold: .4 }); o.observe(box); };
})();

mark(); key.lay(); key.set(at);
addEventListener('resize', () => key.lay()); document.fonts.ready.then(() => key.lay());
if (at === 0) key.promise(); else if (at < 6) stage.start(at, 500);
