// The Marble Run: what every piece does (marble3-sim.js), writing machines down (marble3-text.js), the 48 puzzles, the machines of
// Fix it and the ones for two, and help (marble3-help.js). Robots play all of them here; pretend children and the tower that never
// ends are in marble3-fair, the screen is in marble3-app.
import { test } from 'node:test';
import assert from 'node:assert';
import { Machine, KINDS, W, H, DT, R, fits, onBoard, run, shows, sizeOf, touches, turned } from '../marble3-sim.js';
import { parse, parseHand, write } from '../marble3-text.js';
import { LEVELS3, DEMOS, levelById, setup } from '../marble3-levels.js';
import { FIXES, broken } from '../marble3-fix.js';
import { PAIRS, WIDES } from '../marble3-pairs.js';
import { halves } from '../marble3-duo.js';
import { PLACES3 } from '../marble3-land.js';
import { Helper, around } from '../marble3-help.js';
import { solve } from '../marble3-solve.js';
import { TIPS, NAMES } from '../marble3-play.js';
import { GROUPS, idea, puzzleOf, newName } from '../marble3-build.js';

const near = (a, b, d = 0.02, what = '') => assert.ok(Math.abs(a - b) <= d, `${what} ${a} should be ${b}`);
/** One marble in the air beside some pieces, until it has left them: { m, q, log: [[name, piece kind, …]], at(name) }. */
function drop(items, { x, y, vx = 0, vy = 1, c = 'p', secs = 6, w = 24, h = 24, until = null }) {
  const m = new Machine({ w, h, items: items.map((p) => ({ ...p })), send: '' }), q = m.marble(c, x, y), log = [];
  Object.assign(q, { state: 'air', vx, vy }); m.marbles.push(q); m.wants();
  for (let i = 0; i < secs / DT && !m.over; i++) { m.step((name, p, o, v) => log.push({ name, k: p?.k, x: o?.x, y: o?.y, vx: o?.vx, vy: o?.vy, c: o?.c, i: o?.i, t: m.t, v })); if (until && log.some((e) => e.name === until)) break; }
  return { m, q, log, names: log.map((e) => e.name), at: (name) => log.find((e) => e.name === name) };
}
const go = (text, send = 'p', o = {}) => { const items = parse(text), log = [], m = new Machine({ items, send, ...o }); while (!m.over && m.t < 40) m.step((name, p, q, v) => log.push([name, p?.k || '', q?.i ?? '', v])); return { m, log, names: log.map((e) => e[0]), won: m.won }; };

test('a piece sends every marble off in the same way, wherever and however fast it came in', () => {
  const OFF = { ramp: 'off', long: 'off', slide: 'off', curve: 'off', belt: 'off', tramp: 'boing', bell: 'hop', button: 'hop', rocket: 'boom', funnel: 'off', magnet: 'let', lift: 'liftOut', twin: 'off' };
  for (const [k, name] of Object.entries(OFF)) for (let r = 0; r < KINDS[k].turns; r++) {
    const s = KINDS[k], ways = [];
    for (const [dx, vy] of [[0, 1], [-0.3, 3], [0.3, 7]]) {
      const p = { k, r, x: 10, y: 10, ...(s.tint ? { c: 'r' } : {}) }, mid = s.mouth ? 10 + s.mouth[0] : k === 'curve' ? (r ? 11.75 : 10.25) + dx * 0.3 : k === 'lift' ? 10.5 : 10 + s.w / 2, y = k === 'lift' ? 13 : k === 'magnet' ? 11 : 9.4;
      const { at } = drop([p], { x: mid + dx, y, vy, until: name }), e = at(name);
      assert.ok(e, `${k}${r} never sends it off (${dx}, ${vy})`);
      ways.push([e.x, e.y, e.vx, e.vy]);
    }
    for (const w of ways) w.forEach((v, i) => near(v, ways[0][i], 0.001, `${k}${r}`));
    if (s.turns === 2 && !['fan'].includes(k)) { const other = drop([{ k, r: 1 - r, x: 10, y: 10, ...(s.tint ? { c: 'r' } : {}) }], { x: 20 + s.w - (s.mouth ? 10 + s.mouth[0] : k === 'curve' ? (r ? 11.75 : 10.25) : k === 'lift' ? 10.5 : 10 + s.w / 2), y: k === 'lift' ? 13 : 9.4, until: name }).at(name); near(other.vx, -ways[0][2], 0.001, `${k} the other way round`); near(other.vy, ways[0][3], 0.001, k); }
  }
});

test('a near miss counts: everything that comes down on a piece, or a little beside it, is caught', () => {
  for (const k of ['ramp', 'long', 'slide', 'curve', 'belt', 'jelly', 'tramp', 'funnel', 'flip', 'twin', 'cup', 'pot', 'rocket']) for (let r = 0; r < Math.min(2, KINDS[k].turns); r++) for (const vx of [0, -0.8, 0.8]) for (let d = -0.16; d <= KINDS[k].w + 0.161; d += 0.04) {
    const { names } = drop([{ k, r, x: 10, y: 10 }], { x: 10 + d - vx * 0.23, y: 9, vx, vy: 2, secs: 1.2 });
    assert.ok(names.some((n) => ['land', 'dip', 'cup', 'dive', 'load'].includes(n)), `${k}${r} at ${d.toFixed(2)}, ${vx}: ${names}`);
  }
  assert.ok(!drop([{ k: 'ramp', x: 10, y: 10 }], { x: 9.2, y: 9, secs: 1.2 }).names.includes('land'), 'but not a whole square away');
  assert.ok(!drop([{ k: 'cup', x: 10, y: 10 }], { x: 9.4, y: 9, secs: 1.2 }).names.includes('cup'));
});

test('the switch: one goes left and the next one right; the doubler makes two', () => {
  const { m } = go('start@5,0 flip@5,3 cup#1@2,7 cup#1@8,7 funnel@2,5 funnel@7,5', 'pp');
  assert.deepEqual(m.marbles.map((q) => q.sx < 6), [true, false]);
  const one = go('start@5,0 flip@5,3', 'ppp').m.marbles.map((q) => Math.sign(q.x - 6)), other = go('start@5,0 flip@5,3<', 'ppp').m.marbles.map((q) => Math.sign(q.x - 6));
  assert.deepEqual(one, other.map((v) => -v));
  assert.equal(one[0], one[2]); assert.notEqual(one[0], one[1]);
  const two = go('start@5,0 twin@5,3', 'r');
  assert.equal(two.m.marbles.length, 2);
  assert.deepEqual([two.m.marbles[1].c, two.names.filter((n) => n === 'twin').length], ['r', 1]);
  assert.ok(two.m.marbles[0].x < 6 && two.m.marbles[1].x > 6);
});

test('colours: paint, jelly, and buckets that want only their own', () => {
  assert.equal(go('start@3,0 pot:b@3,2 cup:b@2,7').won, true);
  assert.equal(go('start@3,0 cup:b@2,7').won, false);
  const j = 'start@3,0 jelly:r@2,3 cup:r@2,7';
  assert.equal(go(j, 'r').won, true, 'its own colour falls through');
  assert.ok(go(j, 'r').names.includes('sink'));
  assert.equal(go(j, 'b').won, false, 'the others roll off it');
  const s = go('start@3,0 cup:r@2,7', 'b');
  assert.ok(s.names.includes('spit') && s.m.marbles[0].state === 'out');
  assert.ok(s.names.filter((n) => n === 'spit').length <= 3, 'and it never hops about for ever');
  const full = go('start@3,0 cup#1@2,7', 'pp');
  assert.deepEqual([full.won, full.names.filter((n) => n === 'cup').length, full.names.includes('spit')], [true, 1, true]);
  assert.equal(go('start@3,0 cup#0@2,7', 'ppppp').m.cups[0].n, 5, 'a bucket for any number');
});

test('a trapdoor opens with a button or with dominoes, also for the ones that wait on it', () => {
  const shut = go('start@3,0 trap:r@2,3 cup@2,7');
  assert.deepEqual([shut.won, shut.m.marbles[0].state], [false, 'hold']);
  for (const by of ['button:r@8,3', 'domino:r@7,3']) {
    const { won, names } = go(`start=p@3,0 start#2=p@8,0 trap:r@2,3 cup#1@2,7 ${by}`);
    assert.ok(won, by); assert.ok(names.indexOf('open') > names.indexOf('hold') && names.includes('slip'), by);
    assert.equal(go(`start=p@3,0 start#2=p@8,0 trap:r@2,3 cup#1@2,7 ${by.replace(':r', ':b')}`).won, false, `${by}: another colour`);
  }
  assert.ok(go('start#3=p@3,0 start=p@8,0 trap:r@2,3 cup#1@2,7 button:r@8,3').won, 'it is open for the ones that come later');
});

test('the see-saw, the loop, the fan, the magic door', () => {
  const s = go('start=p@1,0 start#1=p@4,0 seesaw@1,5', 'p'), sat = s.m.marbles.findIndex((q, i) => s.log.some((e) => e[0] === 'hold' && e[2] === i));
  assert.ok(s.log.some((e) => e[0] === 'fling' && e[2] === sat), 'the first one sits down, the second one throws it up');
  assert.ok(!go('start=p@1,0 seesaw@1,5').names.includes('fling'));
  assert.ok(drop([{ k: 'loop', x: 10, y: 10 }], { x: 9.7, y: 12.4, vx: 6, vy: 0 }).names.includes('loop'), 'fast: all the way round');
  const slow = drop([{ k: 'loop', x: 10, y: 10 }], { x: 9.95, y: 12.4, vx: 2, vy: 0 });
  assert.ok(slow.names.includes('slow') && slow.q.x < 10, 'slow: back out again');
  assert.ok(drop([{ k: 'fan', x: 8, y: 10 }], { x: 10, y: 9, secs: 1 }).q.x > 11.5);
  assert.equal(drop([{ k: 'fan', x: 8, y: 10 }, { k: 'wall', x: 10, y: 10 }], { x: 12, y: 9, secs: 1 }).names.includes('whoosh'), false, 'bricks stop the wind');
  const d = drop([{ k: 'door', x: 10, y: 10, d: 1 }, { k: 'exit', x: 3, y: 5, d: 1 }, { k: 'exit', x: 18, y: 5, d: 2 }], { x: 10.5, y: 9, until: 'exit' });
  near(d.at('exit').x, 3.5); near(d.at('exit').y, 5.5);
});

test('a machine always goes the same way: twice, as a copy from the middle, and in the mirror', () => {
  for (const l of LEVELS3) {
    const items = [...parse(l.on), ...parse(l.best)], a = run({ items, send: l.send }, { stars: l.stars, path: true }), b = run({ items, send: l.send }, { stars: l.stars, path: true });
    assert.deepEqual([a.t, a.won, a.paths], [b.t, b.won, b.paths], l.id);
    const m = new Machine({ items, send: l.send }); while (m.t < a.t / 2) m.step();
    const c = m.fork(); while (!m.over) m.step(); while (!c.over) c.step();
    assert.deepEqual(c.marbles.map((q) => [q.x, q.y, q.state]), m.marbles.map((q) => [q.x, q.y, q.state]), l.id);
  }
  // and it doesn't matter which piece was laid first
  for (const l of LEVELS3) { const items = [...parse(l.on), ...parse(l.best)], a = run({ items, send: l.send }), b = run({ items: items.slice().reverse(), send: l.send }); assert.deepEqual([a.won, a.t], [b.won, b.t], l.id); }
  const twice = (l) => turned(turned(l));
  for (const [, on] of PAIRS) { const items = parse(on); assert.deepEqual(twice(items).map((p) => ({ ...p, r: p.r || 0 })), items.map((p) => ({ ...p, r: p.r || 0 }))); }
});

test('a machine is written down in one line, and read again', () => {
  for (const t of ['start#2=rb@7,0 cup:r#2@7,7 wall@6,4 ramp@3,1< tramp@5,5^3 door1@1,1 exit1@9,2 trap:b@2,2', ...LEVELS3.map((l) => l.on), ...PAIRS.map((l) => l[1]), ...WIDES.map((l) => l[1]), ...FIXES.map((f) => f.on)]) assert.equal(write(parse(t)), t);
  assert.deepEqual(parse('wall@6,4..6').map((p) => p.y), [4, 5, 6]);
  assert.deepEqual(parse('wall@2..4,3').map((p) => p.x), [2, 3, 4]);
  assert.deepEqual([parse(''), parseHand('ramp jelly:r door2')], [[], [{ k: 'ramp' }, { k: 'jelly', c: 'r' }, { k: 'door', d: 2 }]]);
  for (const bad of ['banana@1,1', 'ramp@x,1', 'ramp']) assert.throws(() => parse(bad), /can't read/);
});

test('every piece has a name, a word about what it does, and dots that show it', () => {
  for (const k in KINDS) {
    if (['way', 'gate'].includes(k)) continue;
    assert.ok(NAMES[k] && KINDS[k].name, k);
    if (['wall', 'cup', 'start'].includes(k)) continue;
    assert.ok(TIPS[k], k);
    if (['door', 'exit', 'trap', 'jelly', 'domino', 'seesaw'].includes(k)) continue;
    for (let r = 0; r < KINDS[k].turns; r++) assert.ok(shows({ k, x: 0, y: 0, r }).flat().length > 5, `${k}${r}`);
  }
  assert.deepEqual([...new Set(GROUPS.flatMap((g) => g.list))].sort(), Object.keys(KINDS).filter((k) => !['way', 'gate'].includes(k)).sort(), 'and all of them are there for building');
});

/** Each piece of `put` is one from the hand. */
const fromHand = (put, give) => { const l = give.map((g) => g.k + (g.c || '') + (g.d ?? '')); return put.every((p) => { const i = l.indexOf(p.k + (p.c || '') + (p.d ?? '')); return i >= 0 && l.splice(i, 1); }); };
const lies = (items, w = W) => items.every((p, i) => onBoard(p, w, H) && fits(items.filter((_, j) => j !== i), p, null, w, H));

test('48 puzzles, six in each of eight places, all different', () => {
  assert.deepEqual(PLACES3.map((p) => LEVELS3.filter((l) => l.place === p.id).map((l) => l.no).join('')), Array(8).fill('123456'));
  for (const f of ['id', 'name', 'on']) assert.equal(new Set(LEVELS3.map((l) => l[f])).size, 48, f);
  assert.equal(levelById.space3.place, 'space');
  // every place has something new
  const met = new Set(); for (const p of PLACES3) { const k = LEVELS3.filter((l) => l.place === p.id).flatMap((l) => [...parseHand(l.give), ...parse(l.on)]).map((q) => q.k), fresh = [...new Set(k)].filter((q) => !met.has(q)); if (p.id !== 'snow') assert.ok(fresh.length, `${p.id} has nothing new`); fresh.forEach((q) => met.add(q)); }
  // more than one piece almost always, and more of them later on
  const most = (list) => list.reduce((n, l) => n + l.crown, 0) / list.length;
  assert.ok(most(LEVELS3.slice(36)) > most(LEVELS3.slice(0, 12)), `${most(LEVELS3.slice(36))} ${most(LEVELS3.slice(0, 12))}`);
});

for (const place of PLACES3) test(`${place.name}: every puzzle can be done with three stars, the crown too, and not without pieces`, () => {
  for (const l of LEVELS3.filter((q) => q.place === place.id)) {
    const { fixed, give, best, few } = setup(l), send = l.send;
    assert.equal(l.stars.length, 3, l.id);
    assert.ok(lies([...fixed, ...best]) && lies([...fixed, ...few]), `${l.id}: pieces on top of each other`);
    assert.ok(fromHand(best, give) && fromHand(few, give), `${l.id}: not in the hand`);
    const a = run({ items: [...fixed, ...best], send }, { stars: l.stars }), b = run({ items: [...fixed, ...few], send }, { stars: l.stars });
    assert.ok(a.won && a.stars.size === 3, `${l.id}: ${a.won} ${a.stars.size}`);
    assert.ok(b.won, `${l.id}: the short answer`);
    assert.equal(few.length, l.crown, l.id);
    assert.equal(run({ items: fixed, send }).won, false, `${l.id} works all by itself`);
    assert.ok(a.t < 40, `${l.id} takes ${a.t}`);
  }
  assert.ok(run({ items: parse(DEMOS[place.id].on), send: DEMOS[place.id].send }).won, 'the machine behind the menu');
});

test('no shorter answer than the one for the crown (where a robot can try them all)', () => {
  let n = 0;
  for (const l of LEVELS3) { if (l.crown < 2 || l.crown > 3) continue; const { fixed, give } = setup(l), r = solve({ items: fixed, give, send: l.send }, { most: l.crown - 1, count: 1, nodes: 40000 }); assert.equal(r.found.length, 0, `${l.id}: ${r.found[0] && write(r.found[0].put)}`); if (r.full) n++; }
  assert.ok(n > 24, `${n} tried to the end`);
});

/** A board without a screen, for the helper. */
function desk(l, mine = []) {
  const { fixed, give, best } = setup(l), st = { w: 12, h: 8, send: l.send, ghosts: [], area: null }, b = { mine: mine.map((p) => ({ ...p })), glows: null, wiggled: null, glow(p) { this.glows = p; }, wiggle(p) { this.wiggled = p; }, get items() { return [...fixed, ...this.mine]; }, get give() { const l = give.map((p) => ({ p, left: 1 })); for (const m of this.mine) { const g = l.find((q) => q.left && q.p.k === m.k && q.p.c === m.c && q.p.d === m.d); if (g) g.left = 0; } return l; } };
  return { st, b, h: new Helper(st, b, { ...l, best }) };
}
const answer = (h, all) => { let r = h.ask(all); for (let i = 0; i < 4000 && r?.step === 'think'; i++) r = h.tick(20) || r; return r; };
test('help comes in steps: which piece, roughly where, and only then the place; following it always works', () => {
  for (const l of LEVELS3) {
    const { st, b, h } = desk(l);
    const one = answer(h), two = answer(h), three = answer(h);
    assert.deepEqual([one.step, two.step, three.step], ['piece', 'area', 'spot'], l.id);
    assert.ok(b.glows && st.ghosts.length === 1, l.id);
    const p = three.p, a = around(p, 12, 8), s = sizeOf(p);
    assert.ok(a.x <= p.x && a.y <= p.y && a.x + a.w >= p.x + s.w && a.y + a.h >= p.y + s.h && a.w * a.h > s.w * s.h + 3, `${l.id}: the place is in there, but there is more of it`);
    // do what it says, one piece after the other
    for (let i = 0; i < 6; i++) { h.clear(); const r = answer(h); if (r.step === 'go') break; assert.equal(r.step, 'piece', l.id); b.mine.push({ ...r.p }); assert.ok(lies(b.items), l.id); }
    assert.equal(run({ items: b.items, send: l.send }).won, true, `${l.id}: ${write(b.mine)}`);
  }
});

test('help goes on from what is there, and points at a piece that is in the way', () => {
  let on = 0, off = 0;
  for (const l of LEVELS3.filter((q) => q.crown > 1 && q.crown < 4)) {
    const { few } = setup(l), half = desk(l, few.slice(0, 1)), r = answer(half.h);
    if (r.step === 'piece') { on++; half.b.mine.push({ ...r.p }); for (let i = 0; i < 5; i++) { half.h.clear(); const q = answer(half.h); if (q.step === 'go') break; assert.ok(['piece', 'off'].includes(q.step)); if (q.step === 'off') half.b.mine.splice(half.b.mine.indexOf(q.p), 1); else half.b.mine.push({ ...q.p }); } assert.ok(run({ items: half.b.items, send: l.send }).won, l.id); }
  }
  assert.ok(on > 20, `${on}`);
  // everything laid, and all of it wrong
  const l = levelById.toy3, d = desk(l, parse('slide@9,0 long@8,2 ramp@0,6')), r = answer(d.h);
  assert.equal(r.step, 'off'); assert.ok(d.b.wiggled); off++;
  // help for the stars: a machine that works but doesn't get them all
  const s = desk(levelById.toy1, setup(levelById.toy1).few);
  assert.equal(answer(s.h).step, 'go');
  assert.notEqual(answer(s.h, true).step, 'go');
  assert.ok(off);
});

test('Fix it: ten marbles get through with the right piece, and the wrong ones miss', () => {
  assert.equal(FIXES.length, 16);
  assert.deepEqual([...new Set(FIXES.map((f) => f.place))].length, 8);
  for (const f of FIXES) for (const h of f.holes) for (let i = 0; i < 3; i++) {
    const q = broken(f, h), right = q.offers.filter((o) => o.right);
    assert.deepEqual([q.offers.length, right.length], [3, 1], f.id);
    assert.equal(new Set(q.offers.map((o) => o.k + (o.r || 0))).size, 3, `${f.id}: three different ones`);
    for (const o of q.offers) { const p = { k: o.k, x: o.x, y: o.y, r: o.r || 0 }, ok = run({ items: [...q.items, p], send: 'p' }).won; assert.ok(fits(q.items, p), `${f.id} ${o.k} fits into the gap`); assert.equal(ok, !!o.right, `${f.id} ${o.k}`); }
    const p = right[0], ten = new Machine({ items: [...q.items, { k: p.k, x: p.x, y: p.y, r: p.r || 0 }], send: 'p'.repeat(10), gap: 1.3 }); while (!ten.over) ten.step();
    assert.equal(ten.cups[0].n, 10, f.id);
  }
});

test('machines for two: both marbles get home, also the other way round, and never without somebody’s pieces', () => {
  for (const [rows, w] of [[PAIRS, 16], [WIDES, 24]]) {
    assert.equal(rows.length, 16);
    rows.forEach((row, n) => { for (const turn of [false, true]) for (const lv of [[1, 1], [2, 2], [3, 3], [1, 3]]) {
      const q = halves(row, w, { lv, turn }), id = `${w}:${n} ${turn} ${lv}`, ok = (items) => run({ w, h: 8, items, send: 'qw', gap: 1.5 }).won;
      assert.ok(lies(q.all, w), id);
      assert.ok(q.best.every((l, i) => l.length >= 1 && l.length <= [1, 2, 9][lv[i] - 1]), id);
      q.best.forEach((l, i) => l.forEach((p) => assert.ok(i ? p.x >= w / 2 : p.x + sizeOf(p).w <= w / 2, `${id}: ${p.k} lies in the other half`)));
      assert.equal(q.fixed.length + q.best.flat().length, q.all.length, id);
      assert.ok(ok([...q.fixed, ...q.best.flat()]), id);
      assert.ok(!ok([...q.fixed, ...q.best[0]]) && !ok([...q.fixed, ...q.best[1]]), `${id}: it needs both of them`);
      assert.deepEqual(q.give.map((g) => g.zone), q.best.flatMap((l, i) => l.map(() => i)), id);
    } });
    const starts = rows.map((row, n) => parse(halves(row, w, { turn: n % 2 === 1 }).all.filter((p) => p.k === 'start').map((p) => `start@${p.x},${p.y}`).join(' '))[0].x < w / 2);
    assert.ok(starts.filter(Boolean).length >= 4 && starts.filter((v) => !v).length >= 4, 'both sides get to start');
  }
});

test('the friend adds a piece that brings the marble further, and a puzzle is made out of a machine', () => {
  let n = 0;
  for (let s = 0; s < 8; s++) {
    let seed = s * 977 + 5; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
    const items = parse(['start=ppp@3,0 cup#0@8,7', 'start=ppp@9,0 cup#0@1,7 ramp@8,3<'][s % 2]), g = idea({ items }, { rnd }); let r = g.next(); while (!r.done) r = g.next();
    if (!r.value?.p) continue;
    n++; assert.ok(fits(items, r.value.p), 'there is room for it');
  }
  assert.ok(n >= 6, `${n} of 8`);
  { const g = idea({ items: parse('start=ppp@3,0 cup#0@2,7') }); let r = g.next(); while (!r.done) r = g.next(); assert.deepEqual(r.value, { done: true }, 'nothing to do'); }
  // a machine that works: without its two long ramps the others have a puzzle
  const items = parse('start=pp@3,0 cup#0@1,7 long@3,6< long@2,5 wall@10,7'), of = (...k) => items.filter((p) => k.includes(p.k));
  assert.equal(puzzleOf(items, []).why, 'none');
  assert.equal(puzzleOf(items, of('wall')).why, 'easy', 'it works without that one');
  assert.equal(puzzleOf(parse('start=pp@3,0 cup#0@9,7 ramp@6,2'), []).why, 'empty');
  const q = puzzleOf(items, of('long'));
  assert.deepEqual([q.why, q.give, q.fixed.find((p) => p.k === 'cup').n], [undefined, [{ k: 'long' }, { k: 'long' }], 2], 'the bucket says how many it wants');
  assert.ok(q.stars.length === 3 && run({ items: [...q.fixed, ...q.best] }, { stars: q.stars }).stars.size === 3, 'the stars are on the way');
  const names = new Set(Array.from({ length: 40 }, () => newName())); assert.ok(names.size > 15);
  assert.ok([...names].every((q) => q.length <= 24));
});
