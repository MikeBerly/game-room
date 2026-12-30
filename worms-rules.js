/*
 * worms-rules.js — what a worm puzzle is and what worms may do. No drawing and no saving: worms-board.js draws
 * it, worms-solve.js solves it, and both games (🪱 Wiggly Worms, 🧠 Worm Genius) and the puzzle maker use it.
 *
 * A level: {
 *   w, h                    the size; squares are numbered along the rows: y * w + x
 *   floor: [true | false]   false where there's no ground (outside the shape, or a rock)
 *   rocks: [square]         which of those are drawn as a rock
 *   worms: [{ color, cells: [head, …, tail] }]
 *   holes: [{ cell, color, lid }]   lid: how many worms must be home before it opens (0: open)
 *   tunnels: [[a, b]]       a worm that goes in at one mouth comes straight out of the other
 *   gate: { button, door }  the door is only open while a worm is lying on the button (or null)
 * }
 * How things stand is a list: for each worm its squares, head first, or null once it's home.
 *
 * As text (saved and shared puzzles, and the level files): five parts joined with ~
 *   rows of . floor, x no ground, o rock   ~ worms: color, head, then the way to the tail (u r d l)
 *   ~ holes: color, square, lid   ~ tunnels: two squares each   ~ button and door
 */
const SQ = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
export const DIRS = 'urdl';
export const MOST_SQUARES = 64, LONGEST = 10;

/** The squares above, right of, below and left of a square (-1: off the board). */
export const around = (c, w, h) => [c >= w ? c - w : -1, c % w < w - 1 ? c + 1 : -1, c < w * (h - 1) ? c + w : -1, c % w > 0 ? c - 1 : -1];

export function toText({ w, h, floor, rocks = [], worms, holes, tunnels = [], gate = null }) {
  const rows = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (floor[y * w + x] ? '.' : rocks.includes(y * w + x) ? 'o' : 'x')).join(''));
  const way = (cells) => cells.slice(1).map((c, i) => DIRS[around(cells[i], w, h).indexOf(c)]).join('');
  return [
    rows.join('/'),
    worms.map((v) => v.color + SQ[v.cells[0]] + way(v.cells)).join(),
    holes.map((v) => v.color + SQ[v.cell] + (v.lid || '')).join(),
    tunnels.map(([a, b]) => SQ[a] + SQ[b]).join(),
    gate ? SQ[gate.button] + SQ[gate.door] : '',
  ].join('~');
}
export function fromText(text) {
  const [ground, ws, hs, ts, g] = text.split('~');
  const rows = ground.split('/'), h = rows.length, w = rows[0].length, flat = rows.join('');
  const list = (s) => (s ? s.split(',') : []);
  return {
    w,
    h,
    floor: [...flat].map((c) => c === '.'),
    rocks: [...flat].flatMap((c, i) => (c === 'o' ? [i] : [])),
    worms: list(ws).map((s) => {
      const cells = [SQ.indexOf(s[1])];
      for (const d of s.slice(2)) cells.push(around(cells.at(-1), w, h)[DIRS.indexOf(d)]);
      return { color: +s[0], cells };
    }),
    holes: list(hs).map((s) => ({ color: +s[0], cell: SQ.indexOf(s[1]), lid: +s.slice(2) || 0 })),
    tunnels: list(ts).map((s) => [SQ.indexOf(s[0]), SQ.indexOf(s[1])]),
    gate: g ? { button: SQ.indexOf(g[0]), door: SQ.indexOf(g[1]) } : null,
  };
}

/** Nothing on top of anything else, every worm in one piece and with a hole: what's wrong, or '' if it's fine. */
export function problem(lv) {
  const { w, h, floor, worms, holes, tunnels, gate } = lv;
  if (w * h > MOST_SQUARES) return 'too big';
  const taken = [...worms.flatMap((v) => v.cells), ...holes.map((v) => v.cell), ...tunnels.flat(), ...(gate ? [gate.door] : [])];
  if (taken.some((c) => !floor[c])) return 'off the ground';
  if (new Set(taken).size !== taken.length) return 'on top of each other';
  if (gate && (!floor[gate.button] || [...holes.map((v) => v.cell), ...tunnels.flat(), gate.door].includes(gate.button))) return 'button in the way';
  for (const v of worms) {
    if (v.cells.length < 2 || v.cells.length > LONGEST) return 'worm too short or too long';
    if (v.cells.some((c, i) => i && !around(v.cells[i - 1], w, h).includes(c))) return 'worm in pieces';
    if (holes.filter((o) => o.color === v.color).length !== 1) return 'no hole for a worm';
  }
  return holes.some((o) => !worms.some((v) => v.color === o.color)) ? 'no worm for a hole' : '';
}

/**
 * What may happen on a level. twoWay: worms can also be pulled by the tail (Wiggly Worms, and Worm Genius's tangles).
 * tail(): asked when they can't, whether this once it's allowed all the same (a back-up).
 *   start()                 how things stand at the beginning
 *   step(now, i, end, c)    worm i's head (or tail) goes onto square c: { cells, home, hop }, or null if it can't.
 *                           home: it's gone into its hole; hop: the tunnel mouth it came out of
 *   ways(now, i)            every step worm i could take: [[end, square], …]
 */
export function rulesOf(lv, { twoWay = false, tail = () => false } = {}) {
  const { w, h, floor, worms, holes, gate } = lv;
  const out = new Map(lv.tunnels.flatMap(([a, b]) => [[a, b], [b, a]]));
  const holeAt = new Map(holes.map((o) => [o.cell, o])), mine = worms.map((v) => holes.find((o) => o.color === v.color));
  const near = (c) => around(c, w, h);
  const homes = (now) => now.filter((c) => !c).length;
  const inUse = (now, hole) => now.some((c, i) => c && worms[i].color === hole.color);
  const lidLeft = (now, hole) => Math.max(0, (hole.lid || 0) - homes(now));
  const pressed = (now, i, at) => now.some((c, j) => (j === i ? at : c)?.includes(gate.button));
  function onto(now, i, end, at, c) {
    if (!floor[c] || now.some((o, j) => j !== i && o?.includes(c))) return null;
    if (gate?.door === c && !pressed(now, i, at)) return null;
    // Its other end moves out of the way at the same time, so it can follow itself round.
    const stays = at.length < 3 ? at : end === 'head' ? at.slice(0, -1) : at.slice(1);
    if (stays.includes(c)) return null;
    return end === 'head' ? [c, ...at.slice(0, -1)] : [...at.slice(1), c];
  }
  function step(now, i, end, c) {
    const at = now[i];
    if (!at || c < 0 || (end === 'tail' && !twoWay && !tail()) || !near(end === 'head' ? at[0] : at.at(-1)).includes(c)) return null;
    const hole = holeAt.get(c);
    if (hole && inUse(now, hole)) return hole === mine[i] && !lidLeft(now, hole) ? { cells: null, home: true } : null;
    const one = onto(now, i, end, at, c);
    if (!one || !out.has(c)) return one && { cells: one };
    const two = onto(now, i, end, one, out.get(c));
    return two && { cells: two, hop: out.get(c) };
  }
  const ends = twoWay ? ['head', 'tail'] : ['head'];
  const ways = (now, i) => (now[i] ? ends.flatMap((end) => near(end === 'head' ? now[i][0] : now[i].at(-1)).filter((c) => step(now, i, end, c)).map((c) => [end, c])) : []);
  return { start: () => worms.map((v) => v.cells.slice()), step, ways, near, homes, inUse, lidLeft, holeOf: (i) => mine[i], open: (now) => !!gate && pressed(now, -1), out, twoWay };
}

/** The same level turned a quarter at a time (0–3) and mirrored (+4): looks new, plays the same. */
export function turned(lv, how) {
  let { w, h } = lv;
  const at = new Array(w * h);
  const flip = how >= 4, quarters = how % 4;
  const W = quarters % 2 ? h : w, H = quarters % 2 ? w : h;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let [a, b] = [flip ? w - 1 - x : x, y];
      if (quarters === 1) [a, b] = [h - 1 - b, a];
      else if (quarters === 2) [a, b] = [w - 1 - a, h - 1 - b];
      else if (quarters === 3) [a, b] = [b, w - 1 - a];
      at[y * w + x] = b * W + a;
    }
  const floor = [];
  lv.floor.forEach((f, c) => (floor[at[c]] = f));
  return {
    ...lv,
    w: W,
    h: H,
    floor,
    rocks: lv.rocks.map((c) => at[c]),
    worms: lv.worms.map((v) => ({ ...v, cells: v.cells.map((c) => at[c]) })),
    holes: lv.holes.map((o) => ({ ...o, cell: at[o.cell] })),
    tunnels: lv.tunnels.map((t) => t.map((c) => at[c])),
    gate: lv.gate && { button: at[lv.gate.button], door: at[lv.gate.door] },
  };
}
