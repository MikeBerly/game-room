/*
 * roll-tracks.js — the tracks for Roll Along (roll.js): World 1, 2 and 3, plus the Surprise tracks
 * (made from random chunks) and the Track of the Day.
 */
/* ---------- track pieces ---------- */
// A piece is a flat polygon in the sky: { pts: [[x, y], ...], kind?, push?, gate? }. +y is forward.
export const rect = (x, y, w, h, o = {}) => ({ pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], ...o });
// Hills (World 4): a piece raised to height z, and a ramp along +y from height z0 to z1.
export const at = (piece, z) => ({ ...piece, z });
export function ramp(x, y, w, h, z0, z1, o = {}) {
  const gy = (z1 - z0) / h;
  return { ...rect(x, y, w, h, o), hz: [+(z0 - gy * y).toFixed(4), 0, +gy.toFixed(4)] };
}
export function strip(a, b, w, o = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = (-dy / L) * (w / 2), ny = (dx / L) * (w / 2);
  return { pts: [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], ...o };
}
export function disc(x, y, r, o = {}) {
  const pts = [];
  for (let i = 0; i < 12; i++) pts.push([x + r * Math.cos((i / 12) * Math.PI * 2), y + r * Math.sin((i / 12) * Math.PI * 2)]);
  return { pts, ...o };
}
/** A straight-sided path through points, with round joints where it bends. */
export function path(points, w, o = {}) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) out.push(strip(points[i], points[i + 1], w, o));
  for (let i = 1; i < points.length - 1; i++) out.push(disc(points[i][0], points[i][1], w / 2, o));
  return out;
}
/** A curved road: centre (cx, cy), radius r to the middle of the road, width w, from angle a0 to a1. */
export function arc(cx, cy, r, w, a0, a1, o = {}) {
  const n = Math.max(3, Math.ceil((Math.abs(a1 - a0) * r) / 1.1)), out = [], ri = r - w / 2, ro = r + w / 2;
  for (let i = 0; i < n; i++) {
    const s = a0 + ((a1 - a0) * i) / n, e = a0 + ((a1 - a0) * (i + 1)) / n + (a1 > a0 ? 0.004 : -0.004);
    const P = (rr, a) => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
    out.push({ pts: [P(ri, s), P(ro, s), P(ro, e), P(ri, e)], ...o });
  }
  return out;
}
/** A patch of crumbling tiles. */
export function crumble(x, y, w, h, tw, th) {
  const out = [];
  for (let j = 0; j < Math.round(h / th); j++) for (let i = 0; i < Math.round(w / tw); i++) out.push(rect(x + i * tw, y + j * th, tw, th, { kind: 'crumble' }));
  return out;
}
const mid = (cx, cy, r, a) => [+(cx + r * Math.cos(a)).toFixed(2), +(cy + r * Math.sin(a)).toFixed(2)];
export const PI = Math.PI;
/**
 * A road that follows turns: start at (x, y) heading h (PI/2 is forward), width w.
 * ops: ['s', length, opts?] straight, ['l' | 'r', radius, degrees, opts?] bend left or right.
 * Returns the pieces, plus the middle of each part (handy for stars) and where it ends.
 */
export function road(x, y, h, w, ops) {
  const pieces = [], marks = [], line = [[x, y]];
  for (const op of ops) {
    if (op[0] === 's') {
      const nx = x + Math.cos(h) * op[1], ny = y + Math.sin(h) * op[1];
      pieces.push(strip([x, y], [nx, ny], w, op[2] || {}));
      marks.push([+((x + nx) / 2).toFixed(2), +((y + ny) / 2).toFixed(2)]);
      x = nx; y = ny;
      line.push([x, y]);
    } else {
      const dir = op[0] === 'l' ? 1 : -1, r = op[1], ang = (op[2] * PI) / 180;
      const cx = x + Math.cos(h + (dir * PI) / 2) * r, cy = y + Math.sin(h + (dir * PI) / 2) * r;
      const a0 = Math.atan2(y - cy, x - cx), a1 = a0 + dir * ang;
      const o = op[3] || {};
      pieces.push(...arc(cx, cy, r, o.w || w, a0, a1, o));
      marks.push(mid(cx, cy, r, (a0 + a1) / 2));
      for (let i = 1; i <= 8; i++) line.push([cx + r * Math.cos(a0 + ((a1 - a0) * i) / 8), cy + r * Math.sin(a0 + ((a1 - a0) * i) / 8)]);
      x = cx + r * Math.cos(a1); y = cy + r * Math.sin(a1); h += dir * ang;
    }
  }
  return { pieces, marks, line, end: [+x.toFixed(2), +y.toFixed(2)] };
}
const CURVY = road(0, 8, PI / 2, 3.6, [['s', 4], ['r', 6, 90], ['l', 6, 90], ['s', 6], ['l', 6, 90], ['r', 6, 90], ['s', 6]]);
const SNAKE = road(0, 8, PI / 2, 3.4, [['s', 3], ['r', 5, 90], ['l', 4, 180], ['s', 4], ['r', 4, 180], ['s', 4, { kind: 'ice' }], ['l', 4, 180], ['s', 4, { kind: 'ice' }], ['r', 4, 90], ['s', 4]]);

/* ---------- tracks ---------- */
// World 1 pieces are [x, y, width, length]. medals: [gold, silver] seconds (bronze = finishing).
export const TRACKS = [
  { id: 'sunny', world: 1, name: 'Sunny Path', em: '🌼', about: 'Wide and easy', top: '#7fd85a', top2: '#93e46d', side: '#4e9e37', tint: '#e6f8d9', medals: [14, 20],
    pieces: [[-3,0,6,12],[-2.5,12,5,18],[-2.5,30,13,6],[4.5,36,6,20],[-6,56,16.5,6],[-6,62,6,18],[-8,80,10,11]],
    stars: [[0,8],[0,22],[4,33],[7.5,44],[7.5,52],[2,59],[-3,68],[-3,76]],
    checks: [[0,2.5],[7.5,38],[-3,64]], finish: 85 },
  { id: 'garden', world: 1, name: 'Garden Wiggle', em: '🌷', about: 'Lots of easy turns', top: '#ff9ec4', top2: '#ffb3d1', side: '#d46b98', tint: '#ffe4ef', medals: [15, 22],
    pieces: [[-3,0,6,10],[-2,10,4,10],[-2,20,12,4],[6,24,4,12],[-8,36,18,4],[-8,40,4,12],[-8,52,14,4],[2,56,4,12],[-4,68,12,10]],
    stars: [[0,15],[4,22],[8,30],[1,38],[-6,46],[-1,54],[4,61],[4,65]],
    checks: [[0,2.5],[8,26],[-6,42],[4,58]], finish: 73 },
  { id: 'zigzag', world: 1, name: 'Zigzag Bridges', em: '🌉', about: 'Skinny bridges and a speed pad', top: '#5ab8f5', top2: '#73c6fa', side: '#2f7fb8', tint: '#dcefff', medals: [12, 18],
    pieces: [[-3,0,6,10],[-1.25,10,2.5,12],[-4,22,8,6],[1.5,28,2.5,10],[-2,38,8,5],[-1.5,43,2.5,10],[-6,53,8,5],[-5,58,3,16],[-8,74,10,11]],
    boosts: [[-5,61,3,3]],
    stars: [[0,15],[2.75,33],[2,40.5],[-0.25,48],[-3.5,67],[-3.5,71]],
    checks: [[0,2.5],[0,25],[4.5,40.5],[-2,55.5]], finish: 79 },
  { id: 'speedy', world: 1, name: 'Speedy Slide', em: '🚀', about: 'Three speed pads. Zoom!', top: '#4fd1c5', top2: '#6ee0d5', side: '#2a9d93', tint: '#d9f7f4', medals: [13, 19],
    pieces: [[-3,0,6,10],[-2,10,4,30],[-2,40,10,6],[4,46,4,20],[-6,66,14,6],[-6,72,4,14],[-9,86,10,10]],
    boosts: [[-2,14,4,3],[4,50,4,3],[-6,74,4,3]],
    stars: [[0,8],[0,26],[0,34],[3,43],[6,58],[1,69],[-4,80],[-4,84]],
    checks: [[0,2.5],[6,48],[-4,70]], finish: 91 },
  { id: 'islands', world: 1, name: 'Moving Islands', em: '🏝️', about: 'Wait for the islands to line up', top: '#b48cf2', top2: '#c4a2f7', side: '#7a55bd', tint: '#efe5ff', medals: [20, 30],
    pieces: [[-3,0,6,10],[-1.5,10,3,10],[-3,26,6,6],[-1.2,32,2.4,10],[-4,42,8,5],[-1.5,53,3,8],[-5,69,10,11]],
    movers: [{ r: [-2,20,4,6], ax: 3.5, ay: 0, p: 7, ph: 0 }, { r: [-2,47,4,6], ax: 4, ay: 0, p: 8, ph: 1.5 }, { r: [-2,62,4,6], ax: 0, ay: 2.5, p: 6, ph: -1.2 }],
    stars: [[0,15],[0,30],[0,37],[2.5,44.5],[0,59],[0,66]],
    checks: [[0,2.5],[0,28],[0,44.5],[0,56]], finish: 74 },
  { id: 'tightrope', world: 1, name: 'Tightrope', em: '🎪', about: 'Super skinny. Go slow!', top: '#ff6b6b', top2: '#ff8787', side: '#c44545', tint: '#ffe3e3', medals: [14, 22],
    pieces: [[-3,0,6,8],[-0.9,8,1.8,12],[-3,20,6,4],[-0.9,24,1.8,8],[-0.9,32,6,1.8],[3.3,33.8,1.8,10],[-1,43.8,8,4],[-0.9,47.8,1.8,12],[-4,59.8,8,10]],
    stars: [[0,14],[0,28],[2.5,32.9],[4.2,39],[0,53],[0,57]],
    checks: [[0,2.5],[0,22],[3,45.8]], finish: 64.8 },
  { id: 'busy', world: 1, name: 'Busy Islands', em: '⛵', about: 'Moving islands and a long boat', top: '#7f8cff', top2: '#98a3ff', side: '#4b56c9', tint: '#e3e6ff', medals: [22, 32],
    pieces: [[-3,0,6,10],[-3,16,6,6],[-3,32,6,6],[-1.5,47,3,8],[-5,61,10,10]],
    movers: [{ r: [-2,10,4,6], ax: 3, ay: 0, p: 7, ph: 0 }, { r: [-2,22,4,10], ax: 3.5, ay: 0, p: 7, ph: 2 },
      { r: [-2,39,4,7], ax: 0, ay: 2, p: 6, ph: 0 }, { r: [-2,55,4,6], ax: 4, ay: 0, p: 8, ph: 1 }],
    stars: [[0,13],[0,19],[0,29.5],[0,35],[0,44],[0,51],[0,58]],
    checks: [[0,2.5],[0,19],[0,35],[0,51]], finish: 66 },
  { id: 'adventure', world: 1, name: 'Big Adventure', em: '🏔️', about: 'A bit of everything', top: '#ffb03b', top2: '#ffc263', side: '#c97d14', tint: '#fff0d6', pad: '#ff4f6d', medals: [20, 30],
    pieces: [[-3,0,6,10],[-1.5,10,3,10],[-1.5,20,12,4],[7.5,24,3,10],[-4,34,14.5,5],[-4,45,4,6],[-2.8,51,2.4,10],[-6,61,12,5],[2,66,3,10],[-3,76,10,10]],
    movers: [{ r: [-4,39,4,6], ax: 3, ay: 0, p: 7, ph: 0 }],
    boosts: [[7.5,25,3,2.5]],
    stars: [[0,15],[5,22],[9,30],[3,36.5],[-2,42],[-1.6,56],[-2,63.5],[3.5,70]],
    checks: [[0,2.5],[9,22.5],[-2,36.5],[-2,48],[3.5,64]], finish: 81 },

  /* ---------- World 2 ---------- */
  { id: 'crumble', world: 2, name: 'Crumble Path', em: '🍪', about: 'Tiles fall after you roll on them', tip: 'The tiles fall after you roll on them. Keep moving!',
    top: '#ffd166', top2: '#ffdb85', side: '#c99a2e', tint: '#fff3d1', medals: [9, 13],
    pieces: [rect(-3,0,6,8), ...crumble(-2,8,4,16,2,2), rect(-3,24,6,5), ...crumble(-1.5,29,3,12,1.5,2), rect(-1.5,41,9,4), ...crumble(3.5,45,4,12,2,2), rect(1.5,57,8,10)],
    stars: [[0,12],[0,20],[0,35],[5.5,43],[5.5,50],[5.5,54]],
    checks: [[0,2.5],[0,26.5],[2,43]], finish: 62 },
  { id: 'ice', world: 2, name: 'Ice Rink', em: '⛸️', about: 'Slippery! Steer early', tip: 'Ice is slippery. Steer early and gently!',
    top: '#9fd8ff', top2: '#b5e2ff', side: '#5aa6d6', tint: '#e2f4ff', medals: [12, 18],
    pieces: [rect(-3,0,6,8), rect(-4,8,8,14,{kind:'ice'}), rect(-2,22,4,4), rect(-2,26,4,12,{kind:'ice'}), rect(-2,38,4,6), rect(2,38,4,6,{kind:'ice'}), rect(6,38,4,9),
      disc(8,47,2), strip([8,47],[2,60],4,{kind:'ice'}), rect(-3,58,10,10)],
    stars: [[0,14],[0,24],[0,32],[5,41],[8,45.5],[5,53.5]],
    checks: [[0,2.5],[0,24],[8,45]], finish: 64 },
  { id: 'mud', world: 2, name: 'Mud and Ice', em: '🐷', about: 'Sticky mud, then slippery ice', tip: 'Mud is slow and ice is slippery!',
    top: '#a3d977', top2: '#b4e28c', side: '#6c9e45', tint: '#eaf7dc', medals: [12, 17],
    pieces: [rect(-3,0,6,8), rect(-3,8,6,10,{kind:'mud'}), rect(-3,18,6,3), rect(-1.5,21,3,10,{kind:'ice'}), rect(-4,31,8,4),
      ...path([[0,35],[-6,45]],3,{kind:'mud'}), disc(-6,45,1.8), strip([-6,45],[0,55],3,{kind:'ice'}), rect(-4,55,8,10)],
    stars: [[0,13],[0,26],[-3,40],[-6,45],[-3,50]],
    checks: [[0,2.5],[0,19.5],[0,33]], finish: 60 },
  { id: 'belts', world: 2, name: 'Belt Factory', em: '🏭', about: 'Moving belts push you around', tip: 'The belts push you. Roll against them!',
    top: '#c3c8d6', top2: '#d2d6e1', side: '#868da3', tint: '#eceef4', medals: [8, 12],
    pieces: [rect(-3,0,6,8), rect(-3,8,6,10,{kind:'conv',push:[2.4,0]}), rect(-3,18,6,3), rect(-3,21,6,8,{kind:'conv',push:[-2.4,0]}), rect(-3,29,6,4),
      rect(-1.5,33,3,10,{kind:'conv',push:[0,-2.5]}), rect(-3,43,6,4), rect(-1.5,47,3,10,{kind:'conv',push:[0,4]}), rect(-4,57,8,10)],
    stars: [[0,13],[0,25],[0,38],[0,52]],
    checks: [[0,2.5],[0,19.5],[0,31],[0,45]], finish: 62 },
  { id: 'keys', world: 2, name: 'Key Quest', em: '🔑', about: 'Find keys to build the bridges', tip: 'Grab the key to build the bridge!',
    top: '#f4a261', top2: '#f6b27b', side: '#c26b2a', tint: '#fde8d7', medals: [16, 23],
    pieces: [rect(-3,0,6,8), rect(-2,8,4,10), rect(-8,18,10,4), rect(-8,22,3,6), rect(-2,22,4,8,{gate:'a'}), rect(-4,30,8,4), rect(4,30,6,3),
      rect(-1.5,34,3,6), rect(-1.5,40,3,8,{gate:'b'}), rect(-4,48,8,10)],
    keys: [{ x: -6.5, y: 26, id: 'a' }, { x: 8.5, y: 31.5, id: 'b' }],
    stars: [[0,12],[-6.5,20],[0,26],[6,31.5],[0,37],[0,44]],
    checks: [[0,2.5],[0,32]], finish: 53 },
  { id: 'curvy', world: 2, name: 'Curvy Road', em: '🌊', about: 'Smooth bends left and right', tip: 'Follow the curves!',
    top: '#ff8fab', top2: '#ffa3ba', side: '#cc5a78', tint: '#ffe3ea', medals: [9, 13],
    pieces: [rect(-3,0,6,8.2), ...CURVY.pieces, rect(-4,48,8,10)],
    stars: [CURVY.marks[1], CURVY.marks[2], CURVY.marks[3], CURVY.marks[4], CURVY.marks[5], CURVY.marks[6]],
    checks: [[0,2.5], CURVY.marks[3], CURVY.marks[6]], finish: 53, route: CURVY.line },
  { id: 'diagonal', world: 2, name: 'Diagonal Dash', em: '⚡', about: 'Zig and zag on slanted paths', tip: 'These paths go on a slant!',
    top: '#90e0ef', top2: '#a8e8f3', side: '#4aa8bd', tint: '#e0f7fb', medals: [9, 13],
    pieces: [rect(-3,0,6,8), ...path([[0,7],[6,15],[-2,25],[4,33],[4,40]],3), strip([4,40],[-4,52],2.6), disc(4,40,1.5), rect(-8,50,9,10)],
    stars: [[3,11],[2,20],[1,29],[4,37],[0,46]],
    checks: [[0,2.5],[-2,25],[4,38]], finish: 55 },
  { id: 'snake', world: 2, name: 'Snake Bends', em: '🐍', about: 'Tight U-turns and icy bits', tip: 'Tight turns! Go slow around the bends.',
    top: '#b8a1ff', top2: '#c7b5ff', side: '#7d63d1', tint: '#ece6ff', medals: [12, 18],
    pieces: [rect(-3,0,6,8.2), ...SNAKE.pieces, rect(SNAKE.end[0]-4,SNAKE.end[1]-0.2,8,10)],
    stars: SNAKE.marks.filter((_, i) => i % 2 === 1).concat([SNAKE.marks[6]]),
    checks: [[0,2.5], SNAKE.marks[3], SNAKE.marks[7]], finish: +(SNAKE.end[1] + 5).toFixed(2), route: SNAKE.line },
  { id: 'grand', world: 2, name: 'Grand Tour', em: '👑', about: 'Every trick in one big track', tip: 'This one has everything. Good luck!',
    top: '#ffcf56', top2: '#ffd978', side: '#c99a1d', tint: '#fff3cf', pad: '#ff4f6d', medals: [16, 24],
    pieces: [rect(-3,0,6,8), ...arc(5,8,5,3.4,PI,PI/2), rect(4.95,11.3,8.1,3.4,{kind:'ice'}), ...arc(13,18,5,3.4,-PI/2,0),
      rect(16.3,17.95,3.4,8.1,{kind:'conv',push:[-2,0]}), rect(15,26,6,4), ...crumble(16.3,30,3.4,10,1.7,2), rect(14,40,8,4), rect(22,40,4,3),
      strip([18,43.5],[10,54],3,{gate:'a'}), disc(10,54,2.2), rect(8.5,54,3,6.05,{kind:'mud'}), ...arc(4,60,6,3,0,PI/2), rect(-6,63,10.5,11)],
    keys: [{ x: 24.5, y: 41.5, id: 'a' }],
    stars: [[0,5], mid(5,8,5,3*PI/4), [9,13], [18,22], [18,35], [14,48.8], [10,57], mid(4,60,6,PI/4)],
    checks: [[0,2.5],[18,28],[18,42],[10,55]], finish: 69 },
];
export const WORLDS = [
  { n: 1, name: 'World 1', em: '🌤️' },
  { n: 2, name: 'World 2', em: '❄️' },
];
/* ---------- tracks built from chunks (World 3 and the Surprise tracks) ---------- */
// Every chunk starts at (x, y) heading forward (+y) and ends heading forward at `exit`.
// `route` is a line a test ball can follow; it's only used to check that tracks can be finished.
const bridgeColors = ['#ff5a5f', '#3fa7ff', '#2ec27e', '#ffb020', '#b46bff'];
export const SWITCH_COLORS = bridgeColors;
const P = (x, y, o = {}) => ({ x: +x.toFixed(2), y: +y.toFixed(2), ...o });
export const CHUNKS = {
  straight(x, y, o) {
    const w = o.w || 3.6, L = o.len || 8;
    return { pieces: [rect(x - w / 2, y, w, L)], stars: [[x, y + L / 2]], route: [P(x, y + L)], exit: [x, y + L] };
  },
  sbend(x, y, o) {
    const d = o.dir || 1, R = road(x, y, PI / 2, 3.6, d > 0 ? [['r', 6, 45], ['l', 6, 45]] : [['l', 6, 45], ['r', 6, 45]]);
    return { pieces: R.pieces, stars: R.marks, route: R.line.slice(1).map(([a, b]) => P(a, b, { r: 1 })), exit: R.end };
  },
  zigzag(x, y, o) {
    const d = o.dir || 1, pts = [[x, y], [x + 3 * d, y + 5], [x - 3 * d, y + 10], [x, y + 14]];
    return {
      pieces: [...path(pts, 3), disc(x, y + 14, 1.5), disc(x, y, 1.5)],
      stars: [[x + 1.5 * d, y + 2.5], [x, y + 7.5], [x - 1.5 * d, y + 12]],
      route: pts.slice(1).map(([a, b]) => P(a, b, { s: 0.8 })),
      exit: [x, y + 14],
    };
  },
  narrow(x, y, o) {
    const L = o.len || 8, w = o.w || 1.8;
    return { pieces: [rect(x - w / 2, y, w, L)], stars: [[x, y + L / 2]], route: [P(x, y + L, { s: 0.7 })], exit: [x, y + L] };
  },
  crumble(x, y) {
    return { pieces: crumble(x - 2, y, 4, 10, 2, 2), stars: [[x, y + 3], [x, y + 7]], route: [P(x, y + 10)], exit: [x, y + 10] };
  },
  ice(x, y) {
    return { pieces: [rect(x - 1.75, y, 3.5, 10, { kind: 'ice' })], stars: [[x, y + 5]], route: [P(x, y + 10, { s: 0.6 })], exit: [x, y + 10] };
  },
  diagIce(x, y, o) {
    const d = o.dir || 1;
    return {
      pieces: [strip([x, y], [x + 3 * d, y + 10], 3.5, { kind: 'ice' }), disc(x + 3 * d, y + 10, 1.75)],
      stars: [[x + 1.5 * d, y + 5]],
      route: [P(x + 3 * d, y + 10, { s: 0.55 })],
      exit: [x + 3 * d, y + 10],
    };
  },
  mud(x, y) {
    return { pieces: [rect(x - 2, y, 4, 7, { kind: 'mud' })], stars: [[x, y + 3.5]], route: [P(x, y + 7)], exit: [x, y + 7] };
  },
  belt(x, y, o) {
    const d = o.dir || 1;
    return { pieces: [rect(x - 2.5, y, 5, 8, { kind: 'conv', push: [2.2 * d, 0] })], stars: [[x, y + 4]], route: [P(x, y + 8)], exit: [x, y + 8] };
  },
  boost(x, y) {
    return { pieces: [rect(x - 1.5, y, 3, 12)], boosts: [{ ...rect(x - 1.5, y + 1, 3, 2.5), dir: [0, 1] }], stars: [[x, y + 6], [x, y + 10]], route: [P(x, y + 12)], exit: [x, y + 12] };
  },
  spring(x, y, o) {
    const g = o.gap || 4;
    return {
      pieces: [rect(x - 2, y, 4, 3), rect(x - 2.5, y + 3 + g, 5, 5)],
      springs: [{ ...rect(x - 2, y + 1.2, 4, 1.8), dir: [0, 1], dist: 4 + g }],
      stars: [[x, y + 3 + g / 2]],
      air: [[x, y + 3 + g / 2]],
      route: [P(x, y + 1.6), P(x, y + 8 + g)],
      exit: [x, y + 8 + g],
    };
  },
  bumpers(x, y, o) {
    const v = o.v || 0;
    const L = [
      { b: [[-1.6, 3.5], [1.6, 6.5]], r: 0.7, route: [[1.5, 2], [-1.5, 6], [0, 10]], stars: [[1.5, 2], [-1.5, 6.3]] },
      { b: [[0, 4], [-2.4, 7.2], [2.4, 7.2]], r: 0.7, route: [[-2.2, 2.5], [-1.2, 5.6], [0, 8], [0, 10]], stars: [[-1.2, 5.6], [0, 8.5]] },
      { b: [[-2, 2.6], [2, 2.6], [0, 5.4], [-2.4, 8], [2.4, 8]], r: 0.6, route: [[0, 2.6], [1.3, 4.6], [1.2, 6.6], [0, 8.6], [0, 10]], stars: [[0, 2.6], [1.2, 6.6]] },
    ][v];
    return {
      pieces: [rect(x - 4, y, 8, 10)],
      bumpers: L.b.map(([a, b]) => ({ x: x + a, y: y + b, r: L.r })),
      stars: L.stars.map(([a, b]) => [x + a, y + b]),
      route: L.route.map(([a, b]) => P(x + a, y + b, { s: 0.6, r: 0.5 })),
      exit: [x, y + 10],
    };
  },
  portal(x, y, o) {
    const dx = o.dx || 0;
    return {
      pieces: [rect(x - 2, y, 4, 4), rect(x + dx - 2.5, y + 10, 5, 4)],
      portals: [{ x, y: y + 2.6, to: [x + dx, y + 11], dir: [0, 1] }],
      stars: [[x + dx, y + 12.6]],
      route: [P(x, y + 2.6, { r: 1.2, s: 0.7 }), P(x + dx, y + 14)],
      exit: [x + dx, y + 14],
    };
  },
  switch(x, y, o, ctx) {
    const side = o.side || 1, id = 's' + ctx.sw;
    return {
      pieces: [rect(x - 3, y, 6, 4), rect(x - 1.25, y + 4, 2.5, 7, { sw: { id, on: true } })],
      buttons: [{ x: x + 1.7 * side, y: y + 2, id }],
      sw: 1,
      stars: [[x, y + 7.5]],
      route: [P(x + 1.7 * side, y + 2, { r: 0.4, s: 0.6 }), P(x, y + 3.6, { s: 0.6 }), P(x, y + 11)],
      exit: [x, y + 11],
    };
  },
  blink(x, y, o) {
    const n = o.n || 4, per = o.per || 3;
    return {
      pieces: Array.from({ length: n }, (_, i) => rect(x - 1.5, y + i * 2.5, 3, 2.5, { blink: [per, -i * 0.1, 0.75] })),
      stars: [[x, y + n * 1.25]],
      route: [P(x, y + n * 2.5)],
      exit: [x, y + n * 2.5],
    };
  },
  wind(x, y, o) {
    const d = o.dir || 1, w = o.w || 3;
    return {
      pieces: [rect(x - w / 2, y, w, 10)],
      winds: [{ ...rect(x - 4.5, y + 1, 9, 8), push: [2.4 * d, 0] }],
      stars: [[x, y + 5]],
      route: [P(x, y + 10, { s: 0.8 })],
      exit: [x, y + 10],
    };
  },
  spin(x, y, o) {
    const cy = y + 4.8, pts = [];
    for (let i = 0; i < 24; i++) pts.push([x + 5 * Math.cos((i / 24) * PI * 2), cy + 5 * Math.sin((i / 24) * PI * 2)]);
    return {
      pieces: [{ pts, spin: (o.dir || 1) * (o.speed || 0.6), c: [x, cy] }],
      stars: [[x + 2.5, cy], [x - 2.5, cy]],
      route: [P(x, y + 9.6, { s: 0.8 })],
      exit: [x, y + 9.6],
    };
  },
  /* --- hills: these start at height 0 and say how far up or down they end (dz) --- */
  hill(x, y, o) {
    const h = o.h || 1.4, L = o.len || 5;
    return { pieces: [ramp(x - 1.8, y, 3.6, L, 0, h), ramp(x - 1.8, y + L, 3.6, L, h, 0)], stars: [[x, y + L, h]], route: [P(x, y + 2 * L)], exit: [x, y + 2 * L] };
  },
  bumpy(x, y) {
    const pieces = [], stars = [];
    for (let i = 0; i < 3; i++) {
      pieces.push(ramp(x - 1.8, y + i * 5, 3.6, 2.5, 0, 0.7), ramp(x - 1.8, y + i * 5 + 2.5, 3.6, 2.5, 0.7, 0));
      stars.push([x, y + i * 5 + 2.5, 0.7]);
    }
    return { pieces, stars, route: [P(x, y + 15)], exit: [x, y + 15] };
  },
  climb(x, y, o) {
    const h = o.h || 2, L = o.len || 8;
    return { pieces: [ramp(x - 1.8, y, 3.6, L, 0, h)], stars: [[x, y + L / 2, h / 2]], route: [P(x, y + L)], exit: [x, y + L], dz: h };
  },
  stairs(x, y, o) {
    const n = o.n || 4, d = o.d || 0.8, L = 2.6, pieces = [], stars = [];
    for (let i = 0; i < n; i++) {
      pieces.push(at(rect(x - 1.8, y + i * L, 3.6, L), -d * i));
      if (i % 2) stars.push([x, y + i * L + L / 2, -d * i]);
    }
    return { pieces, stars, route: [P(x, y + n * L, { s: 0.7 })], exit: [x, y + n * L], dz: -d * (n - 1) };
  },
  drop(x, y, o) {
    const h = o.h || 1.5;
    return { pieces: [rect(x - 2, y, 4, 3), at(rect(x - 3, y + 3, 6, 6), -h)], stars: [[x, y + 6.5, -h]], route: [P(x, y + 9, { s: 0.8 })], exit: [x, y + 9], dz: -h };
  },
  rampjump(x, y, o) {
    const g = o.gap || 4, h = o.h || 1.2, d = o.drop || 0, mid = [x, y + 7 + g / 2, h - 0.4];
    return {
      pieces: [rect(x - 1.8, y, 3.6, 3), ramp(x - 1.8, y + 3, 3.6, 4, 0, h), at(rect(x - 2.5, y + 7 + g, 5, 6), -d)],
      boosts: [{ ...rect(x - 1.5, y + 0.4, 3, 2.2), dir: [0, 1] }],
      springs: [{ ...rect(x - 1.8, y + 5.8, 3.6, 1.2), dir: [0, 1], dist: g + 2.7, land: -d, lip: true }],
      stars: [mid],
      air: [mid],
      route: [P(x, y + 6.2), P(x, y + 13 + g)],
      exit: [x, y + 13 + g],
      dz: -d,
    };
  },
  ski(x, y, o) {
    const h = o.h || 3, L = o.len || 14, w = o.w || 3.2, stars = [];
    for (let i = 1; i <= 3; i++) stars.push([x + (i % 2 ? 0.8 : -0.8), y + (L * i) / 4, (-h * i) / 4]);
    return { pieces: [ramp(x - w / 2, y, w, L, 0, -h)], stars, route: [P(x, y + L, { s: 0.75 })], exit: [x, y + L], dz: -h };
  },
  coaster(x, y, o) {
    const h = o.h || 1.5;
    return {
      pieces: [ramp(x - 1.8, y, 3.6, 5, 0, -h), at(rect(x - 1.8, y + 5, 3.6, 2), -h), ramp(x - 1.8, y + 7, 3.6, 5, -h, 0)],
      stars: [[x, y + 6, -h], [x, y + 11, -h / 6]],
      route: [P(x, y + 12)],
      exit: [x, y + 12],
    };
  },
  switchback(x, y, o) {
    const d = o.dir || 1, x2 = x + 6 * d;
    return {
      pieces: [ramp(x - 1.5, y, 3, 6, 0, 1), at(rect(Math.min(x, x2) - 1.5, y + 6, 9, 3), 1), ramp(x2 - 1.5, y + 9, 3, 6, 1, 2)],
      stars: [[x, y + 3, 0.5], [x + 3 * d, y + 7.5, 1], [x2, y + 12, 1.5]],
      route: [P(x, y + 7.5, { r: 1 }), P(x2, y + 7.5, { r: 1 }), P(x2, y + 15)],
      exit: [x2, y + 15],
      dz: 2,
    };
  },
  island(x, y, o, ctx) {
    const m = ctx.mover;
    return {
      movers: [{ r: [x - 2, y + 1, 4, 7.6], ax: 0, ay: 2, p: o.per || 6, ph: 0 }],
      stars: [[x, y + 4.5]],
      route: [P(x, y - 0.6, { s: 0.5 }), P(x, y + 4.5, { wait: [m, '<', -1.6] }), P(x, y + 10.6, { wait: [m, '>', 1.6] })],
      exit: [x, y + 10],
    };
  },
};

/** Joins chunks into one track, with a small rest pad and a checkpoint before each chunk. */
export function chain(list) {
  const out = { pieces: [rect(-3, 0, 6, 8)], stars: [], air: [], checks: [[0, 2.5]], springs: [], bumpers: [], portals: [], buttons: [], winds: [], boosts: [], movers: [], route: [] };
  let x = 0, y = 8, z = 0, sw = 0;
  const up = (q) => (z || q.length > 2 ? [q[0], q[1], +((q[2] || 0) + z).toFixed(2)] : q);
  const lift = (c) => {
    if (!z) return c;
    return {
      ...c,
      pieces: c.pieces?.map((p) => (p.hz ? { ...p, hz: [p.hz[0] + z, p.hz[1], p.hz[2]] } : { ...p, z: +((p.z || 0) + z).toFixed(2) })),
      springs: c.springs?.map((q) => (q.land != null ? { ...q, land: q.land + z } : q)),
      movers: c.movers?.map((m) => ({ ...m, z: (m.z || 0) + z })),
    };
  };
  list.forEach(([name, o = {}], i) => {
    if (i) {
      out.pieces.push(z ? at(rect(x - 2.5, y, 5, 3), z) : rect(x - 2.5, y, 5, 3));
      out.checks.push([+x.toFixed(2), +(y + 1.5).toFixed(2)]);
      out.route.push(P(x, y + 1.5, { cp: out.checks.length - 1 }));
      y += 3;
    }
    const c = lift(CHUNKS[name](x, y, o, { mover: out.movers.length, sw }));
    c.stars = c.stars.map(up);
    if (c.air) c.air = c.air.map(up);
    sw += c.sw || 0;
    for (const k of ['pieces', 'stars', 'air', 'springs', 'bumpers', 'portals', 'buttons', 'winds', 'boosts', 'movers']) if (c[k]) out[k].push(...c[k]);
    out.route.push(...c.route);
    [x, y] = c.exit;
    z = +(z + (c.dz || 0)).toFixed(2);
  });
  out.pieces.push(z ? at(rect(x - 4, y, 8, 10), z) : rect(x - 4, y, 8, 10));
  out.route.push(P(x, y + 8));
  out.finish = +(y + 5).toFixed(2);
  out.stars = out.stars.map(([a, b, ...h]) => [+a.toFixed(2), +b.toFixed(2), ...h]);
  return out;
}

/* ---------- World 3 ---------- */
TRACKS.push(
  { id: 'hop', world: 3, name: 'Spring Hop', em: '🐸', about: 'Bounce over the gaps', tip: 'Roll onto a spring to jump over the gap!',
    top: '#8be07a', top2: '#9fe88f', side: '#56a846', tint: '#e5f8e0', medals: [9, 14],
    ...chain([['spring', { gap: 3 }], ['straight', { len: 6 }], ['spring', { gap: 4 }], ['sbend'], ['spring', { gap: 5 }]]) },
  { id: 'bumper', world: 3, name: 'Bumper Park', em: '🎈', about: 'Bouncy bumpers everywhere', tip: 'Watch out for the bouncy bumpers!',
    top: '#ff9ec4', top2: '#ffb3d1', side: '#d46b98', tint: '#ffe4ef', medals: [15, 21],
    ...chain([['bumpers', { v: 0 }], ['straight', { len: 5 }], ['bumpers', { v: 1 }], ['zigzag', { dir: -1 }], ['bumpers', { v: 2 }]]) },
  { id: 'doors', world: 3, name: 'Magic Doors', em: '🌀', about: 'Roll into a magic door', tip: 'Roll into the swirly door to zap across!',
    top: '#b8a1ff', top2: '#c7b5ff', side: '#7d63d1', tint: '#ece6ff', medals: [12, 17],
    ...chain([['portal'], ['sbend'], ['portal', { dx: 4 }], ['zigzag'], ['portal', { dx: -4 }], ['straight']]) },
  { id: 'switches', world: 3, name: 'Switch Bridges', em: '🔴', about: 'Press buttons to make bridges', tip: 'Roll over the button to make the bridge appear!',
    top: '#ffd166', top2: '#ffdb85', side: '#c99a2e', tint: '#fff3d1', medals: [16, 23],
    ...chain([['switch'], ['sbend', { dir: -1 }], ['switch', { side: -1 }], ['narrow'], ['switch'], ['switch', { side: -1 }]]) },
  { id: 'blinky', world: 3, name: 'Blinky Tiles', em: '💡', about: 'Tiles that blink on and off', tip: 'The tiles blink! Go when they light up.',
    top: '#90e0ef', top2: '#a8e8f3', side: '#4aa8bd', tint: '#e0f7fb', medals: [12, 18],
    ...chain([['blink'], ['straight', { len: 5 }], ['blink', { n: 5 }], ['sbend'], ['blink', { n: 6, per: 3.5 }]]) },
  { id: 'windy', world: 3, name: 'Windy Way', em: '🌬️', about: 'The wind blows you sideways', tip: 'The wind pushes you. Lean into it!',
    top: '#c3c8d6', top2: '#d2d6e1', side: '#868da3', tint: '#eceef4', medals: [13, 19],
    ...chain([['wind', { w: 4 }], ['wind', { dir: -1, w: 3.4 }], ['sbend'], ['wind', { w: 3 }], ['wind', { dir: -1, w: 2.6 }]]) },
  { id: 'merry', world: 3, name: 'Merry-Go-Round', em: '🎠', about: 'Spinning platforms', tip: 'The round platforms spin you around!',
    top: '#ffb03b', top2: '#ffc263', side: '#c97d14', tint: '#fff0d6', medals: [16, 23],
    ...chain([['spin'], ['straight', { len: 5 }], ['spin', { dir: -1, speed: 0.8 }], ['narrow', { w: 2.4 }], ['spin', { speed: 1 }], ['island']]) },
  { id: 'bounce', world: 3, name: 'Big Bounce', em: '🎢', about: 'Every new trick together', tip: 'This one has everything. Good luck!',
    top: '#ff6b6b', top2: '#ff8787', side: '#c44545', tint: '#ffe3e3', pad: '#ffd23f', medals: [18, 26],
    ...chain([['spring', { gap: 4 }], ['bumpers', { v: 1 }], ['portal', { dx: 3 }], ['switch', { side: -1 }], ['wind', { w: 3.2 }], ['spin', { speed: 0.8 }], ['blink', { n: 4 }], ['spring', { gap: 5 }]]) },
);
WORLDS.push({ n: 3, name: 'World 3', em: '🚀' });

/* ---------- World 4: hills, drops and ramp jumps ---------- */
TRACKS.push(
  { id: 'hills', world: 4, name: 'Rolling Hills', em: '⛰️', about: 'Up and down the bumpy hills', tip: 'Roll up the hills and zoom down!',
    top: '#8fd16a', top2: '#a1da80', side: '#5a9a3c', tint: '#e8f7dd', medals: [11, 16],
    ...chain([['hill'], ['straight', { len: 4 }], ['hill', { h: 2 }], ['bumpy'], ['hill', { h: 2.4, len: 6 }]]) },
  { id: 'stairs', world: 4, name: 'Stair Drop', em: '🪜', about: 'Plop down the giant stairs', tip: 'Roll off the steps. Plop, plop, plop!',
    top: '#f4a261', top2: '#f6b27b', side: '#c26b2a', tint: '#fde8d7', medals: [10, 14],
    ...chain([['climb', { h: 3, len: 10 }], ['stairs', { n: 4 }], ['sbend'], ['stairs', { n: 5, d: 0.6 }]]) },
  { id: 'ramps', world: 4, name: 'Ramp Jump', em: '🛹', about: 'Zoom up the ramps and fly', tip: 'Roll up the yellow ramp to fly over the gap!',
    top: '#5ab8f5', top2: '#73c6fa', side: '#2f7fb8', tint: '#dcefff', pad: '#ff8a3d', medals: [11, 16],
    ...chain([['rampjump', { gap: 3 }], ['straight', { len: 5 }], ['rampjump', { gap: 4 }], ['sbend', { dir: -1 }], ['rampjump', { gap: 5, drop: 1.5 }]]) },
  { id: 'ski', world: 4, name: 'Ski Slope', em: '⛷️', about: 'A long, fast run downhill', tip: 'Downhill is fast! Steer to grab the stars.',
    top: '#eef4ff', top2: '#dfe9fb', side: '#9fb3d9', tint: '#eef4ff', medals: [10, 15],
    ...chain([['climb', { h: 4, len: 12 }], ['ski'], ['sbend'], ['ski', { h: 3, len: 16, w: 2.8 }]]) },
  { id: 'coaster', world: 4, name: 'Roller Coaster', em: '🚃', about: 'Dips, climbs and hops', tip: 'Zoom down the dip to climb the other side!',
    top: '#ff8fab', top2: '#ffa3ba', side: '#cc5a78', tint: '#ffe3ea', medals: [13, 19],
    ...chain([['coaster'], ['hill', { h: 2 }], ['coaster', { h: 2.5 }], ['bumpy'], ['coaster', { h: 3 }]]) },
  { id: 'climb', world: 4, name: 'Up the Mountain', em: '🧗', about: 'Zigzag up, then jump down', tip: 'Zigzag all the way up the mountain!',
    top: '#b8a1ff', top2: '#c7b5ff', side: '#7d63d1', tint: '#ece6ff', medals: [14, 20],
    ...chain([['switchback'], ['switchback', { dir: -1 }], ['climb', { h: 2 }], ['rampjump', { gap: 4, drop: 3 }]]) },
  { id: 'drops', world: 4, name: 'Big Drops', em: '🪂', about: 'Drop down onto bumpers and spinners', tip: 'Roll off the edge and land below!',
    top: '#ffd166', top2: '#ffdb85', side: '#c99a2e', tint: '#fff3d1', medals: [13, 19],
    ...chain([['drop'], ['bumpers', { v: 0 }], ['drop', { h: 2 }], ['spin', { speed: 0.6 }], ['drop', { h: 2.5 }], ['spring', { gap: 4 }]]) },
  { id: 'summit', world: 4, name: 'Mountain Top', em: '🏔️', about: 'Every mountain trick together', tip: 'The biggest mountain of all. Good luck!',
    top: '#4fd1c5', top2: '#6ee0d5', side: '#2a9d93', tint: '#dcf7f4', pad: '#ffd23f', medals: [18, 26],
    ...chain([['climb', { h: 2 }], ['switchback'], ['rampjump', { gap: 4 }], ['stairs', { n: 4 }], ['hill', { h: 2 }], ['ski', { h: 2, len: 10 }], ['spring', { gap: 4 }], ['coaster']]) },
);
WORLDS.push({ n: 4, name: 'World 4', em: '⛰️' });

/* ---------- Together tracks (Play together → Roll Along): long loops for racing or a team star hunt ---------- */
// Not in TRACKS, so they don't count toward medals or unlocks. A checkpoint between every part, so a fall
// only costs a little on these long tracks.
export const TOGETHER_TRACKS = [
  { id: 'tt-parade', name: 'Rainbow Parade', em: '🌈', about: 'Long and easy, with lots of stars',
    top: '#7fd85a', top2: '#93e46d', side: '#4e9e37', tint: '#e5f8e0',
    ...chain([['straight', { len: 6 }], ['sbend'], ['zigzag'], ['boost'], ['sbend', { dir: -1 }], ['mud'], ['straight', { len: 8 }], ['bumpers', { v: 0 }], ['zigzag', { dir: -1 }], ['spring', { gap: 3 }], ['sbend'], ['straight', { len: 10 }]]) },
  { id: 'tt-stars', name: 'Star Field', em: '✨', about: 'Stars everywhere: great for a star hunt',
    top: '#ffd166', top2: '#ffdb85', side: '#c99a2e', tint: '#fff3d1',
    ...chain([['zigzag'], ['sbend'], ['zigzag', { dir: -1 }], ['straight', { len: 10 }], ['sbend', { dir: -1 }], ['zigzag'], ['boost'], ['sbend'], ['zigzag', { dir: -1 }], ['straight', { len: 8 }], ['zigzag'], ['sbend', { dir: -1 }]]) },
  { id: 'tt-islands', name: 'Island Hopping', em: '🏝️', about: 'Springs, magic doors and moving islands',
    top: '#5ab8f5', top2: '#73c6fa', side: '#2f7fb8', tint: '#dcefff',
    ...chain([['spring', { gap: 3 }], ['sbend'], ['portal', { dx: 3 }], ['belt'], ['island'], ['zigzag'], ['spring', { gap: 4 }], ['ice'], ['portal', { dx: -3 }], ['sbend', { dir: -1 }], ['spring', { gap: 4 }], ['straight', { len: 6 }]]) },
  { id: 'tt-carnival', name: 'Crazy Carnival', em: '🎪', about: 'Bumpers, spinners, wind and blinky tiles',
    top: '#ff9ec4', top2: '#ffb3d1', side: '#d46b98', tint: '#ffe4ef', pad: '#ffd23f',
    ...chain([['bumpers', { v: 0 }], ['spin', { speed: 0.6 }], ['sbend'], ['blink', { n: 4 }], ['wind', { w: 4 }], ['portal', { dx: 4 }], ['switch'], ['bumpers', { v: 1 }], ['spin', { dir: -1, speed: 0.7 }], ['wind', { dir: -1, w: 3.4 }], ['blink', { n: 5 }], ['straight', { len: 6 }]]) },
  { id: 'tt-mountain', name: 'Mountain Marathon', em: '🏔️', about: 'Hills, ramps and a long ski run',
    top: '#4fd1c5', top2: '#6ee0d5', side: '#2a9d93', tint: '#dcf7f4', pad: '#ff8a3d',
    ...chain([['climb', { h: 2 }], ['hill'], ['ski', { h: 2, len: 10 }], ['coaster'], ['rampjump', { gap: 3 }], ['stairs', { n: 4 }], ['sbend'], ['hill', { h: 2 }], ['switchback'], ['drop', { h: 1.5 }], ['coaster', { h: 2 }], ['ski', { h: 2, len: 10 }]]) },
].map((t) => ({ world: 0, medals: [0, 0], ...t }));

/* ---------- Surprise tracks ---------- */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const POOLS = {
  1: ['straight', 'sbend', 'zigzag', 'mud', 'spring', 'bumpers', 'portal', 'boost'],
  2: ['sbend', 'zigzag', 'spring', 'portal', 'bumpers', 'narrow', 'crumble', 'ice', 'belt', 'island', 'switch', 'spin', 'mud'],
  3: ['spring', 'bumpers', 'narrow', 'crumble', 'ice', 'diagIce', 'belt', 'island', 'switch', 'spin', 'blink', 'wind', 'zigzag'],
};
const HILLS = {
  2: ['hill', 'bumpy', 'stairs', 'rampjump', 'coaster', 'drop'],
  3: ['hill', 'stairs', 'rampjump', 'ski', 'coaster', 'drop', 'switchback'],
};
const LOOKS = [
  ['#7fd85a', '#93e46d', '#4e9e37'], ['#ff9ec4', '#ffb3d1', '#d46b98'], ['#5ab8f5', '#73c6fa', '#2f7fb8'], ['#4fd1c5', '#6ee0d5', '#2a9d93'],
  ['#b48cf2', '#c4a2f7', '#7a55bd'], ['#ffb03b', '#ffc263', '#c97d14'], ['#ff6b6b', '#ff8787', '#c44545'], ['#ffd166', '#ffdb85', '#c99a2e'],
];
const WORDS = [
  ['Wobbly', 'Zippy', 'Bouncy', 'Sparkly', 'Silly', 'Swirly', 'Giggly', 'Speedy', 'Sneaky', 'Jumpy', 'Fluffy', 'Twisty', 'Wiggly', 'Super'],
  ['Waffle', 'Rainbow', 'Noodle', 'Pancake', 'Comet', 'Jellybean', 'Marshmallow', 'Dragon', 'Cupcake', 'Penguin', 'Pickle', 'Unicorn', 'Taco', 'Bubble'],
  ['Way', 'Road', 'Run', 'Dash', 'Trail', 'Loop', 'Lane', 'Ride', 'Path', 'Zoom'],
];
export const LEVELS = [
  { n: 1, name: 'Easy', em: '🙂' },
  { n: 2, name: 'Medium', em: '😎' },
  { n: 3, name: 'Hard', em: '🔥' },
];
/** A new track made from random chunks. The same seed and level always make the same track. */
export function surprise(seed, level = 2, hills = true) {
  const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)];
  const pool = hills ? [...POOLS[level], ...(HILLS[level] || [])] : POOLS[level], n = [5, 7, 9][level - 1], list = [];
  let last = '';
  while (list.length < n) {
    const name = pick(pool);
    if (name === last || (name === 'island' && list.some((c) => c[0] === 'island'))) continue;
    const dir = r() < 0.5 ? -1 : 1, o = { dir };
    if (name === 'spring') o.gap = [3, 4, 5][Math.min(2, Math.floor(r() * (level + 1)))];
    if (name === 'bumpers') o.v = Math.min(level - 1, Math.floor(r() * 3));
    if (name === 'portal') o.dx = Math.round((r() * 2 - 1) * 4);
    if (name === 'switch') o.side = dir;
    if (name === 'spin') o.speed = [0.5, 0.7, 0.9][level - 1];
    if (name === 'narrow') o.w = [2.6, 2.2, 1.8][level - 1];
    if (name === 'blink') o.n = 3 + level;
    if (name === 'rampjump') { o.gap = [3, 4, 5][Math.floor(r() * level)]; if (level === 3 && r() < 0.5) o.drop = 1.5; }
    if (name === 'hill' || name === 'coaster') o.h = [1.4, 2, 2.5][Math.floor(r() * level)];
    if (name === 'drop') o.h = [1.5, 2][Math.floor(r() * 2)];
    if (name === 'switchback') o.dir = dir;
    list.push([name, o]);
    last = name;
  }
  const look = pick(LOOKS);
  return {
    id: 'surprise', world: 0, name: `${pick(WORDS[0])} ${pick(WORDS[1])} ${pick(WORDS[2])}`, em: '🎲', about: '',
    top: look[0], top2: look[1], side: look[2], tint: '#fff', medals: [0, 0], list, ...chain(list),
  };
}
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Today's track: the same for everyone on the same day. */
export function dailyTrack(d = new Date()) {
  const t = surprise(d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(), 2, dayKey(d) > '2026-12-12');
  return { ...t, id: 'daily', em: '📅', name: `Today: ${t.name}` };
}
