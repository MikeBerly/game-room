/*
 * worms-rate.js — how hard a worm puzzle feels: the yardstick Worm Genius's levels were chosen with
 * (tools/worm-finder.mjs), and what the puzzle maker shows as peppers.
 *
 * `feel` is the log2 of how many moves a casual player needs on average: someone who sends home any worm that can go,
 * otherwise moves any worm anywhere, and starts over when there's no way left. One more is twice as many moves.
 *
 *   rate(level, options)           { moves, parks, plan, looked, feel, tries, dead, first }, straight away
 *   rateSoon(level, options, cb)   the same in small slices; returns a stop function
 * dead: the share of positions with no way left; first: how many different first moves there are; tries: how many times the
 * casual player starts over before it works out.
 * options: twoWay (worms can be pulled by the tail too, so nobody gets stuck), cap, tries, seed, and
 *   blind   the player doesn't notice that there's no way left and goes on moving, as children do. Without it `feel` makes
 *           forward-only puzzles look easier than they are.
 *   foresight   on unless it's false: the player sees when one move is enough for everyone to get home. Children mostly don't,
 *           and it makes puzzles with one big knot look much easier than they are.
 * { stuck: true } when it can't be solved; null when there are too many positions (over `cap`) or it took over `ms`.
 */
import { search, soon } from './worms-solve.js';

const MOST_EDGES = 1 << 22;
const HOMING = 0.6; // with a gate: how often someone who can send a worm home does so, rather than let it wait
const wider = (a) => {
  const b = new a.constructor(a.length * 2);
  b.set(a);
  return b;
};
/** The casual player's dice: the same every time. */
export function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hands back control (yields) every so often, like search. */
export function* rating(lv, { cap = 9000, tries = 260, seed = 7, twoWay = false, blind = false, foresight = true } = {}) {
  // Every move there is, from position to position.
  let e = 0, big = false, edgesFrom = new Int32Array(1 << 14), edgesTo = new Int32Array(1 << 14), edgesWho = new Int8Array(1 << 14); // who: the worm, or -1 - the worm when it goes home
  const run = search(lv, {
    cap,
    twoWay,
    edge(a, b, i, home) {
      if (e === edgesTo.length) {
        if (e >= MOST_EDGES) return void (big = true);
        [edgesFrom, edgesTo, edgesWho] = [wider(edgesFrom), wider(edgesTo), wider(edgesWho)];
      }
      edgesFrom[e] = a;
      edgesTo[e] = b;
      edgesWho[e++] = home ? -1 - i : i;
    },
  });
  let s;
  for (;;) {
    const { done, value } = run.next();
    if (done) {
      s = value;
      break;
    }
    if (big) return null;
    yield;
  }
  if (!s || big) return null;
  if (s.stuck) return s;
  const K = s.looked, goal = s.goal;
  // by where they start…
  const first = new Int32Array(K + 2);
  for (let k = 0; k < e; k++) first[edgesFrom[k] + 1]++;
  for (let k = 1; k < K + 2; k++) first[k] += first[k - 1];
  const to = new Int32Array(e), who = new Int8Array(e), fill = first.slice();
  for (let k = 0; k < e; k++) (to[fill[edgesFrom[k]]] = edgesTo[k]), (who[fill[edgesFrom[k]]++] = edgesWho[k]);
  yield;
  // …and backwards from the end, for the positions with a way left
  const bFirst = new Int32Array(K + 2);
  for (let k = 0; k < e; k++) bFirst[edgesTo[k] + 1]++;
  for (let k = 1; k < K + 2; k++) bFirst[k] += bFirst[k - 1];
  const back = new Int32Array(e), bFill = bFirst.slice();
  for (let k = 0; k < e; k++) back[bFill[edgesTo[k]]++] = edgesFrom[k];
  const far = new Int32Array(K + 1).fill(-1), line = [goal];
  far[goal] = 0;
  for (const x of line) for (let k = bFirst[x]; k < bFirst[x + 1]; k++) if (far[back[k]] < 0) (far[back[k]] = far[x] + 1), line.push(back[k]);
  yield;
  // The casual player has a go, many times over.
  const r = dice(seed), n = lv.worms.length, starts = new Int32Array(n), counts = new Int32Array(n), most = s.moves * 4 + 8;
  let wins = 0, moves = 0, go = 0;
  for (; go < tries || (wins < 12 && go < tries * 14); go++) {
    if (go % 24 === 23) yield;
    let at = 1, last = -1;
    for (let m = 0; m < most && at !== goal; m++) {
      if (far[at] < 0 && !blind) {
        moves += 2; // a moment before noticing
        break;
      }
      counts.fill(0);
      let homeEdge = -1, homes = 0;
      for (let k = first[at]; k < first[at + 1]; k++) {
        const i = who[k];
        // Only with a gate is going home a move at all (worms-solve.js); any of those that can, by chance.
        if (i < 0) {
          if (r() * ++homes < 1) homeEdge = k;
          continue;
        }
        if (!counts[i]++) starts[i] = k;
        if (foresight && to[k] === goal) homeEdge = k;
      }
      if (homes && (to[homeEdge] === goal || r() < HOMING)) {
        at = to[homeEdge];
        last = -1;
        continue;
      }
      if (homes) homeEdge = -1;
      const can = [];
      for (let i = 0; i < n; i++) if (counts[i] && i !== last) can.push(i);
      if (!can.length && last >= 0 && counts[last]) can.push(last);
      if (!can.length) break;
      const i = can[Math.floor(r() * can.length)];
      const k = homeEdge >= 0 ? homeEdge : starts[i] + Math.floor(r() * counts[i]);
      at = to[k];
      last = who[k];
      moves++;
    }
    if (at === goal) wins++;
  }
  moves += go * n * 0.5; // sending worms home takes a moment too
  return { ...s, dead: 1 - line.length / K, feel: Math.log2(moves / Math.max(wins, 0.5)), tries: go / Math.max(wins, 0.5), first: first[2] - first[1] };
}
export function rate(lv, options) {
  const run = rating(lv, options);
  for (;;) {
    const { done, value } = run.next();
    if (done) return value;
  }
}
export const rateSoon = (lv, options, cb) => soon(rating(lv, options), options, cb);

/** The feel, or for a board with too many positions to try them all (plenty of room, so mostly easy) a guess. */
export const feelOf = ({ feel, parks }) => feel ?? 1.5 * parks;
/** How hot a puzzle is: 0 when everyone can go straight home, then 1 (easy) to 6, the last five like the groups of levels. */
export const heat = (s) => (!s.parks && feelOf(s) < 3.5 ? 0 : 1 + [5.5, 7.5, 9, 10.5, 13.2].filter((f) => feelOf(s) >= f).length);
