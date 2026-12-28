/*
 * rescue3-duo.js — Rescue Team on two iPads (or more): one rolls the ball, the others press the buttons. Every iPad has the
 * same machines, which move by the same rules, so only two things are sent: which buttons were pressed, and what the ball
 * does that the others could not have guessed.
 *
 * Shared record `rescueteam`: { driver: kidId, m: missionId or 'surprise-<seed>-<up>', runId, startAt, helpers: { kidId: runId },
 *   ask: { buttonId: number } (how often it was pressed; on a lift with floors: which one), look: 'ball|trail', next: who rolls
 *   after this, pos: [number, where, along, aside, speed, speed it goes to, clock, flies], got: '101' (which friends),
 *   zoom: a count, honk: [count, horn], over: 1 once everybody is home }
 * Only the one who rolls writes pos, got, look and over. Every iPad writes the buttons its own player pressed.
 *
 * What it costs: a ball that keeps rolling along the way as fast as it did, or waits, costs nothing. It is sent when the
 * others would see it SLACK off from where it is, at most every GAP seconds, and only while somebody is there to see it.
 */
import { R, clamp } from './roll3-road.js';

const REC = 'rescueteam', OLD = 15 * 60000;
const GAP = 0.45, SLACK = 1.2, TOP = 9; // (TOP: how fast a ball can roll, as in roll3-sim.js)

/* ---------- where the ball is ---------- */
const deck = new Float64Array(12);
/** What it stands on: a road's number, or -1 - n on the nth machine that carries it. */
function whereOf(run) { const n = run.track.team.list.findIndex((c) => c.t.on?.(run)); return n < 0 ? run.road : -1 - n; }
/** The place `along` and `aside` there, and which way is on. */
function spot(run, where, along, aside) {
  const track = run.track;
  if (where >= 0) return (track.roads[where] || track.main).at(along, aside, R);
  const t = track.team.list[-1 - where]?.t;
  if (!t?.on) return track.main.at(run.s, 0, R);
  t.bodies[0].pose(run.clock, run, deck);
  const at = (i) => deck[i] + deck[3 + i] * aside + deck[6 + i] * along + deck[9 + i] * R;
  return { x: at(0), y: at(1), z: at(2), tx: deck[6], ty: deck[7], rx: deck[3], ry: deck[4] };
}
/** Where the ball is now, in those words; go: what the finger does. */
function placeOf(run, go) {
  const b = run.ball, where = whereOf(run), q = { where }, f = where < 0 ? spot(run, where, 0, 0) : run.track.roads[where].at(run.s);
  if (where < 0) { const dx = b.x - f.x, dy = b.y - f.y; q.along = dx * f.tx + dy * f.ty; q.aside = dx * f.rx + dy * f.ry; } else { q.along = run.s; q.aside = run.x; }
  q.v = (b.vx - b.sx) * f.tx + (b.vy - b.sy) * f.ty;
  const [x, y] = go ? run.track.team.guide(run, go.x, go.y) : [0, 0], push = Math.hypot(x, y), D = run.dir;
  q.to = push < 0.05 || go.brake ? 0 : TOP * run.pace * Math.max(0.35, Math.min(1, push)) * (((x * D[1] + y * D[0]) * f.tx + (y * D[1] - x * D[0]) * f.ty) / push);
  return q;
}
/** Where a ball is that was heard of a while ago: every iPad works it out the same way. */
export class Guess {
  constructor() { Object.assign(this, { on: false, where: 0, along: 0, aside: 0, v: 0, to: 0, held: 0 }); }
  hear([, where, along, aside, v, to]) { Object.assign(this, { on: true, where, along, aside, v, to, held: 0 }); }
  /** Rolls on for a moment. end: it may roll over the finish. */
  tick(run, dt, end = false) {
    if (!this.on) return;
    this.v += (this.to - this.v) * (1 - Math.exp(-(Math.abs(this.to) > Math.abs(this.v) || this.to * this.v < 0 ? 3 : 1.4) * dt));
    const v = this.v;
    if (Math.abs(v) < 0.04) { if (!this.to) this.v = 0; return; }
    let a = this.along + v * dt;
    if (this.where < 0) { this.along = clamp(a, -1.1, 1.1); return; }
    // not through what is shut, nor past a friend at the end of a side road
    const track = run.track, way = v < 0 ? -1 : 1, was = run.s, road = track.roads[this.where] || track.main;
    run.s = this.along;
    const h = track.team.hold(run, this.where, way);
    run.s = was;
    const past = h == null ? -9 : way * (this.along - h); // (a finger may push it a bit further than where Beep would wait: up against the barrier)
    if (past > -0.1 && past < 1.7) { a = this.along; this.held += dt; } else if (h != null && past < 0 && way * (a - h) > 0) { a = h; this.held += dt; } else this.held = 0;
    if (this.held > 0.35) this.v = this.to = 0;
    this.along = clamp(a, 0, this.where ? road.length - 1 : end ? road.length : track.finish - 0.8);
  }
  at(run) { return spot(run, this.where, this.along, this.aside); }
  /** How far off it is. */
  off(run) { const p = this.at(run); return Math.hypot(p.x - run.ball.x, p.y - run.ball.y); }
}

/* ---------- on the iPad of the one who rolls ---------- */
const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, gotOf = (run) => run.track.team.got(run).map(Number).join('');
export class Sender {
  /** send(fields): into the record. slow(): today's allowance is running low. */
  constructor({ send, slow = () => false, look = '' }) { Object.assign(this, { send, slow, look, guess: new Guess(), n: 0, T: 0, sentAt: -9, fresh: true, got: '', still: 0, calm: false, to: 0, flying: false }); }
  /** Every picture; watched: somebody is there to see it. */
  tick(run, dt, go, watched = true) {
    this.T += dt;
    const g = this.guess, slow = this.slow(), to = placeOf(run, go).to;
    g.tick(run, dt);
    // (a finger trembles: what it wants, evened out a little)
    this.to = Math.abs(to) < 0.1 || to * this.to <= 0 ? to : this.to + (to - this.to) * (1 - Math.exp(-dt * 4));
    if (!watched) { this.fresh = true; return; }
    const fly = run.mode === 'fly', got = gotOf(run), since = this.T - this.sentAt;
    if (!fly) this.flying = false;
    else if (!this.flying) { this.flying = true; return this.write(run, this.landing(run), { got }); }
    if (this.fresh || got !== this.got) { if (since > 0.2) this.write(run, fly ? this.landing(run) : { ...placeOf(run), to: this.to }, { got, ...(this.fresh ? { look: this.look } : {}) }); return; }
    const where = whereOf(run);
    if (fly || since < (where !== g.where ? 0.25 : slow ? 1.3 : GAP)) return;
    const off = g.off(run), v = Math.hypot(run.ball.vx - run.ball.sx, run.ball.vy - run.ball.sy);
    this.still = v < 0.3 ? this.still + dt : 0;
    // (when it stops, always once more where: on another iPad a gate may just have been shut when the ball went through here)
    const calm = this.still > 0.4;
    if (where !== g.where || off > (slow ? 1.7 : SLACK) || (calm && (off > 0.35 || !this.calm))) this.write(run, { ...placeOf(run), ...(calm ? { v: 0, to: 0 } : { to: this.to }) }, { got });
  }
  /** Off a trampoline: the others need to know where it comes down. */
  landing(run) {
    const n = run.track.team.list.findIndex((c) => c.t.launch && run.ride === c.t), t = run.track.team.list[n]?.t;
    return t ? { where: t.road || 0, along: t.s + t.len, aside: 0, v: 0, to: 0, flies: n + 1 } : { ...placeOf(run), to: 0 };
  }
  write(run, q, more = {}) {
    const pos = [++this.n, q.where, r2(q.along), r2(q.aside), r1(q.v), r1(q.to), r1(run.clock), q.flies || 0];
    this.guess.hear(pos);
    Object.assign(this, { sentAt: this.T, fresh: false, still: 0, calm: !pos[4] && !pos[5], got: more.got ?? this.got });
    this.send({ pos, ...more });
  }
  /** It stops here (a pause, or the iPad is put away). */
  rest(run) { if (!this.fresh && run.mode !== 'fly' && Math.abs(this.guess.v) + Math.abs(this.guess.to) > 0.3) this.write(run, { ...placeOf(run), v: 0, to: 0 }); }
}

/* ---------- on the other iPads: a real ball too, that an unseen hand rolls to where it should be ---------- */
export class Follower {
  constructor(run) { Object.assign(this, { guess: new Guess(), heard: 0, T: 0, lag: null, away: 0, flew: -9, heardAt: -9, jumps: 0, over: false }); run.watch = this; }
  /** What came in; ev: tells the game about a friend who was found. */
  hear(run, rec, ev = () => {}) {
    const p = rec.pos, first = !this.heard;
    if (rec.over) this.over = true;
    if (p && p[0] !== this.heard) {
      this.heard = p[0]; this.heardAt = this.T;
      // (some messages take longer than others: let the ball roll on for as much as this one was late)
      const lag = this.T - p[6];
      this.lag = this.lag == null || lag - this.lag > 1.5 ? lag : Math.min(this.lag + 0.02, lag);
      this.guess.hear(p);
      this.guess.tick(run, clamp(lag - this.lag, 0, 0.8), this.over);
      if (first) this.jump(run);
      else if (p[7] && run.mode !== 'fly' && this.T - this.flew > 4) run.track.team.list[p[7] - 1]?.t.launch?.(run);
    }
    [...(rec.got || '')].forEach((c, i) => { const t = run.track.team.friends[i]; if (c === '1' && t && !t.got(run)) { t.take(run); if (!first) ev('friend', t); } });
  }
  /** Every small step (Team.tick calls it). */
  pull(run, dt) {
    const b = run.ball, g = this.guess;
    this.T += dt;
    if (run.state !== 'play') return;
    if (run.mode === 'fly') { this.flew = this.T; return; }
    if (this.over) { g.where = Math.max(0, g.where); g.to = Math.max(3.5, g.to); }
    g.tick(run, dt, this.over);
    if (!g.on || (this.flew > this.heardAt && this.T - this.flew < 2.5)) return; // (it came down here before they could tell us so)
    const p = g.at(run), dx = p.x - b.x, dy = p.y - b.y, far = Math.hypot(dx, dy);
    this.away = far > 1.8 ? this.away + dt : 0;
    if (far > 7 || this.away > 1.6 || (!b.on && b.vz < -4 && run.h < -0.9)) return this.jump(run); // (or a bridge was up on this iPad and down on theirs: it never falls here)
    if (!b.on) return;
    let wx = p.tx * g.v + dx * 3.2, wy = p.ty * g.v + dy * 3.2;
    const w = Math.hypot(wx, wy), k = 1 - Math.exp(-9 * dt);
    if (w > 10.5) { wx *= 10.5 / w; wy *= 10.5 / w; }
    b.vx += (wx - b.vx + b.sx) * k; b.vy += (wy - b.vy + b.sy) * k;
  }
  /** Straight to where it should be. */
  jump(run) {
    const g = this.guess, b = run.ball, track = run.track, c = g.where < 0 ? track.team.list[-1 - g.where] : null, road = track.roads[c ? c.t.road || 0 : g.where] || track.main;
    this.away = 0;
    const bridge = (q) => q.t.road === road.n && q.m.kind === 'bridge' && q.m.open(run, 1) && g.along > q.t.s - 0.5 && g.along < q.t.s + q.t.len + 0.5, seg = road.at(g.along).seg;
    if (!c && seg.kind === 'gap' && !track.team.list.some(bridge)) g.along = g.along - seg.s0 < seg.s1 - g.along ? seg.s0 - 0.7 : seg.s1 + 0.7; // (nothing to stand on there)
    const p = g.at(run);
    this.jumps++;
    Object.assign(b, { x: p.x, y: p.y, z: p.z + 0.03, vx: p.tx * g.v, vy: p.ty * g.v, vz: 0, on: true, air: 0 });
    Object.assign(run, { road: road.n, i: road.index(c ? c.t.s + 1.8 : g.along), mode: 'roll', nearT: 0 });
  }
}

/* ---------- the buttons ---------- */
/** Which buttons were pressed here and not told yet, and what the others pressed. */
export class Asks {
  constructor(run) { Object.assign(this, { run, known: {}, mine: {}, late: {}, T: 0, sentAt: -9 }); }
  value(id) { const { run } = this; return run.D[run.track.team.flags[id]]; }
  machine(id) { return this.run.track.team.list.find((q) => q.m.id === id); }
  /** One was pressed here. */
  pressed() { for (const id in this.run.track.team.flags) if (this.value(id) !== (this.known[id] || 0)) this.mine[id] = this.T; }
  /** What to send now, or null. A row of presses goes together. */
  tick(dt, { slow = false, press = () => {} } = {}) {
    this.T += dt;
    for (const id in this.late) if (this.T - this.mine[id] >= 1.5) { const to = this.late[id]; delete this.late[id]; if (to !== this.value(id)) { this.known[id] = to; press(id, to); this.run.D[this.run.track.team.flags[id]] = to; } }
    const ids = Object.keys(this.mine).filter((id) => this.value(id) !== (this.known[id] || 0));
    if (!ids.length) return null;
    const half = (id) => { const c = this.machine(id), q = c?.m.keys(this.run)[0]; return q?.left > 0 && q.left < q.n; }; // (in the middle of a row)
    if (this.T - this.sentAt < (slow ? 1.2 : 0.3) || (ids.every(half) && this.T - Math.max(...ids.map((id) => this.mine[id])) < 0.7)) return null;
    this.sentAt = this.T;
    const ask = {};
    for (const id of ids) ask[id] = this.known[id] = this.value(id);
    return ask;
  }
  /** What the record says; press(id, key): the button is pressed here as well. quiet: only set them. */
  hear(ask = {}, press = () => {}, quiet = false) {
    const { run } = this, { flags } = run.track.team;
    for (const id in ask) {
      if (!(id in flags)) continue;
      const c = this.machine(id), floors = c?.m.kind === 'floors', to = ask[id], now = this.value(id);
      if (floors) { // two may want to go to different floors: what was pressed here just now counts first, then the record
        if (to === now) { this.known[id] = to; delete this.late[id]; continue; }
        if (!quiet && this.T - (this.mine[id] ?? -9) < 1.5) { this.late[id] = to; continue; }
        if (to === this.known[id]) continue;
      } else if (to <= now) { this.known[id] = Math.max(this.known[id] || 0, to); continue; }
      this.known[id] = to;
      if (!quiet && c) { if (floors) press(id, to); else if (c.m.kind === 'lock') press(id, c.m.n); else for (let i = now; i < to && i < now + 12; i++) press(id, 0); }
      run.D[flags[id]] = to;
    }
  }
}

/* ---------- the game ---------- */
export function duoPlay(k) {
  const { kid, others, live, esc, say, me, begin, toMenu, menu, find, st, press, ev, picks, zoom, honk } = k;
  const all = [kid, ...others(kid)], person = (id) => all.find((p) => p.id === id), first = [...all].sort((a, b) => (a.id < b.id ? -1 : 1))[0]; // (first: who rolls when nobody chose, the same on every iPad)
  let rec = {}, runId = null, run = null, ball = null, asks = null, over = false, zooms = 0, honks = 0, honkAt = -9, T = 0, stuck = 0, alone = false, told = 0, asked = 0;
  const send = (f) => live.update(REC, f).catch((e) => console.warn('Rescue Team', e)), slow = () => live.pace?.() === 'slow';
  const driver = () => person(rec.driver) || first, driving = () => driver().id === kid.id;
  const helpers = () => (runId ? Object.keys(rec.helpers || {}).filter((id) => rec.helpers[id] === runId && id !== driver().id).map(person).filter(Boolean) : []);
  /** Who rolls after this: somebody who helped just now, if nobody chose. */
  const next = () => person(rec.next) || helpers()[0] || all[(all.indexOf(driver()) + 1) % all.length] || kid;
  const forget = () => { runId = null; run = ball = asks = null; over = false; };

  /** Starts this mission on every iPad. */
  function choose(m) {
    const d = over ? next() : driver();
    live.reset(REC, { driver: d.id, m: m.surprise ? `surprise-${m.surprise}-${m.up || 6}` : m.id, runId: `${Date.now()}-${kid.id}`, startAt: Date.now() }).catch((e) => console.warn('Rescue Team', e));
  }
  function signIn() { told = Date.now(); send({ helpers: { [kid.id]: runId } }); }
  function start() {
    const m = find(rec.m);
    forget();
    runId = rec.runId;
    if (!m) return;
    alone = false; stuck = 0; asked = T; zooms = rec.zoom || 0; honks = rec.honk?.[0] || 0;
    begin(m, { say: `${m.call} ${driving() ? 'You roll the ball!' : `${driver().name} rolls the ball. You press the buttons!`}` });
    run = st().run;
    asks = new Asks(run);
    asks.hear(rec.ask, press, true);
    if (driving()) {
      const q = picks();
      ball = new Sender({ send, slow, look: `${q.ball || ''}|${q.trail || ''}` });
      if (rec.pos) { new Follower(run).hear(run, rec); run.watch = null; ball.n = rec.pos[0]; } // (back in the middle of it: go on where they were)
    } else { ball = new Follower(run); ball.hear(run, rec); wear(); signIn(); }
  }
  /** The ball and the trail of the one who rolls. */
  function wear() { if (!rec.look || !st()) return; const [b, t] = rec.look.split('|'); if (b) st().wear(b); st().trail = t; }

  function heard(r) {
    const was = rec;
    rec = r || {};
    if (rec.runId && rec.runId !== runId && Date.now() - rec.startAt < OLD && !rec.over) return start();
    if (!rec.runId && runId) { forget(); return toMenu(); }
    if (!runId) { if (was.driver !== rec.driver) menu(); return; }
    if (rec.runId !== runId || !run) return;
    if (JSON.stringify(rec.ask) !== JSON.stringify(was.ask)) { stuck = 0; alone = false; asks.hear(rec.ask, press); }
    if (driving()) { if (helpers().some((p) => was.helpers?.[p.id] !== runId)) ball.fresh = true; } else {
      if (rec.helpers?.[kid.id] !== runId && Date.now() - told > 1000) signIn();
      if (rec.look !== was.look) wear();
      ball.hear(run, rec, ev);
    }
    if ((rec.zoom || 0) > zooms) { zooms = rec.zoom; zoom(); }
    if ((rec.honk?.[0] || 0) > honks) { honks = rec.honk[0]; honk(rec.honk[1]); }
    if (rec.next !== was.next) paintNext();
  }

  const pair = (a) => `<span class="rt3-pair"><i class="rt3-does ball">${me(a)}</i>${all.filter((q) => q.id !== a.id).slice(0, 2).map((q) => `<i class="rt3-does push">${me(q)}</i>`).join('')}</span>`;
  const nextHTML = () => { const p = next(); return `${pair(p)}<b>${p.id === kid.id ? 'You roll next!' : `${esc(p.name)} rolls next!`}</b><button class="rt3-turn" data-duo="next" aria-label="Swap">🔁</button>`; };
  function paintNext() { const el = k.root()?.querySelector('.rt3-swap'); if (el) el.innerHTML = nextHTML(); }
  const stop = live.watch(REC, heard, (e) => console.warn('Rescue Team', e));

  return {
    driving, driver, choose,
    helped: () => !alone && helpers().length > 0,
    helpers: () => helpers().slice(0, 2).map((p) => me(p)).join(''),
    helperName: () => helpers()[0]?.name || 'Your friend',
    /** The buttons to choose who rolls. */
    jobs: () => all.map((p) => `<button class="rt3-job" data-duo="driver" data-id="${esc(p.id)}" aria-pressed="${p.id === driver().id}">${pair(p)}<b>${p.id === kid.id ? 'I roll' : `${esc(p.name)} rolls`}</b></button>`).join(''),
    swapped: () => `<div class="rt3-swap">${nextHTML()}</div>`,
    click(b) {
      if (b.dataset.duo === 'driver') { const p = person(b.dataset.id); rec = { ...rec, driver: p.id }; send({ driver: p.id }); menu(); say(p.id === kid.id ? 'You roll the ball!' : `${p.name} rolls the ball!`); return true; }
      if (b.dataset.duo === 'next') { const p = all[(all.indexOf(next()) + 1) % all.length]; rec = { ...rec, next: p.id }; send({ next: p.id }); paintNext(); say(p.id === kid.id ? 'You roll next!' : `${p.name} rolls next!`); return true; }
      return false;
    },
    /** Back to the menu, on every iPad. */
    leave() { const f = { runId: null, ...(over ? { driver: next().id, next: null } : {}) }, on = rec.runId; rec = { ...rec, ...f }; forget(); if (on) send(f); },
    pressed() { asks?.pressed(); },
    zoom() { zooms++; send({ zoom: zooms }); },
    honk(id) { if (T - honkAt < 2.5) return; honkAt = T; honks++; send({ honk: [honks, id] }); },
    /** Every picture. go: what the finger of the one who rolls does; need: there is a button to press for them to go on. */
    tick(dt, go, need) {
      T += dt;
      if (!run) return;
      const mine = driving(), there = helpers().length > 0, ask = (!mine || there) && asks.tick(dt, { slow: slow(), press });
      if (ask) send({ ask });
      if (mine) {
        ball.tick(run, dt, go, there);
        // the helper isn't there any more, or fell asleep: then they can press for themselves
        stuck = need ? stuck + dt : 0;
        if (stuck > 14 && !alone && there) { alone = true; say('You can press it too!'); }
      } else if (!ball.heard && T - asked > 9) { asked = T; say('Nobody is rolling the ball. Pick a rescue!'); send({ runId: null }); }
    },
    /** Everybody is home. */
    won() { over = true; if (run && driving()) ball.write(run, placeOf(run), { got: gotOf(run), over: 1 }); },
    rest() { if (run && driving() && run.state === 'play') ball.rest(run); },
    stop() { stop?.(); if (runId && rec.runId === runId && !over) send(driving() ? { runId: null } : { helpers: { [kid.id]: null } }); },
    get ball() { return ball; }, // (for the tests)
  };
}
