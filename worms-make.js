/*
 * worms-make.js — makes up worm boards and changes them a little at a time. tools/worm-finder.mjs uses it to search
 * for good levels, and the puzzle maker (genius-maker.js) for its magic wand.
 *
 *   const make = boardMaker(random, options)
 *   make.start(ground)   a random board on that ground (a level without worms), or null if it didn't work out
 *   make.change(level)   the same board with one thing changed, or null
 *   make.grow(level)     the same board with one more worm and its hole, or null when it's too full
 *   make.free(level)     its empty squares
 * options: count (how many worms), len [shortest, longest], giant (some worms up to LONGEST), lid, tunnel, gate
 */
import { around, LONGEST } from './worms-rules.js';

/** Squares with nothing on them. */
export function freeSquares(lv) {
  const used = new Set([...lv.worms.flatMap((v) => v.cells), ...lv.holes.map((o) => o.cell), ...lv.tunnels.flat(), ...(lv.gate ? [lv.gate.door, lv.gate.button] : [])]);
  return lv.floor.flatMap((f, c) => (f && !used.has(c) ? [c] : []));
}

export function boardMaker(r, { count: howMany, len = [3, 5], giant = false, lid = false, tunnel = false, gate = false } = {}) {
  const pick = (a) => a[Math.floor(r() * a.length)], some = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const free = freeSquares;
  // A worm drawn at random on empty squares: at least 3 long, or null.
  function snake(lv, long) {
    const left = new Set(free(lv));
    if (!left.size) return null;
    const cells = [pick([...left])];
    left.delete(cells[0]);
    while (cells.length < long) {
      const o = around(cells.at(-1), lv.w, lv.h).filter((c) => left.has(c));
      if (!o.length) break;
      cells.push(pick(o));
      left.delete(cells.at(-1));
    }
    return cells.length >= 3 ? cells : null;
  }
  const long = () => (giant && r() < 0.25 ? some(7, LONGEST) : some(...len));

  function start(ground) {
    const size = ground.floor.filter(Boolean).length;
    const lv = { ...structuredClone(ground), worms: [], holes: [], tunnels: [], gate: null };
    const count = howMany || Math.max(3, Math.min(8, Math.round(size / some(5, 7))));
    const cell = () => pick(free(lv));
    for (let k = 0; k < count; k++) {
      const c = cell();
      if (c == null) return null;
      lv.holes.push({ color: k, cell: c, lid: 0 });
    }
    if (tunnel) {
      const a = cell(), o = free(lv).filter((b) => b !== a && !around(a, lv.w, lv.h).includes(b));
      if (!o.length) return null;
      lv.tunnels = [[a, pick(o)]];
    }
    if (gate) {
      lv.gate = { door: cell(), button: -1 };
      lv.gate.button = pick(free(lv).filter((c) => c !== lv.gate.door));
      if (lv.gate.door == null || lv.gate.button == null) return null;
    }
    for (let k = 0; k < count; k++) {
      let cells = null;
      for (let t = 0; t < 12 && !cells; t++) cells = snake(lv, long());
      if (!cells) return null;
      lv.worms.push({ color: k, cells });
    }
    if (lid) for (let k = some(1, Math.min(3, count)); k > 0; k--) pick(lv.holes).lid = some(1, count - 1);
    return free(lv).length < 3 ? null : lv;
  }

  function change(old) {
    const lv = structuredClone(old), k = r();
    if (k < 0.24) {
      const c = pick(free(lv));
      if (c == null) return null;
      pick(lv.holes).cell = c;
    } else if (k < 0.55) {
      const v = pick(lv.worms);
      v.cells = [];
      v.cells = snake(lv, long());
      if (!v.cells) return null;
    } else if (k < 0.62) pick(lv.worms).cells.reverse();
    else if (k < 0.74) {
      // One square longer, or shorter, at either end.
      const v = pick(lv.worms);
      if (r() < 0.45 && v.cells.length > 3) r() < 0.5 ? v.cells.pop() : v.cells.shift();
      else {
        const f = new Set(free(lv)), atHead = r() < 0.5, o = around(atHead ? v.cells[0] : v.cells.at(-1), lv.w, lv.h).filter((c) => f.has(c));
        if (!o.length || v.cells.length >= (giant ? LONGEST : 7)) return null;
        atHead ? v.cells.unshift(pick(o)) : v.cells.push(pick(o));
      }
    } else if (k < 0.82) {
      const a = pick(lv.holes), b = pick(lv.holes);
      [a.cell, b.cell] = [b.cell, a.cell];
    } else if (lv.tunnels.length && r() < 0.6) {
      const c = pick(free(lv)), t = lv.tunnels[0], side = r() < 0.5 ? 0 : 1;
      if (c == null || around(c, lv.w, lv.h).includes(t[1 - side])) return null;
      t[side] = c;
    } else if (lv.gate && r() < 0.6) {
      const f = free(lv);
      if (!f.length) return null;
      if (r() < 0.5) lv.gate.door = pick(f);
      else lv.gate.button = pick(lv.floor.flatMap((g, c) => (g && c !== lv.gate.door && !lv.holes.some((o) => o.cell === c) && !lv.tunnels.flat().includes(c) ? [c] : [])));
    } else if (lid) {
      const o = pick(lv.holes);
      o.lid = r() < 0.35 ? 0 : some(1, lv.worms.length - 1);
      const lids = lv.holes.filter((x) => x.lid).length;
      if (!lids || lids > 3) return null;
    } else return null;
    return lv;
  }
  function grow(old) {
    const lv = structuredClone(old), color = [0, 1, 3, 2, 5, 4, 6, 7].find((k) => !lv.worms.some((v) => v.color === k));
    if (color == null || free(lv).length < 8) return null;
    lv.holes.push({ color, cell: pick(free(lv)), lid: 0 });
    const cells = snake(lv, long());
    if (!cells) return null;
    lv.worms.push({ color, cells });
    return lv;
  }
  return { start, change, grow, free };
}
