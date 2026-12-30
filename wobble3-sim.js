/*
 * wobble3-sim.js — the rules of the 3D Wobble Bridge, without a picture.
 *
 * The bridge is a real scale: it comes to rest. A small difference gives a small lean that stays; only more than it `bears`
 * makes it creak, and only after TIP seconds of creaking does it tip everybody into the water. (The first Wobble Bridge kept
 * tipping faster and faster from any difference at all, which no child could follow.)
 *
 * Animals wait on both banks. You send them; they walk across as long as the bridge isn't creaking, and hold on when it is.
 * Your own character walks where the finger is. What helps and what gets in the way:
 *   hang    weights on hooks under the bridge, as many dots as they weigh; can always be taken off and moved again
 *   lift    balloons for the same hooks: they pull up instead
 *   round things ('melon', 'ball') only get across when the bridge leans that way
 *   ice     everybody slides towards the low side        wind   blows on one side, announced
 *   sleep   somebody asleep on the bridge                gull   sits down on an end until it is shooed away (a tap)
 *   post    the middle isn't in the middle, or it moves
 * The expert bridges (wobble3-expert.js) have three more:
 *   tickets one for every trip. A trip is everybody who steps on until the first of them is across; whoever is sent later waits at
 *           the gate until the bridge is empty, and needs the next ticket. None left and somebody still waits: 'out'
 *   packs   what they carry, in the order of l and r: null for nothing, or a parcel that weighs so much more (0: it is empty)
 *   hold    how many seconds of creaking it takes until it tips
 *
 *   const b = new Bridge(level, ev)     ev(name, …) says what happened
 *   b.send(id), b.halt(id), b.walk(x, who = 0), b.hang(id, spot | null), b.shoo()
 *   b.step()                            one step of DT seconds
 *   b.rest(more)                        where the bridge would come to rest, in radians, with so much more on it
 * x goes from -HALF (left) to HALF; spots from -4 to 4, GAP apart, without 0.
 */
export const HALF = 5, GAP = 1.2, SPOTS = [-4, -3, -2, -1, 1, 2, 3, 4], DT = 1 / 60;
export const LEAN = 0.2; // from here on it creaks (radians)
export const TIP = 3; // seconds of creaking until it tips over
export const REST = 9; // so long somebody who was stopped stands there, then they walk on
export const WALK = 1.05, RUN = 3.6, WET = 2.6, ROLL = 11, SLIDE = 9, PLANK = 3, PUSH = 1.5; // (PUSH: how fast a round thing starts)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Everybody who crosses, and how heavy they are (always the same, so you get to know them). v: how fast; roll: it rolls. */
export const FOLK = {
  mouse: { m: 1 }, chick: { m: 1 }, frog: { m: 1 }, hedgehog: { m: 1 }, hamster: { m: 1 }, crab: { m: 1 }, moonmouse: { m: 1 }, egg: { m: 1 },
  lamb: { m: 2 }, piglet: { m: 2 }, fox: { m: 2 }, puppy: { m: 2 }, penguin: { m: 2 }, koala: { m: 2 }, monkey: { m: 2 }, raptor: { m: 2 }, alien: { m: 2 },
  calf: { m: 3 }, lion: { m: 3 }, tiger: { m: 3 }, seal: { m: 3 }, goat: { m: 3 }, threeeye: { m: 3 }, clubtail: { m: 3 }, reindeer: { m: 3 },
  hippo: { m: 4 }, polarbear: { m: 4 }, threehorn: { m: 4 }, robot: { m: 4 },
  elephant: { m: 5 }, plateback: { m: 5 }, whale: { m: 5 }, trex: { m: 6 }, longneck: { m: 6 },
  bunny: { m: 2, v: 1.9 }, squirrel: { m: 1, v: 1.9 }, turtle: { m: 2, v: 0.55 }, sloth: { m: 3, v: 0.55 },
  ball: { m: 1, roll: 1 }, melon: { m: 2, roll: 1 },
};
export const spotX = (i) => i * GAP;
/** How much of their weight is on the bridge: they step on front paws first, and off the same way. */
export const stepped = (x) => { const u = clamp((HALF + 0.3 - Math.abs(x)) / 1.1, 0, 1); return u * u * (3 - 2 * u); };
/** The spot nearest to a place along the bridge. */
export const spotAt = (x) => { const i = clamp(Math.round(x / GAP), -4, 4); return i || (x < 0 ? -1 : 1); };
const words = (s) => (Array.isArray(s) ? s : (s || '').split(/\s+/).filter(Boolean));

export class Bridge {
  constructor(L = {}, ev = () => {}, { two = false } = {}) {
    this.L = L; this.ev = ev; this.two = two; this.bears = L.bears || 9; this.meM = L.me ?? 2; if (L.hold) this.hold = L.hold;
    let n = 0;
    this.folk = ['l', 'r'].flatMap((side) => words(L[side]).map((who) => { const f = FOLK[who], pack = L.packs?.[n] ?? null; return { id: n++, who, m: f.m + (pack || 0), pack, v: f.v || 1, roll: f.roll || 0, side, dir: side === 'l' ? 1 : -1, st: 'wait', x: 0, vx: 0, halt: false, at: 0 }; }));
    this.me = two ? [{ x: -2.4, lo: -HALF, hi: -0.35 }, { x: 2.4, lo: 0.35, hi: HALF }] : [{ x: 0, lo: -HALF, hi: HALF }];
    for (const q of this.me) { q.to = q.home = q.x; q.v = 0; }
    this.hung = [...(L.hang || []).map((k) => ({ n: k })), ...(L.lift || []).map((k) => ({ n: -k }))].map((q, id) => ({ id, ...q, at: null, t: 0 }));
    for (const [k, i] of (L.on || [])) { const q = this.hung.find((o) => o.n === k && o.at == null); if (q) q.at = i; }
    this.sleep = (L.sleep || []).map(([who, i]) => ({ who, m: FOLK[who].m, x: spotX(i) }));
    this.star = L.star == null ? null : { x: L.star, got: 0 };
    this.queue = []; // who is about to step on
    Object.assign(this, { t: 0, th: 0, w: 0, q: 0, bad: 0, wetT: 0, wet: 0, splashes: 0, creaks: 0, creaking: false, tired: 0, over: false, gull: null, gulls: 0, extra: 0, trips: 0, trip: null, out: false });
    this.th = this.rest();
  }

  /* ---------- what pushes on it ---------- */
  /** Where the post is now. */
  post(t = this.t) { const p = this.L.post; return !p ? 0 : typeof p === 'number' ? p : p[0] * Math.sin((t / p[1]) * Math.PI * 2); }
  /** The wind now: { dir, k: how hard (0 to 1), soon: seconds until it blows, or null } */
  wind(t = this.t) {
    const W = this.L.wind;
    if (!W) return null;
    const { first = 7, every = 13, dur = 4.5, way = 'rl' } = W, i = Math.max(0, Math.floor((t - first + 3) / every)), at = first + i * every, dir = way[i % way.length] === 'r' ? 1 : -1, u = t - at;
    return { dir, k: u < 0 || u > dur ? 0 : clamp(Math.min(u / 0.6, (dur - u) / 0.6), 0, 1), soon: u < 0 && u > -3 ? -u : null, push: W.push || 6 };
  }
  /** How much more there is on the right than on the left (weight times how far from the post). */
  load() {
    const p = this.post();
    let q = -PLANK * p + this.extra;
    for (const f of this.folk) if (f.st === 'on') q += f.m * stepped(f.x) * (f.x - p);
    for (const h of this.hung) if (h.at != null) q += h.n * (spotX(h.at) - p);
    for (const s of this.sleep) q += s.m * (s.x - p);
    if (!(this.wetT > 0)) for (const m of this.me) q += this.meM * (m.x - p);
    if (this.gull?.st === 'sit') q += this.gull.m * (spotX(this.gull.at) - p);
    const w = this.wind();
    if (w?.k) q += w.dir * w.push * w.k;
    return q;
  }
  /** The lean it comes to rest at, with so much more on it. */
  rest(more = 0) { const u = (this.load() + more) / this.bears, a = Math.abs(u); return Math.sign(u) * LEAN * (a <= 1 ? a : 1 + 0.75 * (1 - Math.exp(1 - a))); }

  /* ---------- what a player can do ---------- */
  /** Somebody gets ready to step on. A second tap: no, wait. */
  send(id) {
    const f = this.folk[id];
    if (!f || this.over || this.out || f.st !== 'wait') return false;
    f.st = 'ready'; this.queue.push(id); this.ev('ready', f);
    return true;
  }
  unsend(id) { const f = this.folk[id]; if (f?.st !== 'ready') return false; f.st = 'wait'; this.queue = this.queue.filter((q) => q !== id); this.ev('unready', f); return true; }
  /** Somebody on the bridge stops, or walks on. */
  halt(id) { const f = this.folk[id]; if (f?.st !== 'on' || f.roll) return false; f.halt = !f.halt; f.since = this.t; this.ev(f.halt ? 'stop' : 'go', f); return true; }
  walk(x, who = 0) { const m = this.me[who]; if (m && !(this.wetT > 0)) m.to = clamp(x, m.lo, m.hi); }
  hang(id, at) {
    const h = this.hung[id];
    if (!h || this.wetT > 0 || h.at === at) return false;
    if (at != null && (!SPOTS.includes(at) || this.at(at))) return false; // (one on a hook)
    h.at = at; h.t = this.t; this.ev(at == null ? 'unhook' : 'hook', h);
    return true;
  }
  /** The weight that hangs on a hook. */
  at(i) { return this.hung.find((h) => h.at === i) || null; }
  shoo() { if (this.gull?.st !== 'sit' && this.gull?.st !== 'come') return false; this.gull.st = 'off'; this.gull.t = this.t; this.ev('shoo', this.gull); return true; }

  /* ---------- time ---------- */
  get left() { return this.folk.filter((f) => f.st !== 'home').length; }
  get home() { return this.folk.length - this.left; }
  get on() { return this.folk.filter((f) => f.st === 'on'); }
  get steep() { return Math.abs(this.th) > LEAN; }
  step() {
    const dt = DT, { L } = this;
    this.t += dt;
    if (this.wetT > 0) { // everybody swims back
      this.wetT -= dt; this.th *= 1 - 3 * dt; this.w = 0;
      if (this.wetT <= 0) { this.wetT = 0; for (const f of this.folk) if (f.st === 'swim') f.st = 'wait'; for (const m of this.me) m.x = m.to = m.home; this.bad = 0; this.th = this.rest() * 0.5; this.ev('again'); }
      return;
    }
    this.birds();
    // the lean
    const to = this.rest();
    this.q = this.load();
    this.w += (13 * (to - this.th) - 5.2 * this.w) * dt; this.th += this.w * dt;
    const steep = this.steep;
    // who is walking
    const slide = L.ice ? SLIDE * Math.sin(this.th) * (L.ice === true ? 1 : L.ice) : 0;
    for (const f of this.folk) {
      if (f.st !== 'on') continue;
      if (f.roll) { f.vx += (ROLL * Math.sin(this.th) - 0.35 * f.vx) * dt; f.x += f.vx * dt; }
      else { if (f.halt && !steep && this.t - (f.since || 0) > REST) { f.halt = false; this.ev('go', f); } const v = steep || f.halt ? 0 : WALK * f.v * f.dir; f.vx = v + slide; if (v && f.vx * f.dir < 0.45 * WALK) f.vx = 0.45 * WALK * f.dir; /* (uphill on ice: slow, but they get there) */ f.x += f.vx * dt; f.hold = steep; }
      const end = HALF + (f.roll ? 0.3 : 0.25);
      if (f.x * f.dir > end) { f.st = 'home'; f.at = this.t; if (this.trip) this.trip.shut = true; this.ev('home', f); } else if (f.x * f.dir < -end) { f.st = 'wait'; f.halt = false; this.ev('back', f); }
    }
    for (const m of this.me) { const was = m.x; m.x += clamp(m.to - m.x, -RUN * dt, RUN * dt); m.v = (m.x - was) / dt; }
    // a trip: until the bridge is empty again
    if (this.trip && !this.folk.some((f) => f.st === 'on')) { this.trip = null; this.ev('trip', this.trips); if (L.tickets && this.trips >= L.tickets && this.left) { this.out = true; this.queue = []; for (const f of this.folk) if (f.st === 'ready') f.st = 'wait'; this.ev('out'); } }
    // who steps on: one after another, and nobody steps on a bridge that creaks
    for (const s of ['l', 'r']) {
      const id = this.queue.find((i) => this.folk[i].side === s), f = this.folk[id];
      if (!f || (steep && !f.roll) || (L.tickets && this.trip?.shut)) continue;
      const x0 = -f.dir * (f.roll ? HALF - 0.3 : HALF);
      if (this.folk.some((o) => o.st === 'on' && o.side === s && Math.abs(o.x - x0) < 1.15)) continue;
      this.queue = this.queue.filter((i) => i !== id);
      if (!this.trip) { this.trip = { shut: false }; this.trips++; this.ev('ticket', this.trips); }
      Object.assign(f, { st: 'on', x: x0, vx: f.roll ? f.dir * PUSH : 0, halt: false, at: this.t }); this.ev('step', f);
    }
    if (this.star && !this.star.got && this.me.some((m) => Math.abs(m.x - this.star.x) < 0.42)) { this.star.got = this.t; this.ev('star'); }
    // does it hold?
    if (steep) { if (!this.creaking) { this.creaking = true; this.creaks++; this.ev('creak'); } this.bad += dt; if (this.bad >= (this.hold ?? TIP)) this.splash(); } else { if (this.creaking) { this.creaking = false; this.tired++; this.ev('phew', this.bad); } if (!this.on.length) this.tired = 0; this.bad = Math.max(0, this.bad - (2 * dt) / (1 + 0.4 * this.tired)); /* (many creaks on the way: it recovers more slowly, so that nobody hangs there for ever) */ }
    if (!this.over && !this.left && this.folk.length) { this.over = true; this.ev('won'); }
  }
  /** Everybody falls in. Nobody minds: they swim back to where they came from. */
  splash() {
    if (this.stay) { this.bad = 0.9 * TIP; return; } // (the other iPad decides)
    const side = Math.sign(this.th) || 1, wet = this.on, off = this.hung.filter((h) => h.at != null);
    this.splashes++; this.wet += Math.max(1, wet.length);
    for (const f of this.folk) { if (f.st === 'on') Object.assign(f, { st: 'swim', from: f.x, halt: false, at: this.t }); if (f.st === 'ready') f.st = 'wait'; }
    this.queue = [];
    for (const h of off) h.at = null;
    if (this.gull?.st === 'sit') { this.gull.st = 'off'; this.gull.t = this.t; }
    this.wetT = WET; this.creaking = false;
    this.ev('splash', { side, wet, off });
  }
  birds() {
    const G = this.L.gull;
    if (!G) return;
    const { first = 9, every = 17, spots = [-4, 4], m = 2, stay = 10 } = G, g = this.gull;
    if ((!g || g.st === 'gone') && this.t >= first + this.gulls * every) { this.gull = { st: 'come', at: spots[this.gulls % spots.length], m, t: this.t }; this.gulls++; this.ev('gull', this.gull); return; }
    if (g?.st === 'come' && this.t - g.t > 2.6) { g.st = 'sit'; g.t = this.t; this.ev('perch', g); } else if (g?.st === 'sit' && this.t - g.t > stay) { g.st = 'off'; g.t = this.t; } else if (g?.st === 'off' && this.t - g.t > 1.6) g.st = 'gone';
  }

  /* ---------- what it says about how it went ---------- */
  /** Stars: everybody across, nobody got wet, and the star over the bridge (expert bridges: as few trips as `best`). The crown: with all three, and it never creaked. */
  get stars() { return [true, !this.wet, this.L.tickets ? this.trips <= (this.L.best || this.L.tickets) : this.star ? !!this.star.got : true]; }
  get crown() { return this.stars.every(Boolean) && !this.creaks; }

  /* ---------- as text, for the other iPad ---------- */
  pack() {
    const r = (v) => Math.round(v * 1000) / 1000, N = { wait: 'w', ready: 'r', on: 'o', home: 'h', swim: 's' };
    return { t: r(this.t), th: r(this.th), w: r(this.w), bad: r(this.bad), wetT: r(this.wetT), n: [this.wet, this.splashes, this.creaks, this.gulls], f: this.folk.map((f) => `${N[f.st]}${f.halt ? '!' : ''}${f.st === 'on' ? `${r(f.x)},${r(f.vx)}` : ''}`), h: this.hung.map((h) => h.at ?? 0), me: this.me.map((m) => r(m.x)), star: this.star?.got ? 1 : 0 };
  }
  unpack(s, { mine = -1 } = {}) {
    const N = { w: 'wait', r: 'ready', o: 'on', h: 'home', s: 'swim' };
    if (this.wetT > 0) return; // (first everybody swims back here, too)
    if (s.wetT > 0) { if (s.wetT < 1) return; const keep = this.stay; this.stay = false; this.th = s.th || this.th; this.splash(); this.stay = keep; this.wetT = s.wetT; [this.wet, this.splashes, this.creaks, this.gulls] = s.n; return; }
    Object.assign(this, { t: s.t, th: s.th, w: s.w, bad: s.bad, wetT: s.wetT }); [this.wet, this.splashes, this.creaks, this.gulls] = s.n;
    s.f.forEach((q, i) => { const f = this.folk[i], halt = q[1] === '!', [x, vx] = q.slice(halt ? 2 : 1).split(',').map(Number), st = N[q[0]]; if (f.st === 'home' && st === 'on' && x * f.dir > 3.6) return; if (st === 'home' && f.st !== 'home') { f.at = this.t; f.st = 'home'; this.ev('home', f); } if (halt && !f.halt) f.since = s.t; f.st = st; f.halt = halt; if (st === 'on') { f.x = x; f.vx = vx; } });
    this.queue = [...this.queue.filter((i) => this.folk[i].st === 'ready'), ...this.folk.filter((f) => f.st === 'ready' && !this.queue.includes(f.id)).map((f) => f.id)];
    s.h.forEach((at, i) => { this.hung[i].at = at || null; });
    s.me.forEach((x, i) => { if (i !== mine) this.me[i].x = x; });
    if (this.star && s.star && !this.star.got) { this.star.got = this.t; this.ev('star'); }
  }
  /** The same once more, to try something out. */
  copy() {
    const o = Object.assign(Object.create(Bridge.prototype), this, { ev: () => {} });
    o.folk = this.folk.map((f) => ({ ...f })); o.me = this.me.map((m) => ({ ...m })); o.hung = this.hung.map((h) => ({ ...h })); o.queue = [...this.queue]; o.star = this.star && { ...this.star }; o.gull = this.gull && { ...this.gull }; o.trip = this.trip && { ...this.trip };
    return o;
  }
}
