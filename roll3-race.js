/*
 * roll3-race.js — the balls to race for the next medal in the 3D levels of Roll Along. Each one is a run the robot in
 * tests/ made, just quick enough for its medal (roll3-racers.js: a big file, so it's only fetched when it's needed).
 *
 *   RACES                    [silver, gold, champion]: { em, name, color }
 *   await racer(def, which)  the ball to race on a level: { t: its time, g: [x, y, z, ...] in tenths every 0.15 s, as
 *                            the kids' own ghosts are saved }, or null. Silver and gold come in exactly at the time for
 *                            the medal: whoever gets there first has won it.
 *   along(road, g)           how far along the road it is, every 0.6 s
 */
export const RACES = [
  { em: '🥈', name: 'silver ball', color: '#dfe6f5' },
  { em: '🥇', name: 'golden ball', color: '#ffc21c' },
  { em: '🏆', name: 'champion ball', color: '#ff4fb0' },
];
const GAP = 0.15; // seconds between two places in a ghost

export async function racer(def, which) {
  const { RACERS, EVERY } = await import('./roll3-racers.js'), r = RACERS[def.id]?.[which];
  if (!r) return null;
  const [t, x, y, z, steps] = r, bytes = atob(steps), P = [[x, y, z]];
  for (let i = 0; i + 2 < bytes.length; i += 3) P.push([0, 1, 2].map((k) => P[P.length - 1][k] + ((bytes.charCodeAt(i + k) << 24) >> 24)));
  // smoothly from place to place (the last one is where it crossed the line, at the end)
  const n = P.length - 1, T = P.map((_, i) => (i < n ? i * EVERY : t)), g = [];
  for (let s = 0, j = 0; s < t; s += GAP) {
    while (j < n - 1 && T[j + 1] <= s) j++;
    const u = Math.min(1, (s - T[j]) / Math.max(0.01, T[j + 1] - T[j])), a = P[Math.max(0, j - 1)], b = P[j], c = P[j + 1], d = P[Math.min(n, j + 2)];
    for (let k = 0; k < 3; k++) g.push(Math.round(0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3)));
  }
  g.push(...P[n]);
  return { t, g };
}

export function along(road, g) {
  const out = [];
  let at = 0;
  for (let i = 0; i < g.length; i += 12) {
    let best = 1e9, s = at;
    for (const q of road.P) { // (only a little further on: roads cross over themselves)
      if (q.s < at || q.s > at + 24) continue;
      const e = (q.x - g[i] / 10) ** 2 + (q.y - g[i + 1] / 10) ** 2 + (q.z - g[i + 2] / 10) ** 2;
      if (e < best) { best = e; s = q.s; }
    }
    out.push((at = s));
  }
  return out;
}
