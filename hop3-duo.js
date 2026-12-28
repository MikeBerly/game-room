/*
 * hop3-duo.js — Fruit Hop on two iPads (or more). Everybody runs on their own iPad; the friend you see beside you is moved by
 * the helper, and what really counts (what went into the glass, bumps, hearts) comes from their iPad.
 *
 *   order   all fill the same glass: it is as many times bigger as there are players
 *   throw   one hops, the others throw: on their iPads the runner is shown where it is, and their fruit land in front of it
 *   far     as far as you can, all on the same road; whoever is out floats along until somebody gets ten in a row
 *
 * Shared record `hopparty`: { how: 'two' | 'throw', hops: who hops, here: { kidId: time },
 *   who: { kidId: their runner }, runId, startAt, kind, level, way, seed, day, n: how many players,
 *   p: { kidId: { run: runId, b: at which beat, got: [beat, fruit, number, ...], bumps, gold, hearts, out: metres or null } },
 *   toss: { kidId: [beat, fruit, number, ...] }, back: { kidId: how often somebody brought them back }, stop: the beat where the road ends }
 * Every iPad writes only its own player's part, at most once in GAP seconds, and only while somebody else is there.
 */
import { LEVELS, Order } from './hop3-orders.js';
import { FRUITS } from './hop3-fruit.js';
import { runnerById } from './hop3-runners.js';

const REC = 'hopparty', OLD = 10 * 60000, HERE = 2 * 3600e3, GAP = 0.9, BEAT = 5;
const nr = Object.fromEntries(FRUITS.map((f, i) => [f.id, i])), r1 = (v) => Math.round(v * 10) / 10;
const HOWS = { two: { em: '👫', name: 'We both hop' }, throw: { em: '🤾', name: 'Throw and hop' } };

/** An order for so many players: everything so many times. */
export function forAll(level, n) {
  if (n < 2) return level;
  const q = { ...level };
  if (level.want) q.want = Object.fromEntries(Object.entries(level.want).map(([k, v]) => [k, v * n]));
  if (level.row) q.row = level.row.repeat(n);
  if (level.any) q.any = level.any * n;
  if (level.sum) q.times = (level.times || 1) * n;
  return q;
}
/** What everybody took, put together: every iPad gets the same glass out of it. got: { kidId: [beat, fruit, number, ...] } */
export function together(level, got) {
  const l = [], o = new Order(level);
  for (const id of Object.keys(got)) for (let i = 0; i + 2 < got[id].length; i += 3) l.push({ id, b: got[id][i], f: FRUITS[got[id][i + 1]]?.id, n: got[id][i + 2] });
  l.sort((a, b) => a.b - b.b || (a.id < b.id ? -1 : 1));
  for (const q of l) { q.in = o.take(q.f, q.n).in; }
  return { glass: o.glass, list: l };
}

export function duoHop(k) {
  const { kid, others, live, esc, say, me, book, st, cur, player, begin, toMenu, menu, hear } = k;
  const all = [kid, ...others(kid)].sort((a, b) => (a.id < b.id ? -1 : 1)), person = (id) => all.find((p) => p.id === id), rest = all.filter((p) => p.id !== kid.id);
  let rec = {}, runId = null, over = false, T = 0, sentAt = -9, dirty = false, my = null, toss = [], seenToss = {}, seenGot = new Set(), backs = 0, lastB = null, rate = 1, quietAt = 0, saw = {};
  const slow = () => live.pace?.() === 'slow', send = (f) => live.update(REC, f).catch((e) => console.warn('Fruit Hop', e));
  const how = () => (rec.how === 'throw' ? 'throw' : 'two'), hopper = () => person(rec.hops) || all[0], hopping = () => how() !== 'throw' || hopper().id === kid.id;
  const here = () => rest.filter((p) => Date.now() - (rec.here?.[p.id] || 0) < HERE), playing = () => rest.filter((p) => rec.p?.[p.id]?.run === runId && runId);
  const forget = () => { runId = null; my = null; over = false; dirty = false; toss = []; seenToss = {}; seenGot = new Set(); backs = 0; lastB = null; rate = 1; saw = {}; };

  /** Everybody plays this now. */
  function choose({ kind, level = null, day = false }) {
    const next = over && how() === 'throw' ? all[(all.indexOf(hopper()) + 1) % all.length].id : hopper().id, seed = 1 + Math.floor(Math.random() * 1e6);
    live.reset(REC, { how: how(), hops: next, here: { ...(rec.here || {}), [kid.id]: Date.now() }, who: { ...(rec.who || {}), [kid.id]: book.runner }, runId: `${Date.now()}-${kid.id}`, startAt: Date.now(), kind, ...(level ? { level } : {}), way: book.way, seed, day, n: 1 + here().length, p: {}, toss: {}, back: {} }).catch((e) => console.warn('Fruit Hop', e));
  }
  function start() {
    forget();
    runId = rec.runId;
    const far = rec.kind === 'far', throws = rec.kind === 'throw', mine = player(kid), them = (p) => { const id = runnerById[rec.who?.[p.id]] ? rec.who[p.id] : null; return player(p, { away: true, ...(id && (throws || id === 'me' || id !== book.runner) ? { id } : {}) }); }; // (never two of the same side by side)
    const players = throws ? [hopping() ? mine : them(hopper())] : [mine, ...rest.filter((p) => rec.n < 2 || here().includes(p) || rec.p?.[p.id]?.run === runId).slice(0, 3).map(them)];
    my = { run: runId, b: 0, got: [], bumps: 0, gold: 0, hearts: book.way === 'help' ? null : 3, out: null };
    begin({ kind: rec.kind, level: rec.level, way: rec.way, seed: rec.seed, day: !!rec.day, n: far || throws ? 1 : rec.n || 1, players, own: book.way === 'help' ? 'help' : rec.way, hopping: hopping(), thrower: throws ? (hopping() ? rest[0] || kid : kid) : null });
    dirty = true; quietAt = T;
  }
  function heard(r) {
    const was = rec;
    rec = r || {};
    if (rec.runId && rec.runId !== runId && Date.now() - rec.startAt < OLD) return start();
    if (!rec.runId && runId) { forget(); return toMenu(); }
    if (!runId) { if (was.how !== rec.how || was.hops !== rec.hops || JSON.stringify(was.here) !== JSON.stringify(rec.here)) menu(); return undefined; }
    if (rec.runId !== runId || !cur() || !st()) return undefined;
    if (JSON.stringify(rec.p) !== JSON.stringify(was.p)) quietAt = T;
    follow();
    return undefined;
  }
  /** What the others did. */
  function follow() {
    const g = cur(), s = st(), R = g.road;
    if (g.kind !== 'far') {
      const got = Object.fromEntries(Object.entries(rec.p || {}).filter(([id, q]) => id !== kid.id && q.run === runId).map(([id, q]) => [id, q.got || []]));
      if (hopping()) got[kid.id] = my.got;
      const { glass, list } = together(g.level, got), fresh = list.filter((q) => q.id !== kid.id && !seenGot.has(`${q.id} ${q.b}`));
      for (const q of fresh) seenGot.add(`${q.id} ${q.b}`);
      if (fresh.length) hear('glass', { glass, fresh });
      if (rec.stop != null && !hopping()) R.finishAt(rec.stop);
      if (hopping()) for (const [id, l] of Object.entries(rec.toss || {})) { for (let i = seenToss[id] || 0; i + 2 < l.length; i += 3) hear('toss', { f: FRUITS[l[i + 1]].id, n: l[i + 2], b: l[i] }); seenToss[id] = l.length; }
      else { const q = rec.p?.[hopper().id]; if (q?.run === runId && q.b !== lastB) { lastB = q.b; const off = q.b + 0.4 / R.T(q.b) - s.b; rate = Math.abs(off) > 5 ? 1 : 1 + Math.max(-0.2, Math.min(0.25, off * 0.12)); if (Math.abs(off) > 5) s.runners[0].run.b = Math.max(0, q.b); } }
    }
    g.players.forEach((p, i) => {
      const q = p.away && rec.p?.[p.p.id];
      if (!q || q.run !== runId) return;
      const w = (saw[p.p.id] ||= { bumps: 0, hearts: 3 });
      if (q.bumps > w.bumps) { w.bumps = q.bumps; s.wobble(i); g.bumps = Math.max(g.bumps, g.kind === 'far' ? 0 : allBumps()); }
      if (q.gold > (w.gold || 0)) { w.gold = q.gold; g.gold = Math.max(g.gold, 1); hear('paint'); }
      if (g.kind === 'far') { if (q.hearts !== w.hearts) { w.hearts = q.hearts; p.hearts = q.hearts; hear('paint'); } if ((q.out != null) !== !!w.out) { w.out = q.out != null; hear(w.out ? 'out' : 'in', { i, m: q.out }); } }
    });
    if (g.kind === 'far' && (rec.back?.[kid.id] || 0) > backs) { backs = rec.back[kid.id]; if (my.out != null) { my.out = null; my.hearts = 1; dirty = true; hear('in', { i: 0 }); } }
  }
  const allBumps = () => (hopping() ? my.bumps : 0) + Object.entries(rec.p || {}).reduce((n, [id, q]) => n + (id !== kid.id && q.run === runId ? q.bumps || 0 : 0), 0);
  const stop = live.watch(REC, heard, (e) => console.warn('Fruit Hop', e));
  send({ here: { [kid.id]: Date.now() }, who: { [kid.id]: book.runner } });

  return {
    how, choose, hopping,
    /** Somebody else runs for me now. */
    who: () => send({ who: { [kid.id]: book.runner } }),
    get rate() { return runId ? rate : 1; },
    hows: () => `${Object.entries(HOWS).map(([id, q]) => `<button data-duo="${id}" aria-pressed="${id === how()}"><span>${q.em}</span>${q.name}</button>`).join('')}${how() === 'throw' ? `<button class="fh-mate" data-duo="hops" aria-label="${esc(hopper().name)} hops">${me(hopper())}<small>${hopper().id === kid.id ? 'I hop' : `${esc(hopper().name)} hops`}</small></button>` : here().length ? `<span class="fh-mate">${here().slice(0, 2).map((p) => me(p)).join('')}<small>is here!</small></span>` : ''}`,
    click(b) {
      const q = b.dataset.duo;
      if (!q) return false;
      const f = q === 'hops' ? { hops: all[(all.indexOf(hopper()) + 1) % all.length].id } : { how: q };
      rec = { ...rec, ...f }; send(f); menu();
      say(q === 'two' ? 'You both hop, and fill one big glass!' : hopper().id === kid.id ? 'You hop!' : `${hopper().name} hops, and you throw!`);
      return true;
    },
    /** Something happened to a runner on this iPad. */
    heard(name, a, i, b) {
      const g = cur();
      if (!runId || !my || i !== 0 || !hopping()) return;
      const run = g.players[0].run;
      if (name === 'bump' || name === 'fall') { my.bumps++; dirty = true; }
      else if (name === 'gold') { my.gold++; dirty = true; }
      else if (name === 'ten' || (name === 'place' && g.kind === 'far')) { const out = g.players.slice(1).filter((p) => p.away && rec.p?.[p.p.id]?.out != null); if (out.length) { const back = Object.fromEntries(out.map((p) => [p.p.id, (rec.back?.[p.p.id] || 0) + 1])); send({ back }); } }
      else if (name === 'over') { my.out = Math.floor(g.road.X(st().b)); dirty = true; sentAt = -9; }
      if (g.kind === 'far' && run.hearts != null && run.hearts !== my.hearts) { my.hearts = run.hearts; dirty = true; }
      void b;
    },
    /** One went into the glass here. */
    took(f, n) { if (!my) return; my.got.push(r1(st().b), nr[f], n || 0); dirty = true; },
    tossed(i, th) { toss.push(th.b, nr[th.f], th.n || 0); send({ toss: { [kid.id]: toss } }); },
    /** The road ends there (the one who hops says so). */
    ends(b) { if (runId && hopping() && playing().length) send({ stop: b }); },
    /** On the iPad of one who throws: which fruit the glass doesn't know of yet. */
    since: () => (rec.p?.[hopper().id]?.b ?? 0) - 1,
    allBumps, playing,
    alone: () => playing().length === 0,
    /** How far did the last one get? */
    farthest: () => Math.max(0, ...Object.values(rec.p || {}).filter((q) => q.run === runId && q.out != null).map((q) => q.out), my?.out || 0),
    out: () => cur().players.slice(1).filter((p) => p.away).every((p) => rec.p?.[p.p.id]?.run !== runId || rec.p[p.p.id].out != null || T - quietAt > 14),
    tick(dt, state) {
      T += dt;
      if (!runId || !my || over || state !== 'play') return;
      if (!hopping() && dirty) { dirty = false; send({ p: { [kid.id]: { run: runId } } }); return; } // (I am here, and I throw)
      if (!hopping()) return;
      const since = T - sentAt, beat = cur().kind === 'throw' ? 2.4 : BEAT;
      if ((dirty && since > (slow() ? 2 : GAP)) || (since > beat && (playing().length || since > 12))) { dirty = false; sentAt = T; my.b = r1(st().b); send({ p: { [kid.id]: { ...my } } }); }
    },
    done() { over = true; if (my && hopping() && dirty) { dirty = false; send({ p: { [kid.id]: { ...my, b: r1(st().b) } } }); } },
    leave() { const on = rec.runId; rec = { ...rec, runId: null }; forget(); if (on) send({ runId: null }); },
    stop() { stop?.(); send({ here: { [kid.id]: 0 }, ...(runId && !over && rec.runId === runId ? { runId: null } : {}) }); },
    get rec() { return rec; }, get my() { return my; }, // (for the tests)
  };
}
export { LEVELS };
