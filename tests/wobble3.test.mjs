// The rules of the 3D Wobble Bridge (wobble3-sim.js, wobble3-heap.js, wobble3-number.js), without a picture: the bridge is a scale
// that comes to rest, it warns for three seconds before it tips, nothing is lost when it does, and the same things always do the
// same. (Whether every bridge can be done: wobble3-fair.test.mjs. The real app: wobble3-app.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert';
import { Bridge, FOLK, LEAN, TIP, WET, DT, SPOTS, HALF, REST, spotX } from '../wobble3-sim.js';
import { Heap, TALL, bearsAt, bearsTurn } from '../wobble3-heap.js';
import { STEPS, sum, tilt, PLACE } from '../wobble3-number.js';
import { LEVELS, PLACES, levelById, bitsOf } from '../wobble3-levels.js';
import { HATS, PLANKS } from '../wobble3-looks.js';

const log = () => { const l = [], ev = (n, x) => l.push([n, x?.who ?? x?.id ?? x]); return { l, ev, names: () => l.map((q) => q[0]) }; };
const run = (b, s, f) => { for (let i = 0; i < s / DT && !b.over; i++) { b.step(); f?.(); } return b; };
const near = (a, b, d = 0.01) => assert.ok(Math.abs(a - b) <= d, `${a} is not near ${b}`);

test('a small difference is a small lean that stays; twice as much leans twice as far', () => {
  const at = (n, i) => run(new Bridge({ hang: [n], on: [[n, i]], bears: 12 }), 5).th;
  near(at(1, 1), at(1, 1)); near(at(2, 1), 2 * at(1, 1), 0.003); near(at(1, 2), 2 * at(1, 1), 0.003); near(at(1, -2), -at(1, 2), 0.0005);
  const b = run(new Bridge({ hang: [2], on: [[2, 2]], bears: 12 }), 60);
  near(b.th, LEAN * (2 * spotX(2)) / 12); assert.equal(b.splashes, 0, 'and it never falls');
  // the same on both sides is level
  near(run(new Bridge({ hang: [2, 2], on: [[2, 3], [2, -3]] }), 5).th, 0, 1e-6);
});

test('too much: it creaks for three seconds, and then everybody swims back and nothing is lost', () => {
  const q = log(), b = new Bridge({ l: 'calf mouse', r: 'calf', hang: [4], bears: 6, star: 0 }, q.ev);
  run(b, 0.2); assert.ok(b.star.got, 'the star is where I stand');
  b.hang(0, 4);
  let creak = null, splash = null;
  b.send(0);
  run(b, 6, () => { if (b.creaking && creak == null) creak = b.t; if (b.splashes && splash == null) splash = b.t; });
  assert.ok(creak != null && splash != null); near(splash - creak, TIP, 0.05);
  assert.deepEqual([b.splashes, b.creaks, b.wet > 0], [1, 1, true]);
  run(b, WET + 0.3);
  assert.equal(b.wetT, 0); assert.ok(b.folk.every((f) => f.st === 'wait'), 'all are back on their bank');
  assert.ok(b.star.got, 'the star stays'); assert.equal(b.hung[0].at, null, 'the weights lie on the raft again');
  assert.ok(q.names().includes('again'));
  // in time, it is only a fright
  const p = log(), c = new Bridge({ hang: [4], bears: 6 }, p.ev);
  c.hang(0, 4); run(c, 2.2); assert.ok(c.creaking); c.hang(0, null); run(c, 5);
  assert.deepEqual([c.splashes, c.creaks, c.creaking], [0, 1, false]); assert.ok(p.names().includes('phew'));
});

test('walkers hold on while it creaks, stop for a tap, and go home; they leave the others room', () => {
  const b = new Bridge({ l: 'calf calf', r: '', bears: 30 });
  assert.ok(b.send(0)); assert.ok(!b.send(0), 'only once'); assert.ok(b.unsend(0)); assert.ok(b.send(0) && b.send(1));
  run(b, 1); assert.deepEqual(b.folk.map((f) => f.st), ['on', 'on'].map((s, i) => (i ? b.folk[1].st : s)));
  run(b, 1.6); assert.ok(b.folk[0].x - b.folk[1].x > 0.9 || b.folk[1].st === 'ready');
  b.halt(0); const x = b.folk[0].x; run(b, 1); near(b.folk[0].x, x, 1e-6); b.halt(0); b.halt(0); run(b, REST - 1); assert.ok(b.folk[0].halt); run(b, 1.2); assert.ok(!b.folk[0].halt, 'nobody forgets them there');
  run(b, 14); assert.ok(b.over); assert.deepEqual(b.stars, [true, true, true].map((q, i) => b.stars[i] && q)); assert.equal(b.home, 2);
  const c = new Bridge({ l: 'hippo', hang: [5], bears: 6 }); c.send(0); run(c, 2); c.hang(0, -4); run(c, 1.1);
  const y = c.folk[0].x; run(c, 0.5); assert.ok(c.creaking); near(c.folk[0].x, y, 1e-6);
});

test('a hook holds one weight, balloons pull up, a melon rolls down, ice slides, the wind says so before it blows', () => {
  const b = new Bridge({ hang: [2, 1], lift: [2] });
  assert.ok(b.hang(0, 3)); assert.ok(!b.hang(1, 3), 'that hook is taken'); assert.ok(b.hang(1, 2)); assert.ok(!b.hang(1, 0) && !b.hang(1, 7)); assert.ok(b.hang(0, null)); assert.equal(b.at(3), null);
  const up = new Bridge({ lift: [2], on: [[-2, 3]] }); assert.ok(up.rest() < 0, 'up on the right is down on the left');
  const m = new Bridge({ l: 'melon', bears: 12 }); m.walk(5); run(m, 1.5); m.send(0); run(m, 12); assert.ok(m.over, 'it rolls to where I stand');
  const n = new Bridge({ l: 'melon', bears: 12 }); n.walk(-4); run(n, 1.5); n.send(0); run(n, 6); assert.ok(!n.over && n.folk[0].st === 'wait', 'and back the other way');
  const i = new Bridge({ l: 'lamb', ice: true, bears: 20 }), k = new Bridge({ l: 'lamb', bears: 20 }); for (const q of [i, k]) { q.walk(4); run(q, 1); q.send(0); run(q, 2); } assert.ok(i.folk[0].x > k.folk[0].x + 0.3, 'faster down the ice');
  const u = new Bridge({ l: 'lamb', ice: 2, bears: 22 }); u.walk(-5); run(u, 1); u.send(0); run(u, 60); assert.ok(u.over, 'and up the ice slowly, but never for ever');
  const w = new Bridge({ wind: { first: 5, every: 12, dur: 4, way: 'rl', push: 5 } });
  assert.deepEqual([w.wind(1).soon, w.wind(1).k], [null, 0]); near(w.wind(3).soon, 2); assert.equal(w.wind(7).k, 1); assert.equal(w.wind(7).dir, 1); assert.equal(w.wind(19).dir, -1);
  assert.ok(FOLK.mouse.m === 1 && FOLK.longneck.m === 6);
});

test('the bridge of one iPad in the other: pack and unpack', () => {
  const L = levelById.beach4 || LEVELS[8], a = new Bridge(L, () => {}, { two: true }), q = log(), b = new Bridge(L, q.ev, { two: true });
  b.stay = true; a.send(0); a.send(a.folk.find((f) => f.side === 'r').id); if (a.hung[0]) a.hang(0, 2); a.walk(-1, 0);
  run(a, 2.4); b.walk(3, 1); run(b, 1);
  b.unpack(JSON.parse(JSON.stringify(a.pack())), { mine: 1 });
  assert.deepEqual(b.folk.map((f) => [f.st, Math.round(f.x * 100)]), a.folk.map((f) => [f.st, Math.round(f.x * 100)]));
  assert.equal(b.hung[0]?.at, a.hung[0]?.at); near(b.th, a.th, 0.001); near(b.me[0].x, a.me[0].x, 0.001); near(b.me[1].x, 3, 0.05);
  assert.ok(JSON.stringify(a.pack()).length < 420, 'and it is short');
  // the one who only watches never tips the bridge by itself, but does with the other one
  const L2 = { l: 'elephant', r: '', bears: 4 }, c = new Bridge(L2, () => {}, { two: true }), d = new Bridge(L2, () => {}, { two: true }); d.stay = true;
  for (const e of [c, d]) e.send(0);
  run(c, 8, () => {}); run(d, 8); assert.equal(d.splashes, 0); assert.ok(c.splashes > 0);
  const e = new Bridge(L2, () => {}, { two: true }); e.send(0); while (!(e.wetT > 0)) e.step(); d.unpack(e.pack()); assert.ok(d.wetT > 0 && d.splashes === 1);
});

test('the bridges: 40 of them, eight places, a new thing at a time, and everything they need is there', () => {
  assert.equal(LEVELS.length, 40); assert.equal(PLACES.length, 8);
  assert.equal(new Set(LEVELS.map((l) => l.id)).size, 40); assert.equal(new Set(LEVELS.map((l) => l.name)).size, 40);
  for (const P of PLACES) assert.equal(LEVELS.filter((l) => l.place === P.id).length, 5, P.id);
  for (const l of LEVELS) {
    const who = `${l.l || ''} ${l.r || ''}`.split(' ').filter(Boolean);
    assert.ok(who.length && who.every((w) => FOLK[w]), l.id); assert.ok(l.say && l.tip && !/undefined/.test(l.say + l.tip), l.id);
    for (const s of ['l', 'r']) assert.ok((l[s] || '').split(' ').filter(Boolean).length <= 5, `${l.id}: too many for a bank`);
    assert.ok((l.hang || []).length + (l.lift || []).length <= 4, l.id); assert.ok(Math.abs(l.star) <= HALF, l.id); bitsOf(l);
    const b = run(new Bridge(l), 4); assert.equal(b.creaks, 0, `${l.id} doesn't creak while nobody does anything`);
  }
});

test('Pile them up: the same animals every time, five high, a full row goes home, and it tips in the end', () => {
  const a = new Heap({ seed: 7 }), b = new Heap({ seed: 7 }), c = new Heap({ seed: 8 });
  const names = (h) => Array.from({ length: 30 }, () => h.make().who).join(); assert.equal(names(a), names(b)); assert.notEqual(names(new Heap({ seed: 7 })), names(c));
  const q = log(), h = new Heap({ seed: 3, way: 'wait' }, q.ev), ready = () => { for (let i = 0; i < 900 && !h.now; i++) h.step(); };
  h.bearsAt = () => 999; h.b.bears = 999; h.b.L.gull = null;
  for (let i = 0; i < TALL; i++) { ready(); assert.ok(h.drop(2)); } ready(); assert.ok(!h.free(2) && !h.drop(2), 'that one is full');
  for (const i of SPOTS.filter((i) => i !== 2)) { ready(); assert.ok(h.drop(i)); } ready(); for (let i = 0; i < 60; i++) h.step();
  assert.deepEqual([h.n, h.rows, h.cols[2].length, h.cols[1].length], [12, 1, 4, 0]); assert.ok(q.names().includes('row'));
  // the balloon waits, or lets go by itself
  const w = new Heap({ seed: 1, way: 'wait' }); for (let i = 0; i < 60 * 60; i++) w.step(); assert.equal(w.n, 0);
  const s = new Heap({ seed: 1, way: 'slow' }); for (let i = 0; i < 60 * 12; i++) s.step(); assert.ok(s.n >= 1);
  // take another one of the next
  const x = new Heap({ seed: 5, way: 'wait' }); while (!x.now) x.step(); const ids = x.list.map((o) => o.id); assert.ok(x.swap(2)); assert.deepEqual(x.list.map((o) => o.id), [ids[2], ids[0], ids[1], ids[3]]);
  for (const f of [bearsAt, bearsTurn]) for (let n = 1; n < 200; n++) assert.ok(f(n) < f(n - 1) && f(n) > 4.9, 'a little harder with each');
});

test('Number bridge: there is always a right number, never two, and a step is never too big', () => {
  assert.equal(STEPS.length, 8);
  STEPS.forEach((S, k) => {
    for (let i = 0; i < 300; i++) {
      const q = S.make(), d = sum(q.l) - sum(q.r);
      assert.ok([...q.l, ...q.r].every((n) => n >= 1 && n <= 10), S.name); assert.ok(q.l.length <= PLACE.length && q.r.length + q.miss <= PLACE.length, S.name);
      if (!q.miss) { assert.equal(q.l.filter((n) => n === -d || n === d).length, 1, 'one of the crates on the left is too many'); continue; }
      assert.equal(new Set(q.cards).size, q.cards.length); assert.ok(q.cards.every((n) => n >= 1 && n <= 10) && q.cards.length <= 5 && q.cards.length > q.miss, `${S.name} ${q.cards}`);
      if (q.miss === 1) assert.ok(q.cards.includes(d), `${S.name}: ${JSON.stringify(q)}`);
      else assert.ok(q.cards.some((a, n) => q.cards.some((b, m) => n < m && a + b === d)), `${S.name}: ${JSON.stringify(q)}`);
      if (k < 2) assert.ok(d <= 5);
    }
  });
  // more leans more, and it never tips
  for (let d = 1; d < 20; d++) assert.ok(tilt(d) > tilt(d - 1) && tilt(d) < LEAN * 1.2 && tilt(-d) === -tilt(d));
});

test('hats and planks come one after the other, and all can be had', () => {
  const all = [...HATS, ...PLANKS], most = LEVELS.length * 8; // (the expert bridges, too)
  assert.equal(new Set(all.map((q) => q.id)).size, all.length);
  for (const q of all) assert.ok(q.name && q.need >= 0 && q.need <= most, `${q.id} ${q.need}`);
  assert.ok(all.filter((q) => q.need > 0 && q.need <= 9).length >= 2, 'the first ones come soon');
  const needs = [...new Set(all.map((q) => q.need))].sort((a, b) => a - b); for (let i = 1; i < needs.length; i++) assert.ok(needs[i] - needs[i - 1] <= 20, `a long way from ${needs[i - 1]} to ${needs[i]}`);
});
