/*
 * wobble3-cross.js — a bridge with everybody on it, on the screen and under the fingers: shows what the rules say
 * (wobble3-sim.js), and turns touches into what a player does. Used by Get everybody across and by playing together.
 *
 *   const c = new Crossing(G, level, { players: [kid] or [left, right], ev(name, …), may(what, …), did(what, …) })
 *   c.tick(dt)                     time goes on
 *   c.down / c.move / c.up         a finger: slides a character, sends somebody, moves a weight, shoos the seagull
 *   c.glow([ids], { [weight]: hook })      shows who should go, and what should hang where
 * may(what, …) can forbid something (the other iPad's side); did(what, …) hears about it.
 */
import { Bridge, DT, HALF, LEAN, TIP, WET, SPOTS, FOLK, spotX, spotAt } from './wobble3-sim.js';
import { SURF, TOP, SEA, EDGE, STEP, SIZE } from './wobble3-stage.js';
import { raft, ring, box, heightOf, clamp, lerp } from './wobble3-looks.js';
import { MAT } from './roll3-things.js';

/** Where they wait, and where they go when they are across: [x, y] from the middle, on the right side. */
/** Where they wait: little ones in front, big ones behind them on a bench, so that you see (and can tap) everybody. */
const WAIT = [[6.05, -1.45], [7.35, -1.3], [6.6, 1.6], [7.95, 1.65]], BENCH = 0.42, HOME = [[6.35, 3.25], [7.45, 3.45], [8.5, 3.3], [6.9, 4.5], [8.0, 4.6], [9.0, 4.4], [5.9, 4.5], [9.4, 3.3]];
const LANE = { l: 0.34, r: -0.06 }, RAFT = { y: -4.35, z: SEA + 0.12 }, GOOD = '#35c27a', HM = '#ffb31f', BAD = '#ff4d6d';

export class Crossing {
  constructor(G, level, { players = [G.kid], ev = () => {}, may = () => true, did = () => {}, known = [] } = {}) {
    Object.assign(this, { G, level, players, tell: ev, may, did, fingers: new Map(), acc: 0, note: 0, creakAt: 0, went: [], show: {}, marks: {}, moved: 0, paused: false, tipped: 0, over: false, beat: 0 });
    this.known = new Set(known); // (expert bridges: whose dots are known)
    this.b = new Bridge(level, (n, ...a) => this.on(n, ...a), { two: players.length > 1 });
    const st = (this.st = G.stage()), b = this.b;
    st.scene({ place: level.place, plank: G.book.plank, hooks: b.hung.length > 0, wheels: Array.isArray(level.post) });
    st.paint = (d) => this.paint(d); st.high = 0; st.eyeX = 0;
    const n = { l: 0, r: 0 };
    for (const side of ['l', 'r']) { const l = b.folk.filter((f) => f.side === side), big = [...l].sort((x, y) => y.m - x.m || x.id - y.id).slice(0, Math.max(0, l.length - 2)); let front = 0, back = l.length === 3 ? 2.5 : 2; for (const f of l) f.slot = big.includes(f) ? back++ : front++; }
    this.bench = ['l', 'r'].map((side) => b.folk.filter((f) => f.side === side).length > 2);
    for (const f of b.folk) { const a = st.actor(`f${f.id}`, { who: f.who, m: FOLK[f.who].m, roll: f.roll, pips: this.dots(f), pack: f.pack }), [x, y, z] = this.waitAt(f); a.set(x, y, z); a.face = Math.PI + (f.side === 'l' ? -0.5 : 0.5); a.yaw = a.face; }
    b.sleep.forEach((s, i) => { const a = st.actor(`z${i}`, { who: s.who, m: s.m, pips: s.m, sit: 'sleep' }); a.ride(s.x, 0.5); });
    b.me.forEach((m, i) => { const p = players[i], a = st.actor(`me${i}`, { ...G.figure(p), m: 0, k: 0.94 }); a.ride(m.x, -0.62); });
    this.wide = Math.max(1.1, b.hung.length * 0.68 + 0.1);
    b.hung.forEach((h) => { const q = st.loadOf(h.id, { n: h.n }); this.toRaft(q, h); q.x = q.tx; q.y = q.ty; q.z = q.tz; if (h.at != null) q.hook = h.at; });
    if (b.star) st.starAt = { x: b.star.x };
    st.px = b.post(0); st.th = b.th;
    for (const a of st.actors.values()) a.move(0);
    G.meter(true);
  }
  waitAt(f) { const s = f.side === 'l' ? -1 : 1, [x, y] = f.slot === 2.5 ? [7.4, 1.6] : WAIT[f.slot % 4]; return [s * x, y, TOP + (f.slot >= 2 ? BENCH : 0)]; }
  homeAt(f) { const s = f.side === 'l' ? 1 : -1, n = this.b.folk.filter((o) => o.side === f.side && o.st === 'home' && o !== f).length, [x, y] = HOME[n % HOME.length]; return [s * x, y, TOP + STEP]; }
  toRaft(q, h) { const n = this.b.hung.length, x = (h.id - (n - 1) / 2) * 1.36; q.hook = null; q.tx = x; q.ty = RAFT.y; q.tz = RAFT.z + 0.22 + (h.n < 0 ? 0.1 : heightOf(h.n)); }
  /** What the label over somebody says: their dots, or '?' as long as nobody knows. */
  knows(f) { return !this.level.tickets || this.known.has(f.id); }
  dots(f) { return this.knows(f) ? f.m : '?'; }
  /** Now their dots are known (and those of everybody who is the same). */
  know(list) { for (const f of list) if (!this.known.has(f.id)) { this.known.add(f.id); for (const o of this.b.folk) if (o.who === f.who && o.pack == null && f.pack == null) this.known.add(o.id); } }
  me(i = 0) { return this.st.actor(`me${i}`); }
  body(f) { return this.st.actor(`f${f.id}`); }

  /* ---------- time ---------- */
  tick(dt) {
    const { b, st } = this; this.soft = 1 - Math.exp(-dt * 9);
    if (!this.paused) { this.acc = Math.min(0.12, this.acc + dt); while (this.acc >= DT) { this.acc -= DT; b.step(); } }
    // how the bridge lies: while it tips over, further than it can lean
    st.px = b.post();
    if (b.wetT > 0) { const u = WET - b.wetT, s = this.tipped; st.th = u < 0.35 ? lerp(this.th0, s * 0.6, u / 0.35) : s * 0.6 * Math.exp(-(u - 0.35) * 2.3) * Math.cos((u - 0.35) * 5.5); } else st.th = b.th;
    for (const f of b.folk) this.pose(f);
    b.me.forEach((m, i) => { const a = this.me(i); if (!(b.wetT > 0) && !a.wet && !a.jump) { a.u == null ? a.ride(m.x, -0.62) : (a.u = this.net ? a.u + (m.x - a.u) * this.soft : m.x); } a.hold = b.creaking && !b.wetT ? 1 : 0; a.wave = b.creaking ? 1 : 0; });
    for (let i = 0; i < b.sleep.length; i++) st.actor(`z${i}`).hold = 0;
    for (const h of b.hung) { const q = st.loadOf(h.id); if (q.held) continue; if (h.at != null) q.hook = h.at; else if (q.hook != null) this.toRaft(q, h); q.glow = this.show.hang && h.id in this.show.hang && h.at !== this.show.hang[h.id] ? 1 : 0; }
    this.music(); this.weather(dt); this.meter(dt);
  }
  pose(f) {
    const a = this.body(f), s = f.side === 'l' ? -1 : 1, { b, G } = this;
    a.pips = f.st === 'home' ? (this.level.tickets && G.T - f.homeT < 1.6 ? f.m : 0) : f.st === 'swim' ? 0 : this.dots(f);
    a.glow = this.show.who?.includes(f.id) && f.st === 'wait' ? 1 : 0;
    a.hold = f.st === 'on' && (f.hold && b.steep) && !f.roll ? 1 : 0;
    if (f.st === 'on') { if (a.u == null && !a.jump) a.ride(f.x, LANE[f.side]); if (a.u != null) a.u = this.net ? a.u + (f.x - a.u) * this.soft : f.x; a.face = Math.PI + (f.halt ? 0 : -s * 0.6 * -1); a.hop = 0; } else if (f.st === 'ready') { const n = b.queue.filter((i) => b.folk[i].side === f.side).indexOf(f.id); a.walk(s * (EDGE + 0.45 + Math.max(0, n) * 0.85), LANE[f.side] - 0.2, TOP); a.hop = 0.05; } else if (f.st === 'wait' && !a.jump && !a.wet) { const [x, y, z] = this.waitAt(f); a.walk(x, y, z); a.hop = 0; a.wave = this.over ? 0 : (G.T * 0.09 + a.ph) % 1 > 0.93 ? 1 : 0; } else if (f.st === 'home') { a.dance = this.over ? 1 : G.T - (f.homeT || 0) < 1.6 ? 1 : 0; a.wave = this.over ? 1 : 0; }
  }
  /** Every step across plays a note of the tune. */
  music() {
    const { b, st, G } = this; let n = 0;
    for (const f of b.folk) { if (f.st !== 'on') { f.note = null; continue; } const k = Math.floor((f.x + HALF) / 0.9); if (f.note == null) { f.note = k; n++; continue; } if (k !== f.note) { f.note = k; n++; } }
    if (n && G.T - this.note > 0.14 && !b.creaking) { this.note = G.T; st.snd.next(0.85); }
    if (b.creaking && G.T > this.creakAt) { const u = b.bad / (b.hold ?? TIP); this.creakAt = G.T + lerp(0.5, 0.2, u); st.snd.play('creak', u); st.shake = Math.max(st.shake, 0.12 + u * 0.35); }
  }
  weather(dt) {
    const { b, st, G } = this, w = b.wind(), k = 1 - Math.exp(-dt * 4);
    if (w) {
      const c = (st.cloud ||= { x: 10 * w.dir, z: 3.6, puff: 0, k: 1.05 }), on = w.soon != null || w.k > 0;
      if (on) { if (Math.sign(c.x) !== w.dir && Math.abs(c.x) > 8) c.x = w.dir * 10; c.x += (w.dir * 4.2 - c.x) * k; c.puff += ((w.soon != null ? 1.4 - w.soon * 0.4 : 0.3) - c.puff) * k * 1.6; } else { c.x += ((c.x < 0 ? -10.5 : 10.5) - c.x) * k * 0.5; c.puff *= 1 - k; }
      if (w.soon != null && !this.breath) { this.breath = 1; st.snd.play('inhale'); this.tell('breath', w.dir); }
      if (w.k > 0) { if (this.breath) { this.breath = 0; st.snd.play('wind'); } st.blow(w.dir, w.k); } else if (w.soon == null) this.breath = 0;
    }
    const g = b.gull;
    if (g && g.st !== 'gone') {
      const q = (st.gull ||= { x: 9, y: -0.3, z: 5, fly: 1 }), [px, , pz] = st.pos(spotX(g.at), 0, 0.2), u = b.t - g.t, s = Math.sign(g.at);
      if (g.st === 'come') { const e = clamp(u / 2.6, 0, 1); q.x = lerp(s * 10, px, e) + Math.sin(e * 9) * (1 - e) * 1.2; q.z = lerp(5.2, pz, e * e) + Math.sin(e * Math.PI) * 0.7; q.fly = 1; } else if (g.st === 'sit') { q.x = px; q.z = pz; q.fly = 0; } else { q.x += s * dt * 5; q.z += dt * 4.6; q.fly = 1; }
      q.y = 0.2;
    } else st.gull = null;
    void G;
  }
  /** The bubble that shows how level it is: it goes to the high side, as real ones do. */
  meter() {
    const { b, G, st } = this, el = G.level;
    if (!el) return;
    const x = clamp(-st.th / 0.36, -1, 1), bad = b.wetT > 0 ? 0 : clamp(b.bad / (b.hold ?? TIP), 0, 1), key = `${x.toFixed(2)} ${bad.toFixed(2)} ${b.creaking}`;
    if (key === this.metered) return;
    this.metered = key; el.style.setProperty('--x', x.toFixed(3)); el.style.setProperty('--bad', bad.toFixed(2)); el.classList.toggle('bad', b.creaking); el.classList.toggle('good', Math.abs(st.th) < LEAN * 0.5);
  }

  /* ---------- what happens ---------- */
  on(name, x) {
    const { st, G } = this;
    if (!st) return; // (while it is being made)
    const S = st.snd, f = x;
    switch (name) {
      case 'ready': S.play('ready', f.m); this.body(f).flat = 1; break;
      case 'unready': S.play('back'); break;
      case 'step': { const a = this.body(f); if (f.roll) { a.ride(f.x, LANE[f.side]); S.play('roll'); } else { a.leap(...st.pos(f.x + f.dir * 0.25, 0, LANE[f.side]), { dur: 0.24, high: 0.25, then: (o) => f.st === 'on' && o.ride(f.x, LANE[f.side]) }); S.play('step', f.m); } st.dust(-f.dir * HALF, -0.4, SURF, 3 + f.m); break; }
      case 'home': {
        if (this.level.tickets) this.know([f]);
        const a = this.body(f), [hx, hy, hz] = this.homeAt(f), n = this.b.home; f.homeT = G.T + 0.8;
        a.leap(hx, hy, hz, { dur: 0.85, high: 1.3, flip: f.roll ? 0 : 1, then: (o) => { st.dust(o.x, o.y, o.z, 4); st.hearts3(o.x, o.y, o.z + 1.3, 4); } }); a.face = Math.PI + (f.side === 'l' ? 0.5 : -0.5);
        S.play('home', n); G.count(n, this.b.folk.length, f);
        this.went = [...this.went.filter((t) => G.T - t < 1.3), G.T]; if (this.went.length > 1 && !this.b.over) G.shout(`<b>${['', '', 'Two', 'Three', 'Four', 'Five', 'Six'][Math.min(6, this.went.length)]} at once!</b>`, 'gold wb3-at', 1100);
        break;
      }
      case 'back': { if (this.level.tickets) this.know([f]); const a = this.body(f); a.leap(...this.waitAt(f), { dur: 0.6, high: 0.7 }); S.play('no'); break; }
      case 'creak': S.play('creak', 0.2); break;
      case 'phew': if (x > 0.7) { S.play('phew'); } break;
      case 'hook': S.play('hook', Math.abs(x.n)); st.shake = Math.max(st.shake, 0.08); break;
      case 'unhook': S.play('unhook'); break;
      case 'stop': S.play('halt'); break;
      case 'go': S.play('tap'); break;
      case 'star': { const q = st.starAt; if (q) { q.from = st.pos(q.x, 2.1, -0.62); q.now = [...q.from]; q.got = 1; q.k = 1; st.twinkle3(...q.from, '#ffd23f', 18); S.play('star'); const t0 = st.t; const fly = () => { const u = st.t - t0; q.now[2] = q.from[2] + u * 3.4; q.k = u < 0.25 ? 1 + u * 2 : Math.max(0, 1.5 - (u - 0.25) * 2.4); if (q.k > 0) st.after(0.016, fly); else st.starAt = null; }; fly(); } break; }
      case 'gull': S.play('gull'); break;
      case 'perch': S.play('step', 2); break;
      case 'shoo': S.play('flap'); break;
      case 'splash': this.splash(x); break;
      case 'again': for (const o of this.b.folk) { const a = this.body(o); if (a.wet) { a.wet = 0; st.splashAt(a.x, a.y, 0.3); a.leap(...this.waitAt(o), { dur: 0.7, high: 1.4 }); } } this.b.me.forEach((m, i) => { const a = this.me(i); a.wet = 0; st.splashAt(a.x, a.y, 0.3); a.leap(...st.pos(m.x, 0, -0.62), { dur: 0.7, high: 1.5, then: (o) => o.ride(m.x, -0.62) }); }); break;
      case 'won': this.over = true; this.letGo(); st.party(110); S.play('won'); S.play('cheer', 1.2); this.b.me.forEach((m, i) => { const a = this.me(i); a.dance = 1; a.wave = 1; }); break;
      default:
    }
    this.tell(name, x);
  }
  splash({ side, wet, off }) {
    const { st, G } = this;
    if (this.level.tickets) this.know(wet);
    this.tipped = side; this.th0 = st.th; this.letGo(); this.show = {};
    st.snd.play('tip'); st.shake = 1;
    const dive = (a, i, home) => { a.hold = a.dance = a.wave = 0; const x = clamp(a.x + side * 0.7, -4.6, 4.6), y = -2.7 - (i % 3) * 0.55; a.leap(x, y, SEA, { dur: 0.62 + i * 0.05, high: 0.9, flip: a.roll ? 0 : -side, then: (o) => { o.wet = 1; st.splashAt(o.x, o.y, 0.6 + o.k * 0.4); if (i < 3) st.snd.play('splash', 0.8); o.speed = 4.4; o.walk(home, y, SEA); st.after(2, () => { o.speed = 3.6; }); } }); };
    this.b.me.forEach((m, i) => dive(this.me(i), i, clamp(m.home + (i ? 0.6 : -0.6), -3, 3)));
    wet.forEach((f, i) => dive(this.body(f), i + 1, -f.dir * 4.3));
    off.forEach((h) => { const q = st.loadOf(h.id); st.after(0.3, () => { st.splashAt(q.x, -3, 0.5); }); });
    G.meter(true);
  }

  /* ---------- fingers ---------- */
  /** What is under the finger: { kind: 'load' | 'folk' | 'gull', … } */
  under(px, py) {
    const { st, b } = this, U = st.unit;
    let best = null;
    const see = (o, x, y, z, r, bonus = 0) => { const [a, c] = st.spot(x, y, z), d = Math.hypot(a - px, (c - py) * 0.85) - bonus; if (d < Math.max(r * U, 34) && (!best || d < best.d)) best = { ...o, d }; };
    if (b.gull && ['come', 'sit'].includes(b.gull.st) && st.gull) see({ kind: 'gull' }, st.gull.x, st.gull.y, st.gull.z + 0.5, 1.0, 20);
    for (const h of b.hung) { const q = st.loadOf(h.id); if (h.n < 0) see({ kind: 'load', h }, q.x, q.y, q.z + (q.hook != null ? 3.1 : 1.3), 0.95, 8); else see({ kind: 'load', h }, q.x, q.y, q.z - heightOf(h.n) * 0.6, 0.8, 8); }
    for (const f of b.folk) { const a = this.body(f); if (f.st === 'swim') continue; see({ kind: 'folk', f }, a.x, a.y, a.z + (f.roll ? 0.45 : 0.75 * a.k), 0.62 * Math.max(0.85, a.k)); }
    return best;
  }
  whose(x) { return this.b.me.length > 1 ? (x < 0 ? 0 : 1) : 0; }
  down(id, px, py) {
    if (this.over || this.paused) return;
    const { st, b } = this, o = this.under(px, py), [x] = st.at(px, py, -0.62), F = { px, py, x0: px, y0: py, t: st.t, o };
    this.fingers.set(id, F);
    if (b.wetT > 0) { F.kind = 'none'; return; }
    if (o?.kind === 'gull') { F.kind = 'none'; if (this.may('shoo')) { b.shoo(); this.did('shoo'); } return; }
    if (o?.kind === 'load' && ![...this.fingers.values()].some((q) => q.h === o.h) && this.may('hang', o.h)) {
      F.kind = 'load'; F.h = o.h; F.was = o.h.at; const q = st.loadOf(o.h.id); q.held = true; q.hook = null; st.snd.play('pick');
      if (o.h.at != null) { b.hang(o.h.id, null); }
      this.drag(F); return;
    }
    if (o?.kind === 'folk' && o.f.st !== 'on') {
      F.kind = 'none'; const f = o.f;
      if (f.st === 'home') { const a = this.body(f); if (!a.jump) { a.leap(a.x, a.y, a.z, { dur: 0.5, high: 0.6 }); st.snd.play('tap'); st.hearts3(a.x, a.y, a.z + 1.3, 3); } return; }
      if (!this.may('send', f)) return;
      if (f.st === 'wait') { b.send(f.id); this.did('send', f); } else if (f.st === 'ready') { b.unsend(f.id); this.did('unsend', f); }
      return;
    }
    // anywhere else: my character walks there
    const who = this.whose(x);
    if (!this.may('walk', who) || Math.abs(x) > HALF + 3.4) { F.kind = 'none'; return; }
    F.kind = 'me'; F.who = who; F.back = b.me[who].to; b.walk(x, who); this.did('walk', who);
  }
  move(id, px, py) {
    const F = this.fingers.get(id);
    if (!F) return;
    F.px = px; F.py = py;
    if (F.kind === 'me' && !(this.b.wetT > 0)) { const [x] = this.st.at(px, py, -0.62); if (Math.abs(px - F.x0) > 12) this.moved++; this.b.walk(x, F.who); this.did('walk', F.who); } else if (F.kind === 'load') this.drag(F);
  }
  up(id) {
    const F = this.fingers.get(id), { b, st } = this;
    if (!F) return;
    this.fingers.delete(id);
    if (F.kind === 'me' && F.o?.kind === 'folk' && F.o.f.st === 'on' && st.t - F.t < 0.3 && Math.hypot(F.px - F.x0, F.py - F.y0) < 14 && this.may('halt', F.o.f)) { b.walk(F.back, F.who); if (b.halt(F.o.f.id)) this.did('halt', F.o.f); this.did('walk', F.who); } // (a tap on somebody who is walking)
    if (F.kind === 'load') this.drop(F);
  }
  /** The free hook nearest to the finger, if it is near the bridge. */
  hookFor(F) {
    const { st, b } = this, [x, z] = st.at(F.px, F.py - st.unit * 0.35, -1.16);
    if (z < SEA + 0.75 || z > SURF + 3.4 || Math.abs(x) > 5.7) return null;
    const free = SPOTS.filter((i) => !b.hung.some((h) => h.at === i && h !== F.h)), s = spotAt(x);
    return free.sort((a, c) => Math.abs(a - s) - Math.abs(c - s) || Math.abs(spotX(a) - x) - Math.abs(spotX(c) - x))[0] ?? null;
  }
  drag(F) {
    const { st, b } = this, q = st.loadOf(F.h.id), [x, z] = st.at(F.px, F.py - st.unit * 0.45, -1.9);
    q.tx = x; q.ty = -1.9; q.tz = z + (F.h.n < 0 ? -0.9 : heightOf(F.h.n) * 0.5);
    const i = this.hookFor(F); F.spot = i;
    if (i != null) { const a = b.rest(F.h.n * (spotX(i) - b.post())), k = Math.abs(a) / LEAN; st.aim = { a, c: k < 0.62 ? GOOD : k <= 1 ? HM : BAD }; } else st.aim = null;
  }
  drop(F) {
    const { st, b } = this, q = st.loadOf(F.h.id), tap = st.t - F.t < 0.25 && Math.hypot(F.px - F.x0, F.py - F.y0) < 12;
    q.held = false; st.aim = null;
    const i = tap ? null : F.spot;
    if (i != null && b.hang(F.h.id, i)) { q.hook = i; q.w += 3; } else { this.toRaft(q, F.h); if (tap && F.was == null) { q.w += 5; this.tell('tapLoad', F.h); } }
    this.did('hang', F.h);
  }
  letGo() { for (const F of this.fingers.values()) if (F.kind === 'load') { const q = this.st.loadOf(F.h.id); q.held = false; this.toRaft(q, F.h); } this.fingers.clear(); this.st.aim = null; }

  /* ---------- help ---------- */
  /** Not this one now: they only hop. */
  nope(f) { const a = this.body(f); if (a) a.hop = 0.35; this.G.play('tap'); }
  glow(who = null, hang = null) { this.show = { who, hang }; }
  paint(d) {
    const { st, b, show } = this;
    this.bench.forEach((on, i) => on && d.model(st.pose((i ? 1 : -1) * 7.35, 1.65, TOP), BENCHES));
    if (b.hung.length) d.model(st.pose(0, RAFT.y, RAFT.z + Math.sin(st.t * 1.3) * 0.03, Math.sin(st.t * 0.9) * 0.012), raft(this.wide));
    const mark = (i, c) => { const [x, y, z] = st.hookAt(i); d.model(st.pose(x, y - 0.06, z + 0.06), [ring(0, 0, 0, 0.3 + 0.05 * Math.sin(st.t * 7), c, 0.5, MAT.glow, [0, Math.PI / 2])], 1, 0.6); };
    for (const F of this.fingers.values()) if (F.kind === 'load' && F.spot != null) mark(F.spot, st.aim?.c || GOOD);
    if (show.hang) for (const [id, i] of Object.entries(show.hang)) if (i != null && b.hung[id].at !== i) mark(i, '#ffd23f');
    if (this.arrows) b.me.forEach((m, i) => { const [x, , z] = st.pos(m.x, 0.16, -1.2), u = 0.12 * Math.sin(st.t * 5); void i; for (const s of [-1, 1]) d.model(st.pose(x + s * (0.95 + u), -1.25, z - s * 0.95 * Math.sin(st.th), st.th), ARROWS[s]); });
  }
}
const BENCHES = [box(0, 0, BENCH - 0.07, 1.62, 0.62, 0.07, '#d9a05b', MAT.wood), ...[-1.3, 0, 1.3].map((x) => box(x, 0, (BENCH - 0.14) / 2, 0.1, 0.5, (BENCH - 0.14) / 2, '#a8703a', MAT.wood))];
const ARROWS = Object.fromEntries([-1, 1].map((s) => [s, [box(0, 0, 0, 0.17, 0.05, 0.075, '#ffffff', MAT.glow), { m: 'cone', p: [s * 0.3, 0, 0], s: [0.2, 0.06, 0.17], c: '#ffffff', mat: MAT.glow, turn: [1, (s * Math.PI) / 2] }]]));
export { SIZE, FOLK };
