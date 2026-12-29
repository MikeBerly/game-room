/*
 * marble3-help.js — help in the Marble Run, in small steps: first which piece, then roughly where, and only then exactly where.
 * It goes on from the machine that is on the board: if that can still be finished, the friend shows how (marble3-solve.js, a
 * few milliseconds at a time); if not, it points at the piece that is in the way.
 *
 *   const h = new Helper(stage, bench, level)
 *   h.ask(wantAll)       somebody wants help: { step: 'think' | 'go' | 'off' | 'piece' | 'area' | 'spot', p } or null
 *   h.tick(ms)           works on it; returns the answer once it is there
 *   h.clear()            the machine has changed: the help goes away
 */
import { run, fits, sizeOf } from './marble3-sim.js';
import { solving } from './marble3-solve.js';
import { keyOf } from './marble3-bench.js';

const STEPS = ['piece', 'area', 'spot'], same = (a, b) => keyOf(a) === keyOf(b) && a.x === b.x && a.y === b.y && (a.r || 0) === (b.r || 0);
/** Some squares round a piece, not always in the middle of them. */
export function around(p, w, h) {
  const s = sizeOf(p), W = Math.min(w, s.w + 3), H = Math.min(h - 1, s.h + 2), x = Math.max(0, Math.min(w - W, p.x - 1 - ((p.x * 7 + p.y * 3) % 2))), y = Math.max(0, Math.min(h - H, p.y - ((p.x + p.y) % 2) - (p.y > 3 ? 1 : 0)));
  return { x, y, w: W, h: H };
}

export class Helper {
  constructor(st, b, level = {}) { Object.assign(this, { st, b, level, gen: null, tip: null, step: 0, spent: 0, uses: 0 }); }
  get def() { const { st, b } = this; return { w: st.w, h: st.h, items: b.items, send: st.send, gap: st.gap, stars: this.all ? this.level.stars || [] : [] }; }
  clear() { this.gen = null; this.tip = null; this.step = 0; this.st.ghosts = []; this.st.area = null; this.b.glow(null); }
  /** all: it is about the stars now, not only about the bucket. */
  ask(all = false) {
    if (this.gen) return { step: 'think' };
    if (this.tip && this.all === all) { this.step = Math.min(this.step + 1, STEPS.length - 1); return this.show(); }
    this.clear(); this.all = all; this.uses++;
    const r = run(this.def);
    if (r.won && (!all || r.stars.size === (this.level.stars || []).length)) return { step: 'go' };
    // nothing laid yet: the answer that belongs to the puzzle
    if (!this.b.mine.length && this.level.best?.length) { this.tip = { step: 'piece', p: this.level.best[0], list: this.level.best }; return this.show(); }
    const give = this.b.give.flatMap((g) => Array.from({ length: g.left === Infinity ? 1 : g.left }, () => ({ k: g.p.k, ...(g.p.c ? { c: g.p.c } : {}), ...(g.p.d != null ? { d: g.p.d } : {}) })));
    if (!give.length) return this.inTheWay();
    this.gen = solving({ ...this.def, give }, { most: Math.min(give.length, 4), all, count: 1, nodes: 70000, maxT: 20, every: 24 });
    this.spent = 0;
    return { step: 'think' };
  }
  tick(ms = 7) {
    if (!this.gen) return null;
    const t = performance.now();
    for (;;) {
      const r = this.gen.next();
      if (r.done) {
        this.gen = null;
        const f = r.value.found[0];
        if (!f) return this.inTheWay();
        this.tip = f.put.length ? { step: 'piece', p: f.put[0], list: f.put } : { step: 'go' };
        return f.put.length ? this.show() : { step: 'go' };
      }
      if (performance.now() - t > ms) { this.spent += performance.now() - t; if (this.spent > 1500) { this.gen = null; return this.inTheWay(); } return null; }
    }
  }
  /** It can't be finished like this. Which piece doesn't belong there? */
  inTheWay() {
    const best = this.level.best || [], mine = this.b.mine, left = best.slice(), wrong = [];
    for (const p of mine) { const i = left.findIndex((q) => same(p, q)); if (i >= 0) left.splice(i, 1); else wrong.push(p); }
    if (!wrong.length && left.length) { this.tip = { step: 'piece', p: left[0], list: left }; return this.show(); }
    if (!wrong.length) return { step: 'go' };
    // one that is where a piece of the answer has to be; or else the first
    const p = wrong.find((q) => left.some((o) => !fits([q], o, null, this.st.w, this.st.h))) || wrong[0];
    this.tip = { step: 'off', p };
    return this.show();
  }
  show() {
    const { st, b, tip } = this;
    if (tip.step === 'off') { b.wiggle(tip.p); return tip; }
    const step = STEPS[this.step];
    b.glow(tip.p);
    st.area = step === 'area' ? around(tip.p, st.w, st.h) : null;
    st.ghosts = step === 'spot' ? [{ ...tip.p }] : [];
    return { step, p: tip.p };
  }
}
