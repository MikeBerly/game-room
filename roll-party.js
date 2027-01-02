/*
 * roll-party.js — the rules of Roll together (roll.js) that need no screen: fair starts, the cup, and hearts on the Forever Road.
 *
 *   headStarts(ids, pace, par) → { id: seconds to wait }   the slowest goes first and the others follow, so that all get home at about the same time.
 *        pace: { id: how long they take, as a part of par }, par: a good time for this track. Somebody nobody knows yet goes with the middle of the rest
 *   learn(pace, time, par)     a pace after one more finish: half what it was, half how it went just now
 *   firstPace(best, parOf)     from the best times somebody has (who usually rolls a bit slower than their best)
 *   cupRaces(picks, ids, pool, seed) → the races of a cup: what everybody picked, mixed up, and surprises from the pool (at least three races)
 *   racePoints(ids, done, coinsOf) → { id: { pts, place, star } }   5, 3, 2, 1 for getting home first, second…; one more (star) for the most coins
 *   standings(ids, pts) → [{ id, pts, place }]      the same points, the same place
 *   heartsLeft(players, stretch, lost)   the team's hearts: three and one each, one more for every new world, less what falls cost
 */
import { seeded } from './roll3-road.js';

export const MOST_WAIT = 45;
export function headStarts(ids, pace, par) {
  const known = ids.filter((id) => pace[id] > 0), mid = known.reduce((n, id) => n + pace[id], 0) / (known.length || 1), t = (id) => (pace[id] > 0 ? pace[id] : mid) * par;
  if (!known.length || ids.length < 2) return Object.fromEntries(ids.map((id) => [id, 0]));
  const slow = Math.max(...ids.map(t));
  return Object.fromEntries(ids.map((id) => { const s = Math.round((slow - t(id)) * 0.9); return [id, s < 2 ? 0 : Math.min(MOST_WAIT, s)]; }));
}
const sane = (r) => Math.round(Math.max(0.6, Math.min(6, r)) * 100) / 100;
export const learn = (pace, time, par) => (time > 0 && par > 0 ? sane(pace > 0 ? (pace + sane(time / par)) / 2 : time / par) : pace);
export function firstPace(best, parOf) {
  const r = Object.entries(best || {}).map(([id, t]) => t / parOf(id)).filter((x) => x > 0 && Number.isFinite(x)).sort((a, b) => a - b);
  return r.length ? sane(r[r.length >> 1] * 1.2) : 0;
}

const mixed = (l, r) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function cupRaces(picks, ids, pool, seed) {
  const r = seeded(seed % 99991), out = mixed(ids.filter((id) => picks[id]).map((id) => picks[id]), r), same = new Set(out.map((q) => JSON.stringify(q)));
  for (const q of mixed(pool, r)) { if (out.length >= Math.max(3, ids.length)) break; if (!same.has(JSON.stringify(q))) out.push(q); }
  return out;
}
const PTS = [5, 3, 2, 1];
const when = (d) => d.w ?? d.t;
export function racePoints(ids, done, coinsOf) {
  const home = ids.filter((id) => done[id]).sort((a, b) => when(done[a]) - when(done[b])), most = Math.max(0, ...ids.map(coinsOf)), rich = ids.filter((id) => most && coinsOf(id) === most);
  return Object.fromEntries(ids.map((id) => { const place = home.indexOf(id), star = rich.length < ids.length && rich.includes(id); return [id, { place, star, pts: (place < 0 ? 0 : PTS[place] || 1) + (star ? 1 : 0) }]; }));
}
export function standings(ids, pts) {
  const l = ids.map((id) => ({ id, pts: pts[id] || 0 })).sort((a, b) => b.pts - a.pts);
  return l.map((q) => ({ ...q, place: l.findIndex((o) => o.pts === q.pts) }));
}
export const heartsLeft = (players, stretch, lost) => 3 + players + stretch - Object.values(lost || {}).reduce((n, v) => n + (v || 0), 0);
