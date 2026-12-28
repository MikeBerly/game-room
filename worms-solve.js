/*
 * worms-solve.js — works out worm puzzles: the fewest moves (one move = dragging one worm as far as you like).
 * The games use it for hints and to notice when there's no way left, the maker to check a new puzzle, and
 * tools/worm-finder.mjs to find good levels.
 *
 *   solve(level, options)           the answer, straight away
 *   solveSoon(level, options, cb)   the same in small slices, so the game stays smooth; returns a stop function
 * The answer: { moves, parks, plan, looked }   parks: moves that aren't a worm going home
 *             { stuck: true, looked }           there's no way
 *             null                              gave up (looked at `cap` positions, or took over `ms`)
 * plan: [{ worm, home, way: [[end, square], …] }]
 * options: twoWay, now (how things stand; from the start if left out), cap, ms
 *
 * It looks at positions in order of how many moves they take, each position once. Without a gate a worm that can
 * go home always should (it only leaves more room), so it does so at once; with a gate, a worm on the button may
 * have to wait, so going home is a move like any other.
 *
 * A worm is packed into two numbers, 6 bits a square: the 5 squares from the head in one, the next 5 in the other.
 */
import { around } from './worms-rules.js';

const FLOOD = 1 << 13; // most places one worm is looked at in one position

/** The search itself: hands back control (yields) every so often. edge(from, to, worm, home) hears every move, for worms-rate.js. */
export function* search(lv, { twoWay = false, now = null, cap = 30000, edge = null } = {}) {
  const n = lv.worms.length, N = lv.w * lv.h, begin = now || lv.worms.map((v) => v.cells);
  const len = lv.worms.map((v) => v.cells.length), group = lv.worms.map((v) => lv.holes.findIndex((o) => o.color === v.color));
  const hole = group.map((g) => lv.holes[g].cell), lid = group.map((g) => lv.holes[g].lid || 0);
  const loMask = len.map((L) => (L >= 5 ? 0x3fffffff : (1 << (6 * L)) - 1)), hiMask = len.map((L) => (L > 5 ? (1 << (6 * (L - 5))) - 1 : 0));
  const next = new Int8Array(N * 4).fill(-1), hop = new Int8Array(64).fill(-1);
  for (let c = 0; c < N; c++) around(c, lv.w, lv.h).forEach((d, k) => d >= 0 && lv.floor[d] && (next[c * 4 + k] = d));
  for (const [a, b] of lv.tunnels || []) (hop[a] = b), (hop[b] = a);
  const button = lv.gate ? lv.gate.button : -1, door = lv.gate ? lv.gate.door : -1, eager = !lv.gate;

  // Positions, one after another in one long list: two numbers a worm (0, 0 when it's home).
  const size = n * 2, pos = new Int32Array((cap + 1) * size), from = new Int32Array(cap + 1), who = new Int8Array(cap + 1), how = new Int32Array((cap + 1) * 2);
  let bits = 12;
  while (1 << bits < cap * 3) bits++;
  const table = new Int32Array(1 << bits), quick = new Map();
  let count = 0;
  const tmp = new Int32Array(size);

  const pack = (cells) => {
    let lo = 0, hi = 0;
    cells.forEach((c, i) => (i < 5 ? (lo |= c << (6 * i)) : (hi |= c << (6 * (i - 5)))));
    return [lo, hi];
  };
  const cellAt = (lo, hi, k) => (k < 5 ? (lo >>> (6 * k)) & 63 : (hi >>> (6 * (k - 5))) & 63);

  /* ---------- everywhere one worm can go while the others stay still ---------- */
  const qLo = new Int32Array(FLOOD), qHi = new Int32Array(FLOOD), qFrom = new Int32Array(FLOOD), qMove = new Int32Array(FLOOD);
  const fLo = new Int32Array(FLOOD * 2), fHi = new Int32Array(FLOOD * 2), fMark = new Int32Array(FLOOD * 2);
  let mark = 0, found = 0, exitFrom = -1, exitMove = 0, tooBig = false;
  function add(lo, hi, prev, move) {
    let s = (Math.imul(lo ^ (lo >>> 15), 0x2c1b3c6d) ^ Math.imul(hi + 0x9e37, 0x297a2d39)) >>> 0;
    for (s = (s ^ (s >>> 13)) & (FLOOD * 2 - 1); fMark[s] === mark; s = (s + 1) & (FLOOD * 2 - 1)) if (fLo[s] === lo && fHi[s] === hi) return;
    if (found === FLOOD) return void (tooBig = true);
    fMark[s] = mark;
    fLo[s] = lo;
    fHi[s] = hi;
    qLo[found] = lo;
    qHi[found] = hi;
    qFrom[found] = prev;
    qMove[found++] = move;
  }
  // a: the position. Leaves the places in q…, and in exitFrom the one it can go home from (or -1).
  function flood(a, at, i, stopAtHome, goalLo = 0, goalHi = 0) {
    let wallLo = 0, wallHi = 0, gone = 0, press = false;
    for (let j = 0; j < n; j++) {
      const lo = a[at + j * 2], hi = a[at + j * 2 + 1];
      if (!lo && !hi) {
        gone++;
        continue;
      }
      const o = hole[j];
      if (o < 32) wallLo |= 1 << o;
      else wallHi |= 1 << (o - 32);
      if (j === i) continue;
      for (let k = 0; k < len[j]; k++) {
        const c = cellAt(lo, hi, k);
        if (c === button) press = true;
        if (c < 32) wallLo |= 1 << c;
        else wallHi |= 1 << (c - 32);
      }
    }
    const L = len[i], exit = gone >= lid[i] ? hole[i] : -1, lm = loMask[i], hm = hiMask[i];
    mark++;
    found = 0;
    exitFrom = -1;
    add(a[at + i * 2], a[at + i * 2 + 1], -1, 0);
    for (let q = 0; q < found; q++) {
      const lo = qLo[q], hi = qHi[q];
      if (lo === goalLo && hi === goalHi) return q;
      let ownLo = 0, ownHi = 0, mine = press;
      for (let k = 0; k < L; k++) {
        const c = cellAt(lo, hi, k);
        if (c === button) mine = true;
        if (c < 32) ownLo |= 1 << c;
        else ownHi |= 1 << (c - 32);
      }
      for (let end = 0; end < (twoWay ? 2 : 1); end++) {
        const tip = end ? cellAt(lo, hi, L - 1) : lo & 63, last = end ? lo & 63 : cellAt(lo, hi, L - 1);
        let stayLo = ownLo, stayHi = ownHi;
        if (L > 2) {
          if (last < 32) stayLo &= ~(1 << last);
          else stayHi &= ~(1 << (last - 32));
        }
        for (let k = 0; k < 4; k++) {
          const c = next[tip * 4 + k];
          if (c < 0) continue;
          if (c === exit) {
            if (exitFrom < 0) {
              exitFrom = q;
              exitMove = end * 64 + c;
              if (stopAtHome) return -1;
            }
            continue;
          }
          if (c < 32 ? ((wallLo | stayLo) >>> c) & 1 : ((wallHi | stayHi) >>> (c - 32)) & 1) continue;
          if (c === door && !mine) continue;
          let lo2, hi2;
          if (end) {
            lo2 = (lo >>> 6) | ((hi & 63) << 24);
            hi2 = hi >>> 6;
            if (L <= 5) lo2 |= c << (6 * (L - 1));
            else hi2 |= c << (6 * (L - 6));
          } else {
            hi2 = ((hi << 6) | (lo >>> 24)) & hm;
            lo2 = ((lo << 6) | c) & lm;
          }
          const b = hop[c];
          if (b >= 0) {
            // Straight through: the other mouth must be clear too.
            if (b < 32 ? (wallLo >>> b) & 1 : (wallHi >>> (b - 32)) & 1) continue;
            let hit = false;
            for (let m = end ? 1 : 0; m < (end ? L : L - 1); m++) if (cellAt(lo2, hi2, m) === b) hit = true;
            if (hit) continue;
            if (end) {
              const l3 = (lo2 >>> 6) | ((hi2 & 63) << 24);
              hi2 >>>= 6;
              lo2 = l3;
              if (L <= 5) lo2 |= b << (6 * (L - 1));
              else hi2 |= b << (6 * (L - 6));
            } else {
              hi2 = ((hi2 << 6) | (lo2 >>> 24)) & hm;
              lo2 = ((lo2 << 6) | b) & lm;
            }
          }
          add(lo2, hi2, q, end * 64 + c);
        }
      }
    }
    return -1;
  }
  const wayTo = (q) => {
    const way = [];
    for (; q > 0; q = qFrom[q]) way.unshift([qMove[q] >= 64 ? 'tail' : 'head', qMove[q] & 63]);
    return way;
  };
  const homeWay = () => [...wayTo(exitFrom), [exitMove >= 64 ? 'tail' : 'head', exitMove & 63]];

  /* ---------- positions ---------- */
  // Sends home every worm that can go (plan: write down how).
  function settle(a, plan) {
    if (!eager) return;
    for (let i = 0; i < n; i++) {
      if (!a[i * 2] && !a[i * 2 + 1]) continue;
      flood(a, 0, i, true);
      if (exitFrom < 0) continue;
      plan?.push({ worm: i, home: true, way: homeWay() });
      a[i * 2] = a[i * 2 + 1] = 0;
      i = -1; // it may have made room for another
    }
  }
  // A worm that can be pulled by both ends is the same whichever end is called the head.
  const turnedLo = new Int32Array(n), turnedHi = new Int32Array(n);
  let h1 = 0, h2 = 0;
  function hash(a, at) {
    h1 = 0x1234567;
    h2 = 0x7654321;
    for (let i = 0; i < n; i++) {
      let lo = a[at + i * 2], hi = a[at + i * 2 + 1];
      if (twoWay && (lo || hi)) {
        let rl = 0, rh = 0;
        const L = len[i];
        for (let k = 0; k < L; k++) {
          const c = cellAt(lo, hi, L - 1 - k);
          if (k < 5) rl |= c << (6 * k);
          else rh |= c << (6 * (k - 5));
        }
        if (rh < hi || (rh === hi && rl < lo)) (lo = rl), (hi = rh);
      }
      turnedLo[i] = lo;
      turnedHi[i] = hi;
      h1 = Math.imul(h1 ^ lo, 0x5bd1e995);
      h1 = Math.imul((h1 ^ (h1 >>> 13)) + hi, 0x1b873593) ^ (h1 >>> 7);
      h2 = Math.imul(h2 ^ hi, 0x2545f491);
      h2 = Math.imul((h2 ^ (h2 >>> 15)) + lo, 0x369dea0f) ^ (h2 >>> 9);
    }
    h1 >>>= 0;
    h2 >>>= 0;
  }
  // Seen before? Two 32-bit numbers from the whole position stand for it.
  const keys = new Int32Array((cap + 1) * 2);
  const slotOf = () => {
    let s = (h1 ^ (h2 >>> 11)) & (table.length - 1);
    for (; table[s]; s = (s + 1) & (table.length - 1)) if (keys[table[s] * 2] === (h1 | 0) && keys[table[s] * 2 + 1] === (h2 | 0)) break;
    return s;
  };
  function keep(parent, worm, lo, hi) {
    hash(tmp, 0);
    const s = slotOf();
    if (table[s]) return -table[s];
    if (count === cap) return 0;
    count++;
    table[s] = count;
    keys[count * 2] = h1;
    keys[count * 2 + 1] = h2;
    pos.set(tmp, (count - 1) * size);
    from[count] = parent;
    who[count] = worm;
    how[count * 2] = lo;
    how[count * 2 + 1] = hi;
    return count;
  }
  const allHome = (a) => {
    for (let k = 0; k < size; k++) if (a[k]) return false;
    return true;
  };
  function write(last) {
    const chain = [];
    for (let k = last; k > 1; k = from[k]) chain.unshift(k);
    const plan = [];
    begin.forEach((c, i) => ([tmp[i * 2], tmp[i * 2 + 1]] = c ? pack(c) : [0, 0]));
    settle(tmp, plan);
    for (const k of chain) {
      const i = who[k], lo = how[k * 2], hi = how[k * 2 + 1];
      if (!lo && !hi) {
        flood(tmp, 0, i, true);
        plan.push({ worm: i, home: true, way: homeWay() });
      } else plan.push({ worm: i, home: false, way: wayTo(flood(tmp, 0, i, false, lo, hi)) });
      tmp[i * 2] = lo;
      tmp[i * 2 + 1] = hi;
      settle(tmp, plan);
    }
    return { moves: plan.length, parks: plan.filter((p) => !p.home).length, plan, looked: count, goal: last };
  }

  begin.forEach((c, i) => ([tmp[i * 2], tmp[i * 2 + 1]] = c ? pack(c) : [0, 0]));
  settle(tmp);
  keep(0, 0, 0, 0);
  let answer = allHome(tmp) ? 1 : 0;
  if (answer && !edge) return write(1);
  const here = new Int32Array(size), listLo = new Int32Array(FLOOD), listHi = new Int32Array(FLOOD);
  for (let k = 1; k <= count; k++) {
    if (k % 64 === 0) yield count;
    here.set(pos.subarray((k - 1) * size, k * size));
    if (allHome(here)) continue;
    for (let i = 0; i < n; i++) {
      if (!here[i * 2] && !here[i * 2 + 1]) continue;
      flood(here, 0, i, false);
      if (tooBig) return null;
      const many = found, leaves = !eager && exitFrom >= 0;
      for (let f = 1; f < many; f++) (listLo[f] = qLo[f]), (listHi[f] = qHi[f]);
      for (let f = leaves ? 0 : 1; f < many; f++) {
        const lo = f ? listLo[f] : 0, hi = f ? listHi[f] : 0; // f = 0: it goes home
        tmp.set(here);
        tmp[i * 2] = lo;
        tmp[i * 2 + 1] = hi;
        // Been here before, before anyone went home? Then no need to work that out again.
        let known = 0, key = 0;
        if (eager) {
          hash(tmp, 0);
          key = h1 * 2097152 + (h2 >>> 11);
          known = quick.get(key) || 0;
        }
        let to = known;
        if (!known) {
          settle(tmp);
          to = keep(k, i, lo, hi);
          if (!to) return null;
          if (to > 0 && !answer && allHome(tmp)) {
            answer = to;
            if (!edge) return write(to);
          }
          to = Math.abs(to);
          if (eager) quick.set(key, to);
        }
        edge?.(k, to, i, !f);
      }
    }
  }
  return answer ? write(answer) : { stuck: true, looked: count };
}

export function solve(lv, options = {}) {
  const t0 = Date.now(), run = search(lv, options);
  for (;;) {
    const { done, value } = run.next();
    if (done) return value;
    if (options.ms && Date.now() - t0 > options.ms) return null;
  }
}
/** Runs a generator in small slices, so the game stays smooth: cb gets its answer, or null after `ms`. Returns a stop function. */
export function soon(run, options, cb) {
  const t0 = Date.now();
  let timer = setTimeout(function slice() {
    const s0 = performance.now();
    while (performance.now() - s0 < 7) {
      const { done, value } = run.next();
      if (done) return cb(value);
    }
    if (options.ms && Date.now() - t0 > options.ms) return cb(null);
    timer = setTimeout(slice, 0);
  }, 0);
  return () => clearTimeout(timer);
}
export const solveSoon = (lv, options, cb) => soon(search(lv, options), options, cb);
