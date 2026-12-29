/*
 * marble3-build.js — build a machine of one's own in the Marble Run, and make puzzles out of it for the others.
 *
 * All the pieces are on the shelf, in five groups, and there is no end of them. A tap turns a piece; a tap on the start says
 * which marbles come out, a tap on a bucket gives it another colour. The dots show where the marbles will go while building.
 * The friend puts in a piece when asked. Every change is saved by itself.
 *
 * "Make a puzzle": tap the pieces that the others have to find; then solve it, and it goes onto the family's shelf
 * (marble3-shelf.js). A machine can go there as it is, too: the others play with a copy.
 */
import { KINDS, W, H, fits, run, sizeOf } from './marble3-sim.js';
import { parse, write } from './marble3-text.js';
import { PLACES3 } from './marble3-land.js';
import { HUE } from './marble3-looks.js';
import { familyShelf, starText } from './marble3-shelf.js';

const pick = (l) => l[Math.floor(Math.random() * l.length)], between = (v, a, b) => Math.max(a, Math.min(b, v));
/** The pieces, in groups. hue: they come in colours. */
export const GROUPS = [
  { id: 'roll', em: '🎢', name: 'Roll', list: ['ramp', 'long', 'slide', 'curve', 'belt', 'loop'] },
  { id: 'jump', em: '🦘', name: 'Jump', list: ['tramp', 'bell', 'rocket', 'seesaw', 'fan', 'lift'] },
  { id: 'magic', em: '✨', name: 'Magic', list: ['door', 'exit', 'magnet', 'funnel', 'flip', 'twin'] },
  { id: 'hue', em: '🎨', name: 'Colours', list: ['pot', 'jelly', 'button', 'trap', 'domino'], hue: true },
  { id: 'ends', em: '🏁', name: 'Start and bucket', list: ['start', 'cup', 'wall'], hue: true },
];
const TINTS = ['r', 'b', 'g', 'y'], ANY = ['p', ...TINTS], HUES = { p: 'plain', r: 'red', b: 'blue', g: 'green', y: 'yellow' }, MOST = 10;
const FIRST = ['Bouncy', 'Rainbow', 'Super', 'Twisty', 'Lucky', 'Speedy', 'Giggly', 'Sparkly', 'Wobbly', 'Mighty', 'Dizzy', 'Sunny'], LAST = ['Rocket', 'Dragon', 'Waterfall', 'Tower', 'Zigzag', 'Comet', 'Castle', 'Tornado', 'Jungle', 'Galaxy', 'Banana', 'River'];
export const newName = (not = []) => { for (let i = 0; i < 30; i++) { const n = `${pick(FIRST)} ${pick(LAST)}`; if (!not.includes(n)) return n; } return 'My machine'; };
const EMPTY = 'start=ppp@3,0 cup#0@8,7';

/* ---------- the friend has an idea ---------- */
const LIKES = [['ramp', 3], ['long', 3], ['slide', 3], ['curve', 5], ['tramp', 4], ['bell', 2], ['belt', 2], ['funnel', 2], ['magnet', 2], ['fan', 1], ['lift', 1], ['rocket', 1]], BAG = LIKES.flatMap(([k, n]) => Array(n).fill(k));
/**
 * One more piece for this machine, somewhere where a marble comes along that would get lost, so that it gets further, and to
 * a bucket if it can be. Works a bit at a time: yields until it returns { p }, or { done: true } when none gets lost.
 */
export function* idea(def, { rnd = Math.random, tries = 190 } = {}) {
  const items = def.items.map((p) => (p.k === 'start' && (p.send || 'p').length > 3 ? { ...p, send: p.send.slice(0, 3) } : p)), look = { ...def, items };
  const now = run(look, { path: true, maxT: 40 }), lost = now.m.marbles.filter((m) => m.state !== 'cup');
  if (!lost.length) return { done: true };
  const cups = items.filter((p) => p.k === 'cup');
  const worth = (r) => r.m.marbles.reduce((n, q) => n + (q.state === 'cup' ? 16 : Math.min(9, Math.max(0, (q.end || r.t) - q.at)) * 0.8 - Math.min(9, ...cups.filter((c) => !c.c || c.c === q.c).map((c) => Math.hypot(q.x - c.x - 1, q.y - c.y))) * 0.9), 0);
  const was = worth(now);
  let best = null, top = was + 0.7;
  for (let i = 0; i < tries; i++) {
    const m = lost[Math.floor(rnd() * lost.length)], way = now.paths[m.i] || [], at = way[Math.floor(way.length * (0.25 + 0.75 * rnd()))];
    if (!at) continue;
    const k = BAG[Math.floor(rnd() * BAG.length)], K = KINDS[k], p = { k, x: Math.round(at[0] - K.w * (0.1 + 0.8 * rnd())), y: Math.round(at[1] + 0.1 + rnd() * 1.6) };
    if (K.turns > 1) p.r = Math.floor(rnd() * K.turns);
    if (!fits(items, p, null, def.w || W, def.h || H)) continue;
    const v = worth(run({ ...look, items: [...items, p] }, { maxT: 40 }));
    if (v > top) { top = v; best = p; }
    yield i;
  }
  return best ? { p: best } : null;
}

/* ---------- a puzzle out of a machine ---------- */
/** Three stars along the way the marbles take, well apart, not on a piece and not right at the start. */
export function starsOn(items, paths, n = 3) {
  const free = ([x, y]) => x > 0.5 && y > 1.1 && x < W - 0.5 && y < H - 0.5 && !items.some((p) => { const s = sizeOf(p); return x > p.x - 0.3 && x < p.x + s.w + 0.3 && y > p.y - 0.3 && y < p.y + s.h + 0.3; });
  const all = paths.flatMap((l) => l || []).filter(free), out = [];
  if (!all.length) return [];
  const T = Math.max(...all.map((p) => p[2]));
  for (let i = 0; i < n; i++) {
    let best = null, low = Infinity;
    for (const p of all) { const near = Math.min(9, ...out.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))), v = Math.abs(p[2] - (T * (i + 0.6)) / n) + (near < 1.5 ? 50 : 0); if (v < low) { low = v; best = p; } }
    if (!best || low >= 50) break;
    out.push([best[0], best[1]]);
  }
  return out;
}
/** The machine with some pieces taken out for the others to find: { fixed, give, best, stars } or { why }. */
export function puzzleOf(items, out) {
  const all = run({ items }, { path: true }), cups = all.m.parts.filter((p) => p.k === 'cup');
  if (!cups.length || cups.some((c) => !c.n)) return { why: 'empty' };
  const set = (p) => { const c = cups.find((q) => q.it === p); return c ? { ...p, n: c.n } : p; }, best = items.filter((p) => out.includes(p)), fixed = items.filter((p) => !out.includes(p)).map(set);
  if (!best.length) return { why: 'none' };
  if (run({ items: fixed }).won) return { why: 'easy' };
  if (!run({ items: [...fixed, ...best] }).won) return { why: 'odd' };
  return { fixed, best, give: best.map((p) => ({ k: p.k, ...(p.c ? { c: p.c } : {}), ...(p.d ? { d: p.d } : {}) })), stars: starsOn(items, all.paths) };
}

export function buildMode(G) {
  const { $, book, saved, esc, kid } = G;
  const people = () => [G.kid, ...G.family()], who = (id) => people().find((p) => p.id === id);
  const shelf = familyShelf({ live: G.live, kid, onCleanup: (f) => leave.push(f), changed: () => { if (listing) list(); } }), leave = [];
  let st = null, b = null, M = null, state = 'off', group = 'roll', hue = 'r', old = [], text = '', think = null, spent = 0, asked = 0, out = [], start0 = null, listing = false, sure = '', puzzle = null, shown = new Map();

  /* ---------- the list: my machines, and the family's shelf ---------- */
  function open() { listing = true; state = 'off'; shelf.look(); sure = ''; list(); G.open('listScreen'); }
  const shot = (key, def) => { waiting.push({ key, def }); return `<span class="r3-pic mb3-pic mb3-shot" data-shot="${esc(key)}"></span>`; };
  let waiting = [];
  function list() {
    if (!$('list').isConnected) return;
    waiting = [];
    const y = $('list').scrollTop, mine = book.builds.filter((m) => { try { return parse(m.on).length > 0; } catch { return false; } }), theirs = shelf.theirs.filter((t) => who(t.by)), quiz = theirs.filter((t) => t.kind === 'puzzle').sort((a, c) => !!a.got[kid.id] - !!c.got[kid.id] || c.at - a.at), more = theirs.filter((t) => t.kind === 'machine'), made = shelf.mine.filter((t) => t.kind === 'puzzle');
    const face = (id) => (who(id) ? G.me(who(id)) : ''), by = (t) => esc(who(t.by)?.name || 'a friend');
    $('list').innerHTML = `<button class="roll-round roll-back" data-do="menu" aria-label="Back">‹</button><h2>Build</h2>
      <div class="r3-cards mb3-cards mb3-made"><button class="r3-card mb3-card mb3-new" data-b="new"><span>＋</span><b>New machine</b></button>${mine.map((m) => `<button class="r3-card mb3-card" data-b="mine:${esc(m.id)}">${shot(`m${m.id}${m.at}`, { place: m.place, items: parse(m.on) })}<span class="r3-name">${esc(m.name)}</span>${shelf.find(m.id) ? '<u>🎁</u>' : ''}</button>`).join('')}</div>
      ${quiz.length ? `<h3>Puzzles for me</h3><div class="r3-cards mb3-cards mb3-made">${quiz.map((t) => `<button class="r3-card mb3-card${t.got[kid.id] ? ' done' : ''}" data-b="solve:${esc(t.id)}">${shot(`p${t.id}${t.at}`, { place: t.place, items: t.items, stars: t.stars })}<span class="r3-name">${esc(t.name)}</span>${t.got[kid.id] ? G.starRow(t.got[kid.id] - 1, false) : `<small>by ${by(t)}</small>`}<u>${face(t.by)}</u>${t.got[kid.id] ? '' : '<em>NEW</em>'}</button>`).join('')}</div>` : ''}
      ${more.length ? `<h3>From the family</h3><div class="r3-cards mb3-cards mb3-made">${more.map((t) => `<button class="r3-card mb3-card" data-b="copy:${esc(t.id)}">${shot(`c${t.id}${t.at}`, { place: t.place, items: t.items })}<span class="r3-name">${esc(t.name)}</span><small>by ${by(t)}</small><u>${face(t.by)}</u></button>`).join('')}</div>` : ''}
      ${made.length ? `<h3>Puzzles I made</h3><div class="r3-cards mb3-cards mb3-made">${made.map((t) => { const got = Object.keys(t.got).filter((id) => who(id)); return `<div class="r3-card mb3-card">${shot(`p${t.id}${t.at}`, { place: t.place, items: t.items, stars: t.stars })}<span class="r3-name">${esc(t.name)}</span><span class="mb3-got">${got.length ? `${got.map(face).join('')} ✅` : '<small>Nobody has solved it yet</small>'}</span><button class="mb3-bin" data-b="bin:${esc(t.id)}" aria-label="Throw it away">${sure === t.id ? 'Sure?' : '🗑️'}</button></div>`; }).join('')}</div>` : ''}`;
    $('list').scrollTop = y;
    pictures($('list'));
  }
  /** The pictures of machines are taken one after the other, the same places together. */
  function pictures(box) {
    const s = G.stage(), todo = waiting.splice(0).sort((a, c) => (a.def.place < c.def.place ? -1 : 1));
    for (const { key, def } of todo) {
      const put = (cv) => { const el = box.querySelector(`[data-shot="${CSS.escape(key)}"]`); if (el) el.replaceChildren(cv); };
      if (shown.has(key)) put(shown.get(key));
      else s.card({ ...def, near: [-0.3, -0.3, 12.6, 8.6] }, 320, 200, (cv) => { shown.set(key, cv); if (shown.size > 60) shown.delete(shown.keys().next().value); put(cv); });
    }
  }

  /* ---------- building ---------- */
  function start(m = null, o = {}) {
    listing = false; shelf.look();
    M = m || { id: `m${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, name: newName(book.builds.map((q) => q.name)), place: o.place || saved.tab || 'toy', on: EMPTY };
    st = G.stage(); b = G.bench(); state = 'edit'; old = []; think = null; out = []; start0 = null; puzzle = null; asked = G.T;
    st.marble(G.marbleOf(kid)); st.pics(['n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9', '×2', { name: 'gap', size: 128, draw: (g, z) => { g.fillStyle = '#ffb31f'; g.beginPath(); g.arc(z / 2, z / 2, z * 0.48, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `900 ${z * 0.74}px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`; g.fillText('?', z / 2, z * 0.54); } }]);
    b.live = saved.dots !== 0;
    scene(parse(M.on));
    text = write(b.mine);
    if (!m) G.tells('Build your own! Drag the pieces onto the board.', 5);
  }
  function scene(items) {
    const up = innerWidth < innerHeight * 1.08;
    st.scene({ place: M.place, items: [], send: 'p', room: up ? { head: 82, x0: 28, x1: 28 } : { side: Math.max(76, Math.min(96, innerWidth * 0.08)) } });
    st.more = draw; b.set({ mine: items, many: true }); give(); paint();
  }
  /** What is on the shelf now. Doors come in pairs: 1 and 1, 2 and 2, … */
  function give() {
    if (state === 'pick' || start0) { b.shelf([]); return; }
    const g = GROUPS.find((q) => q.id === group), n = [1, 2, 3, 4].find((d) => !b.mine.some((p) => p.k === 'door' && p.d === d) || !b.mine.some((p) => p.k === 'exit' && p.d === d)) || 4;
    const piece = (k) => ({ k, ...(k === 'door' || k === 'exit' ? { d: n } : {}), ...(k === 'start' ? { send: hue === 'p' ? 'ppp' : hue.repeat(3) } : k === 'cup' ? { n: 0, ...(hue === 'p' ? {} : { c: hue }) } : KINDS[k].tint ? { c: hue === 'p' ? 'r' : hue } : {}) });
    b.shelf(g.list.map(piece));
  }
  function paint() {
    const run = state === 'run', at = GROUPS.find((q) => q.id === group);
    if (state === 'pick') {
      G.hud({ go: '<span>▶</span> Next', goClass: out.length ? 'ready' : 'off', help: true, undo: false, quick: false, plate: `<b>${out.length || '?'}</b>${out.length === 1 ? 'piece' : 'pieces'} to find` });
      $('over').innerHTML = ''; return;
    }
    G.hud({ go: run ? '<span>■</span> Stop' : '<span>▶</span> Go!', goClass: run ? 'stop' : '', help: !run, undo: !run && old.length > 0, quick: run && (st.m?.marbles.length || 0) > 0, side: false, plate: esc(M.name) });
    $('undo').textContent = '↩'; $('quick').classList.toggle('on', st.speed > 1);
    const hues = (list, act, now) => list.map((c) => `<button data-b="${act}:${c}" style="--c:${HUE[c]}" aria-label="${HUES[c]}" aria-pressed="${c === now}"></button>`).join('');
    $('over').innerHTML = `<div class="mb3-kit"><button class="mb3-dots" data-b="more" aria-label="Name, place and more">⋯</button>${GROUPS.map((q) => `<button data-b="group:${q.id}" aria-pressed="${q.id === group}" aria-label="${q.name}">${q.em}</button>`).join('')}</div>
      ${at.hue && !start0 ? `<div class="mb3-hues">${hues(group === 'ends' ? ANY : TINTS, 'hue', group === 'ends' ? hue : hue === 'p' ? 'r' : hue)}</div>` : ''}
      ${start0 ? `<div class="mb3-queue"><div class="mb3-line3">${[...start0.send].map((c, i) => `<button data-b="cut:${i}" style="--c:${HUE[c]}" aria-label="Take the ${HUES[c]} marble out"></button>`).join('')}</div><div class="mb3-line4">${hues(ANY, 'add', null)}<button class="mb3-ok" data-b="ok" aria-label="Done">✓</button></div></div>` : ''}`;
  }
  /** Something has changed: saved at once, and it can be undone. */
  function changed() {
    const now = write(b.mine);
    if (now === text) return;
    old.push(text); if (old.length > 40) old.shift();
    text = now; think = null; st.ghosts = [];
    keep(); give(); paint();
  }
  function keep() {
    const on = write(b.mine), was = saved.builds[M.id];
    M.on = on;
    if (was ? was.gone || was.on !== on || was.name !== M.name || was.place !== M.place : on !== EMPTY) book.build(M.id, { name: M.name, place: M.place, on }); // (looking at one changes nothing)
  }
  function undo() { if (!old.length) return; text = old.pop(); start0 = null; b.set({ mine: parse(text), many: true }); keep(); give(); paint(); G.play('back'); }

  /* ---------- the marbles go ---------- */
  function go() {
    if (state === 'run') return stop();
    if (state !== 'edit') return undefined;
    b.letGo();
    if (!b.mine.some((p) => p.k === 'start')) { group = 'ends'; give(); paint(); G.tells('It needs a start! Where do the marbles come from?'); return undefined; }
    start0 = null; think = null; st.ghosts = []; state = 'run'; G.bubble(''); give(); st.speed = 1; roll(); paint();
    return undefined;
  }
  function roll() { st.go(ev); st.plan.won = false; } // (no closer look at the last bucket: there may be more marbles on their way)
  function stop() { if (state !== 'run') return; state = 'edit'; st.halt(); asked = G.T; paint(); }
  function ev(name) {
    if (name !== 'over' || state !== 'run') return;
    const all = st.m.marbles, home = all.filter((m) => m.state === 'cup').length;
    if (saved.loop) { st.after(0.5, () => { if (state === 'run' && saved.loop) roll(); }); return; }
    const good = home === all.length && home > 0;
    if (good) { st.mood('dance'); G.tells(all.length > 1 ? pick(['Every marble is home!', 'All of them got there!', 'It works! Super machine!']) : 'It works!', 3); G.play('cheer'); } else if (home) G.tells(`${home} of ${all.length} marbles got home!`, 3);
    st.after(good ? 2.2 : 1.1, () => { if (state === 'run' && st.m.over) stop(); });
  }
  /** The friend puts one in. */
  function ask() {
    if (state === 'pick') return G.tells('Tap the pieces that the others have to find!');
    if (state !== 'edit' || think) return undefined;
    asked = G.T;
    if (!b.mine.some((p) => p.k === 'start')) { group = 'ends'; give(); paint(); return G.tells('It needs a start first!'); }
    think = idea({ items: b.mine.map((p) => ({ ...p })) }); spent = 0; G.tells('Let me think…', 6); st.mood('watch');
    return undefined;
  }
  function thinks() {
    const t = performance.now();
    let r = null;
    while (performance.now() - t < 9) { r = think.next(); if (r.done) break; }
    spent += performance.now() - t;
    if (!r?.done && spent < 1600) return;
    const v = r?.done ? r.value : null; think = null; st.mood('hello');
    if (v?.done) G.tells(b.mine.length > 6 ? 'It works! Make a puzzle out of it: tap ⋯' : 'It works! Put in some more pieces.', 4);
    else if (v?.p) { b.take(v.p); b.changed(v.p); G.play('snap'); G.tells(pick(['How about this?', 'I put this one in!', 'Let’s try this!']), 2.5); changed(); }
    else G.tells(pick(['Hmm, what if you move something?', 'Your turn! Put a piece where the marble falls.']), 3);
  }

  /* ---------- name, place, and what else can be done with it ---------- */
  function more() {
    if (state === 'run') stop();
    start0 = null; sure = ''; keep(); state = 'more'; sheet(); G.open('listScreen'); G.show('hud', false); $('over').innerHTML = '';
  }
  function sheet() {
    const shared = !!shelf.find(M.id);
    $('list').innerHTML = `<button class="roll-round roll-back" data-b="edit" aria-label="Back">‹</button><h2>My machine</h2>
      <div class="mb3-name"><input data-r="name" value="${esc(M.name)}" maxlength="24" aria-label="Name" autocomplete="off" spellcheck="false"><button class="roll-round" data-b="dice" aria-label="Another name">🎲</button></div>
      <div class="mb3-tabs mb3-where">${PLACES3.map((q) => `<button data-b="place:${q.id}" aria-pressed="${q.id === M.place}"><span>${q.em}</span><b>${esc(q.name)}</b></button>`).join('')}</div>
      <div class="mb3-acts"><button class="roll-big" data-b="puzzle">🧩 Make a puzzle</button>${G.live ? `<button class="roll-big ghost" data-b="share">${shared ? '✅ On the shelf' : '🎁 Share it'}</button>` : ''}<button class="roll-big ghost" data-b="loop" aria-pressed="${!!saved.loop}">🔁 Again and again${saved.loop ? ' ✓' : ''}</button><button class="roll-big ghost" data-b="dots" aria-pressed="${saved.dots !== 0}">👀 Show the way${saved.dots !== 0 ? ' ✓' : ''}</button><button class="roll-big ghost mb3-away" data-b="away">${sure === 'm' ? '🗑️ Sure?' : '🗑️ Throw it away'}</button></div>`;
    $('name').addEventListener('change', () => { M.name = $('name').value.trim().slice(0, 24) || M.name; $('name').value = M.name; keep(); if (shelf.find(M.id)) share(true); });
  }
  function edit() { state = 'edit'; G.open(null); G.show('hud', true); asked = G.T; b.open = true; give(); paint(); G.place(); }
  function share(on) {
    if (on) { shelf.put(M.id, { kind: 'machine', name: M.name, place: M.place, on: write(b.mine) }); } else shelf.take(M.id);
  }

  /* ---------- a puzzle for the others ---------- */
  function choose() {
    const r = run({ items: b.mine }), cups = r.m.parts.filter((p) => p.k === 'cup');
    if (!cups.length || cups.some((c) => !c.n)) { edit(); G.tells(cups.length ? 'First every bucket needs a marble!' : 'First it needs a bucket!', 4); return; }
    state = 'pick'; out = []; puzzle = null; start0 = null; G.open(null); G.show('hud', true); b.live = false; st.dots = []; give(); paint(); G.place();
    G.tells('Tap the pieces that the others have to find!', 5);
  }
  const HIDE = (p) => !['start', 'cup', 'wall'].includes(p.k);
  function draw(d) {
    if (state === 'pick') for (const p of out) { const s = sizeOf(p), k = 0.5 + 0.5 * Math.sin(st.t * 4); d.frameOf(p, s, '#ffd23f', 0.06 + 0.03 * k, 0.3); const z = Math.min(0.62, Math.min(s.w, s.h) * 0.42) * (1 + 0.08 * k), P = d.at(p.x + s.w / 2, p.y + s.h / 2, -0.62); d.add(P, { m: 'pic', p: [0, 0, 0], s: [z, 1, z], c: '#ffffff', pic: 'gap', mat: 11 }, 1, null, 0.7); }
    if (state === 'edit' && start0) d.frameOf(start0, { w: 1, h: 1 }, '#ffd23f', 0.07, 0.3);
  }
  function tapped(p) {
    if (!HIDE(p)) { b.wiggle(p); G.bubble(p.k === 'wall' ? 'Bricks stay where they are!' : 'This one has to stay!', 2.5); return; }
    // (a door and its way out go together)
    const both = p.d ? b.mine.filter((q) => q.d === p.d) : [p], on = out.includes(p);
    if (!on && out.length + both.length > 8) { G.tells('Eight is a lot already!', 2.5); return; }
    out = on ? out.filter((q) => !both.includes(q)) : [...out, ...both];
    G.play(on ? 'back' : 'pick'); paint();
  }
  function tryIt() {
    if (!out.length) { G.tells('Tap a piece first!', 2.5); return; }
    const r = puzzleOf(b.mine, out);
    if (r.why) { G.tells(r.why === 'easy' ? 'It works without them! Pick some others, too.' : 'Hmm, that doesn’t work. Pick other pieces!', 4); return; }
    puzzle = { id: `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e5).toString(36)}`, machine: M, ...r };
    G.say('Now you! Can you solve it yourself?');
    solveMine();
  }
  const levelOf = (z) => ({ id: z.id, place: z.machine.place, name: z.machine.name, items: true, fixed: z.fixed, give: z.give, best: z.best, stars: z.stars, crown: z.best.length });
  function solveMine(z = puzzle) { G.enter('play', levelOf(z), { own: true, done: (r) => proved(z, r), click: (el, q) => after(z, q) }); G.bubble('Your own puzzle: now you solve it!', 4); }
  function proved(z, r) {
    z.solved = r;
    $('end').innerHTML = `<h2>${esc(z.machine.name)}</h2><p class="mb3-line">🧩 Your puzzle works!</p><div class="roll-row">${G.live ? '<button class="roll-big mb3-give" data-b="give">🎁 For the others</button>' : ''}<button class="roll-big ghost" data-b="redo">↺ Again</button><button class="roll-big ghost" data-b="back">🔧 Change it</button></div>`;
    puzzle = z; G.show('hud', false); G.open('endScreen'); G.play('best'); G.say('It works! Shall we give it to the others?'); G.won();
  }
  const after = (z, q) => (q.b ? click(null, q) : false);
  function giveIt() {
    const z = puzzle; if (!z) return;
    shelf.put(z.id, { kind: 'puzzle', name: z.machine.name, place: z.machine.place, on: write(z.fixed), give: z.give.map((p) => `${p.k}${p.d || ''}${p.c ? ':' + p.c : ''}`).join(' '), best: write(z.best), stars: starText(z.stars), crown: Math.min(z.best.length, z.solved?.used || 9) });
    puzzle = null; G.play('crown'); G.home(); open(); G.say(`${z.machine.name} is on the shelf for everyone!`);
  }
  /** Somebody else's puzzle. */
  function solve(t) {
    G.enter('play', t.level, { own: true, click: (el, q) => after(null, q), done: ({ stars, used }) => {
      const first = !t.got[kid.id], maker = who(t.by), next = shelf.theirs.find((q) => q.kind === 'puzzle' && q.id !== t.id && !q.got[kid.id] && who(q.by));
      shelf.solved(t.id, stars);
      $('end').innerHTML = `<h2>${esc(t.name)}</h2><div class="mb3-won">${t.stars.map((_, i) => `<i class="${i < stars ? 'on' : ''}" style="--d:${0.15 + i * 0.32}s">⭐</i>`).join('')}</div><p class="mb3-line">${maker ? `${G.me(maker)} ${esc(maker.name)} made this one${used < t.level.best.length ? `, and you needed fewer pieces!` : '!'}` : ''}</p>
        <div class="roll-row">${next ? `<button class="roll-big mb3-give" data-b="solve:${esc(next.id)}">▶ ${esc(next.name)}</button>` : ''}<button class="roll-big ghost" data-b="again:${esc(t.id)}">↺ Again</button><button class="roll-big ghost" data-b="list">☰</button></div>`;
      G.show('hud', false); G.open('endScreen'); for (let i = 0; i < stars; i++) st0().after(0.15 + i * 0.32, () => G.play('star', i));
      G.say(first ? `You solved ${maker ? `${maker.name}’s` : 'the'} puzzle!` : 'Well done!'); G.won();
    } });
  }
  const st0 = () => G.stage();

  /* ---------- buttons ---------- */
  function click(el, q) {
    const [verb, arg] = (q.b || '').split(/:(.*)/s);
    if (state === 'edit' || state === 'run' || state === 'pick') {
      if (q.r === 'go') return state === 'pick' ? tryIt() : go(), true;
      if (q.r === 'help') return ask(), true;
      if (q.r === 'undo') return undo(), true;
      if (q.r === 'quick') { st.speed = st.speed > 1 ? 1 : 2.6; $('quick').classList.toggle('on', st.speed > 1); return true; }
    }
    switch (verb) {
      case 'new': G.enter('build'); return true;
      case 'mine': { const m = book.builds.find((x) => x.id === arg); if (m) G.enter('build', { ...m }); return true; }
      case 'copy': { const t = shelf.find(arg); if (t) { G.enter('build', { id: `m${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, name: t.name, place: t.place, on: write(t.items) }); G.tells('This is your copy. Change it as you like!', 4); } return true; }
      case 'solve': case 'again': { const t = shelf.find(arg); if (t?.level) solve(t); return true; }
      case 'bin': if (sure !== arg) { sure = arg; list(); G.say('Throw this puzzle away? Tap again if you are sure.'); } else { sure = ''; shelf.take(arg); list(); } return true;
      case 'list': G.home(); open(); return true;
      case 'give': giveIt(); return true;
      case 'redo': solveMine(); return true;
      case 'back': { const m = puzzle?.machine || M; G.enter('build', { ...m }); return true; }
      case 'group': group = arg; start0 = null; if (state === 'run') stop(); if (!GROUPS.find((x) => x.id === arg).hue || (arg === 'hue' && hue === 'p')) hue = hue === 'p' ? 'r' : hue; give(); paint(); G.play('pick'); G.aside(GROUPS.find((x) => x.id === arg).name); return true;
      case 'hue': hue = arg; give(); paint(); G.play('paint'); G.aside(HUES[arg]); return true;
      case 'add': if (start0 && start0.send.length < MOST) { start0.send += arg; G.play('drop'); recolour(start0); } return true;
      case 'cut': if (start0 && start0.send.length > 1) { start0.send = start0.send.slice(0, +arg) + start0.send.slice(+arg + 1); G.play('back'); recolour(start0); } return true;
      case 'ok': start0 = null; give(); paint(); return true;
      case 'more': more(); return true;
      case 'edit': edit(); return true;
      case 'dice': M.name = newName([M.name]); keep(); if (shelf.find(M.id)) share(true); sheet(); G.say(M.name); return true;
      case 'place': { M.place = arg; saved.tab = arg; const items = parse(text); keep(); scene(items); sheet(); $('over').innerHTML = ''; G.show('hud', false); G.say(PLACES3.find((p) => p.id === arg).name); return true; }
      case 'loop': saved.loop = !saved.loop; book.keep(); sheet(); return true;
      case 'dots': saved.dots = saved.dots === 0 ? 1 : 0; book.keep(); b.live = saved.dots !== 0; st.dots = []; b.way(); sheet(); return true;
      case 'share': { const on = !shelf.find(M.id); share(on); sheet(); G.play(on ? 'best' : 'back'); G.say(on ? `${M.name} is on the shelf for everyone!` : 'Taken off the shelf.'); return true; }
      case 'puzzle': b.live = saved.dots !== 0; choose(); return true;
      case 'away': if (sure !== 'm') { sure = 'm'; sheet(); G.say('Throw this machine away? Tap again if you are sure.'); } else { if (shelf.find(M.id)) shelf.take(M.id); book.unbuild(M.id); M = null; state = 'off'; G.home(); open(); } return true;
      default: return false;
    }
  }
  function recolour(p) { b.changed(p); changed(); paint(); }

  return {
    open, start, click, shelf, idea: () => think, get state() { return state; }, get M() { return M; }, get out() { return out; }, get puzzle() { return puzzle; }, get marbles() { return start0; },
    title: () => M?.name || 'Build', again: null,
    sets: (toggle) => toggle('see', '👀', 'See the way', saved.dots !== 0) + toggle('loop', '🔁', 'Again and again', !!saved.loop),
    set(id) { if (id === 'see') { saved.dots = saved.dots === 0 ? 1 : 0; b.live = saved.dots !== 0; st.dots = []; b.way(); } else if (id === 'loop') saved.loop = !saved.loop; book.keep(); },
    stop() { if (M && state !== 'off' && b) { if (state === 'run') st.halt(); keep(); } state = 'off'; listing = false; think = null; start0 = null; $('undo').textContent = '↺'; $('over').innerHTML = ''; if (st) { st.more = null; st.ghosts = []; } },
    tick() {
      if (think && state === 'edit') thinks();
      if (state === 'edit' && !saved.ideas && G.T - asked > 24) { saved.ideas = 1; asked = G.T; G.tells('Tap me: I’ll put in a piece for you!', 4); st.mood('hello'); }
    },
    bench(name, p) {
      if (name === 'stop?') { if (state === 'run') { stop(); return true; } return state === 'edit' || state === 'pick'; }
      if (state === 'pick') { if (name === 'touch') { tapped(p); return true; } if (name === 'put' || name === 'off') { b.set({ mine: parse(text), many: true }); give(); out = []; paint(); } return undefined; }
      if (name === 'pick') { G.bubble(''); start0 = null; think = null; } else if (name === 'put' || name === 'off' || name === 'turn') changed();
      else if (name === 'touch') {
        if (p.k === 'start') { start0 = start0 === p ? null : p; p.send ||= 'p'; if (start0) G.tells('Which marbles come out?', 3); G.play('pick'); give(); paint(); return true; }
        if (KINDS[p.k].turns === 1 && (KINDS[p.k].tint || p.k === 'cup')) { const l = p.k === 'cup' ? ANY : TINTS, c = l[(l.indexOf(p.c || 'p') + 1) % l.length]; if (c === 'p') delete p.c; else p.c = c; G.play('paint'); G.aside(HUES[c]); recolour(p); return true; }
      } else if (name === 'empty' && start0) { start0 = null; give(); paint(); }
      return undefined;
    },
    key(e) { if (e.target?.tagName === 'INPUT') return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (state === 'pick') tryIt(); else go(); } },
    quit() { for (const f of leave) f(); },
    news() { if (listing) list(); },
  };
}
export { between, HUES };
