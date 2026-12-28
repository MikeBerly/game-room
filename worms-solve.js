/*
 * worms-solve.js — finds the way through a Wiggly Worms level in the fewest moves (one move = dragging one
 * worm as far as you like). The game uses it for hints; the tricky levels were chosen with it.
 *
 * A worm that can go home always should: it only leaves more room. So the search is over which worms to park
 * out of the way, and where.
 */
const stepsFrom = (n) => Array.from({ length: n * n }, (_, c) => [c >= n && c - n, c % n < n - 1 && c + 1, c < n * n - n && c + n, c % n > 0 && c - 1].filter((x) => x !== false));
/** The shortest crawl that brings one end of a worm to a square, its body following as it goes; null if there's none nearby. */
export function crawlTo(cells, end, target, no, n, home) {
  const near = stepsFrom(n), head = end === 'head';
  const found = [{ cells: head ? cells : flip(cells), from: -1, move: null }], seen = new Set([found[0].cells.join()]);
  for (let i = 0; i < found.length && found.length < 700; i++) {
    const at = found[i].cells, L = at.length;
    for (const c of near[at[0]]) {
      if (c === target && (c === home || (!no.has(c) && !at.slice(0, -1).includes(c) && (L > 2 || c !== at[1])))) return [...movesTo(found, found[i]), c];
      if (no.has(c) || at.slice(0, L > 2 ? -1 : L).includes(c)) continue;
      const to = [c, ...at.slice(0, -1)], id = to.join();
      if (!seen.has(id)) seen.add(id), found.push({ cells: to, from: i, move: c });
    }
  }
  return null;
}
const flip = (a) => a.slice().reverse();

// Everywhere one worm can crawl while the rest stay still. `home` is its hole, or -1 if that's shut.
function reach(cells, no, home, near, oneWay) {
  const found = [{ cells, from: -1, move: null }];
  const seen = new Set([cells.join()]);
  for (let i = 0; i < found.length; i++) {
    const at = found[i].cells, L = at.length;
    for (const end of oneWay ? ['head'] : ['head', 'tail'])
      for (const c of near[end === 'head' ? at[0] : at[L - 1]]) {
        if (c === home) return { found, exit: { from: i, move: [end, c] } };
        if (no[c] || (at.includes(c) && (L < 3 || c !== (end === 'head' ? at[L - 1] : at[0])))) continue;
        const to = end === 'head' ? [c, ...at.slice(0, -1)] : [...at.slice(1), c], id = to.join();
        if (!seen.has(id)) seen.add(id), found.push({ cells: to, from: i, move: [end, c] });
      }
  }
  return { found, exit: null };
}
function movesTo(found, spot) {
  const way = [];
  for (; spot && spot.move != null; spot = found[spot.from]) way.unshift(spot.move);
  return way;
}

/**
 * level: { n, rocks, holes: [{ cell, color, lid }], worms: [{ color, cells }] }; gone = worms already home.
 * Returns { moves: the fewest, parks: how many of those aren't a worm going home, looked, first: { worm, way } },
 * or { stuck: true } when there's no way left, or null when it gave up (cap = places looked at, ms = time).
 */
export function solveWorms({ n, rocks, holes, worms }, { oneWay = false, gone = 0, cap = 20000, ms = Infinity } = {}) {
  const t0 = Date.now();
  const near = stepsFrom(n), holeOf = worms.map((w) => holes.find((h) => h.color === w.color));
  const rock = new Uint8Array(n * n);
  rocks.forEach((c) => (rock[c] = 1));
  const wall = (state, me) => {
    const no = rock.slice();
    state.forEach((cells, i) => {
      if (!cells) return;
      no[holeOf[i].cell] = 1;
      if (i !== me) for (const c of cells) no[c] = 1;
    });
    return no;
  };
  const look = (state, i) => {
    const home = gone + state.filter((c) => !c).length;
    return reach(state[i], wall(state, i), (holeOf[i].lid || 0) <= home ? holeOf[i].cell : -1, near, oneWay);
  };
  // Sends home every worm that can go, and remembers what the others can reach.
  function settle(state) {
    let first = null, looks;
    for (let again = true; again; ) {
      again = false;
      looks = [];
      for (let i = 0; i < state.length && !again; i++) {
        if (!state[i]) continue;
        const l = (looks[i] = look(state, i));
        if (!l.exit) continue;
        first ||= { worm: i, way: movesTo(l.found, l.exit) };
        state = state.map((c, j) => (j === i ? null : c));
        again = true;
      }
    }
    return { state, first, looks };
  }
  const idOf = (state) => state.map((c) => (!c ? '' : oneWay || c[0] < c[c.length - 1] ? c.join() : flip(c).join())).join('|');
  const start = settle(worms.map((w) => w.cells));
  if (start.state.every((c) => !c)) return { moves: worms.length, parks: 0, looked: 1, first: start.first };
  const seen = new Set([idOf(start.state)]);
  let line = [{ ...start, begin: start.first }];
  for (let parks = 1; line.length; parks++) {
    const next = [];
    for (const { state, looks, begin } of line) {
      if (Date.now() - t0 > ms) return null;
      for (let i = 0; i < state.length; i++) {
        if (!state[i]) continue;
        const { found } = looks[i];
        for (let f = 1; f < found.length; f++) {
          const moved = state.map((c, j) => (j === i ? found[f].cells : c)), id = idOf(moved);
          if (seen.has(id)) continue;
          seen.add(id);
          if (seen.size > cap) return null;
          const s = settle(moved);
          const node = { state: s.state, looks: s.looks, begin: begin || { worm: i, way: movesTo(found, found[f]) } };
          if (s.state.every((c) => !c)) return { moves: parks + worms.length, parks, looked: seen.size, first: node.begin };
          if (s.first) {
            const after = idOf(s.state);
            if (seen.has(after)) continue;
            seen.add(after);
          }
          next.push(node);
        }
      }
    }
    line = next;
  }
  return { stuck: true };
}
