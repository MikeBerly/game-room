/*
 * rescue3-robot.js — Beep, the robot that plays Rescue Team with you when nobody else is there: it rolls the ball while you
 * press, or presses while you roll. The tests play every mission with it too.
 */
import { clamp } from './roll3-road.js';

/** Rolls: go = roller.steer(run) → { x, y, brake }, to the right and ahead (as fingers give them, see roll-steer.js). */
export class Roller {
  constructor({ push = 1 } = {}) { this.push = push; }
  steer(run) {
    const team = run.track.team, b = run.ball, P = team.ahead(run, this.fast ? 3.6 : 2.6, true), D = run.dir; // (fast: for a moment, after Zoom)
    const dx = P.x - b.x, dy = P.y - b.y, d = Math.hypot(dx, dy), v = Math.hypot(b.vx - b.sx, b.vy - b.sy);
    this.waiting = P.left < 0.5 && d < 0.75;
    if (d < 0.3 || (d < 0.6 && v < 0.3)) return { x: 0, y: 0, brake: true };
    // (slower as it gets there: about how far it rolls on by itself)
    const want = clamp(d * 2.1, 0.7, 9), k = clamp((want - v) * 0.8, 0, 1) * this.push;
    if (k < 0.05) return { x: 0, y: 0, brake: v > want + 0.8 };
    const ux = dx / d, uy = dy / d, f = ux * D[0] + uy * D[1], r = ux * D[1] - uy * D[0];
    return { x: r * Math.max(k, 0.35), y: f * Math.max(k, 0.35), brake: false };
  }
}

/** Presses: helper.tick(run, dt) → { c, key } when it wants to press something now. */
export class Helper {
  /** wait: how long it looks first; gap: between two presses; far: how near the ball has to be. */
  constructor({ wait = 0.8, gap = 0.55, far = 9 } = {}) { Object.assign(this, { wait, gap, far, t: 0, id: null }); }
  tick(run, dt) {
    const team = run.track.team;
    if (run.state !== 'play') return null;
    for (const c of team.near(run, this.far)) {
      const key = team.need(run, c);
      if (key == null) continue;
      const now = c.m.id + (c.sd && c.friend.got(run) ? 'b' : '') + (c.m.kind === 'floors' ? key : '');
      if (now !== this.id) { this.id = now; this.t = this.wait; }
      this.t -= dt;
      if (this.t > 0) return null;
      this.t = this.gap;
      return { c, key };
    }
    this.id = null;
    return null;
  }
}
