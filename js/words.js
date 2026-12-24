// One sheet, three texts. Words that mean the same thing travel to each other's place; the same word simply moves,
// a different one is turned over on the way, like a piece of type. All three texts are laid out all the time in the
// same spot, so every flight ends exactly where the browser sets the word, also when the window changes in between.

// What each word stands for, in reading order. "_" has no partner.
const SENSE = {
  original: 'noone _ it care for 15 years one morning _ feb a neighbor stops front the gate and notices a2 cherry bloom bloom mid mid of trash she about talks at at bakery and2 three people her tell they about2 think too',
  translation: 'noone noone care care care care it for 15 years one feb morning a neighbor stops front front front the gate and notices a2 bloom cherry cherry mid mid mid of of trash she talks about about at at bakery and2 three people tell her they they think think about2 about2 too',
  refined: 'noone noone care care care it for 15 years one feb morning a neighbor stops front front front the gate and notices a2 cherry cherry bloom bloom mid mid mid mid of of trash she talks at at bakery and2 three people tell her they think about2 about2 too',
};
// where the sentences begin in the recording
const TIMES = { original: ['00:20', '00:22', '00:28'], translation: ['00:20', '00:22', '00:28'], refined: null };

const plain = w => w.toLowerCase().replace(/[.,]/g, '');
const mid = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

export function threeTexts(root, calm) {
  const names = ['original', 'translation', 'refined'];
  const tabs = names.map(n => root.querySelector('#tab-' + n)), mark = root.querySelector('.mark'), strip = root.querySelector('.tabs');
  const leaves = names.map((n, i) => {
    const el = root.querySelector('#text-' + n), body = el.querySelector('.body'), sense = SENSE[n].split(' ');
    const copy = document.createElement('p'); copy.className = 'body words'; copy.setAttribute('aria-hidden', 'true'); copy.lang = body.lang || 'en';
    const words = []; let sentence = 0, first = true;
    for (const group of body.textContent.split(' ')) {
      if (words.length) copy.append(' ');
      const bits = group.split('\u00a0'), tie = bits.length > 1 && document.createElement('span'); // tied words never part at the end of a line
      if (tie) tie.className = 'tie';
      bits.forEach((bit, i) => {
        if (first && TIMES[n]) { const m = document.createElement('i'); m.className = 'when'; m.dataset.t = TIMES[n][sentence]; copy.append(m); }
        first = /\.$/.test(bit); if (first) sentence++;
        const s = document.createElement('span'); s.textContent = bit; if (i) tie.append('\u00a0'); (tie || copy).append(s);
        words.push({ el: s, text: plain(bit), sense: sense[words.length] || '_' });
      });
      if (tie) copy.append(tie);
    }
    body.after(copy); body.classList.add('sr'); body.classList.remove('body');
    el.setAttribute('role', 'tabpanel'); el.setAttribute('aria-labelledby', 'tab-' + n); el.tabIndex = 0;
    return { el, words, copy, marks: [...copy.querySelectorAll('.when')], extra: [el.querySelector('.about'), ...copy.querySelectorAll('.when')] };
  });
  let now = 0, running = [];

  const setMark = instant => {
    const a = tabs[now]; mark.style.transition = instant ? 'none' : '';
    mark.style.transform = `translateX(${a.offsetLeft}px) scaleX(${a.offsetWidth})`;
    if (instant) { mark.getBoundingClientRect(); mark.style.transition = ''; }
  };
  // a time mark stands in the margin beside the line where its sentence begins; two on one line would collide, so the later one steps down
  const marks = () => { for (const l of leaves) { const lh = parseFloat(getComputedStyle(l.copy).lineHeight); let last = -1e9; for (const m of l.marks) { m.style.marginTop = ''; const y = m.offsetTop, to = Math.max(y, last + lh); if (to - y > 1) m.style.marginTop = to - y + 'px'; last = to; } } };
  const settle = () => { for (const a of running) a.cancel(); running = []; leaves.forEach((l, i) => { l.el.classList.toggle('on', i === now); l.el.classList.remove('off'); l.el.inert = i !== now; }); };

  // pairs: [from word or null, to word or null, same text]
  const match = (A, B) => {
    const by = L => L.reduce((m, w) => ((m[w.sense] ||= []).push(w), m), {}), a = by(A), b = by(B), out = [];
    for (const k in b) {
      const from = k === '_' ? [] : a[k] || [], used = new Set(), left = [];
      for (const w of b[k]) { const s = from.find(f => !used.has(f) && f.text === w.text); if (s) { used.add(s); out.push([s, w, true]); } else left.push(w); }
      const free = from.filter(f => !used.has(f));
      left.forEach((w, i) => out.push([free.length ? free[Math.min(free.length - 1, Math.floor(i * free.length / left.length))] : null, w, false]));
      const taken = new Set(out.map(p => p[0]));
      for (const f of free) if (!taken.has(f)) out.push([f, null, false, b[k][b[k].length - 1]]);
    }
    for (const k in a) if (k === '_' || !b[k]) for (const f of a[k]) out.push([f, null, false]);
    return out;
  };

  const go = (next, { focus = false, quiet = false } = {}) => {
    if (next === now) return;
    const from = leaves[now], to = leaves[next], start = new Map(from.words.map(w => [w, mid(w.el)]));
    settle(); now = next;
    tabs.forEach((t, i) => { t.setAttribute('aria-selected', i === now); t.tabIndex = i === now ? 0 : -1; });
    if (focus) tabs[now].focus({ preventScroll: true });
    settle(); setMark(quiet);
    if (calm.matches || quiet) return;
    from.el.classList.add('off');
    const end = new Map(to.words.map(w => [w, mid(w.el)])), order = new Map(to.words.map((w, i) => [w, i / to.words.length])), rank = new Map(from.words.map((w, i) => [w, i / from.words.length]));
    const T = 760, LAG = 420, play = (el, frames, o) => running.push(el.animate(frames, { fill: 'both', ...o }));
    const leaving = new Map();
    for (const [a, b, same, near] of match(from.words, to.words)) {
      const lag = LAG * (b ? order.get(b) : near ? order.get(near) : rank.get(a));
      if (a && b) {
        const s = start.get(a), e = end.get(b), dx = s.x - e.x, dy = s.y - e.y;
        if (same) { play(b.el, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: T, delay: lag, easing: 'cubic-bezier(.6,0,.25,1)' }); play(a.el, [{ opacity: 0 }, { opacity: 0 }], { duration: 1 }); continue; }
        play(b.el, [{ transform: `translate(${dx / 2}px,${dy / 2}px) scaleY(0)` }, { transform: 'none' }], { duration: T / 2, delay: lag + T / 2, easing: 'cubic-bezier(0,0,.4,1)' });
        const g = leaving.get(a) || { n: 0, x: 0, y: 0, lag }; g.n++; g.x += e.x; g.y += e.y; g.lag = Math.min(g.lag, lag); leaving.set(a, g);
      } else if (b) play(b.el, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 260, delay: lag + T / 2, easing: 'ease-out' });
      else { const e = near && end.get(near); leaving.set(a, { n: 1, x: e ? e.x : start.get(a).x, y: e ? e.y : start.get(a).y, lag }); }
    }
    const here = new Map(from.words.map(w => [w, mid(w.el)]));
    for (const [a, g] of leaving) {
      const s = start.get(a), h = here.get(a), x0 = s.x - h.x, y0 = s.y - h.y, x1 = (g.x / g.n - h.x + x0) / 2, y1 = (g.y / g.n - h.y + y0) / 2;
      play(a.el, [{ transform: `translate(${x0}px,${y0}px)` }, { transform: `translate(${x1}px,${y1}px) scaleY(0)` }], { duration: T / 2, delay: g.lag, easing: 'cubic-bezier(.6,0,1,1)' });
    }
    for (const x of from.extra) play(x, [{ opacity: 1 }, { opacity: 0 }], { duration: 160 });
    for (const x of to.extra) play(x, [{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: LAG + T - 420 });
    const mine = running; Promise.all(mine.map(a => a.finished)).then(() => { if (running === mine) settle(); }, () => {});
  };

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => root.dispatchEvent(new CustomEvent('choose', { detail: i })));
    t.addEventListener('keydown', e => {
      const j = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: 2 }[e.key];
      if (j === undefined) return; e.preventDefault(); root.dispatchEvent(new CustomEvent('choose', { detail: (j + 3) % 3, bubbles: false })); tabs[(j + 3) % 3].focus({ preventScroll: true });
    });
  });
  addEventListener('resize', () => { settle(); setMark(true); marks(); });
  document.fonts?.ready.then(() => { setMark(true); marks(); });
  settle(); setMark(true); marks();
  return { go, get now() { return now; } };
}
