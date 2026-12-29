/*
 * marble3-text.js — writes a machine down in one line, and reads it again: 'start@4,0 cup:r#2@7,7 wall@6,4..7 ramp@3,1<'.
 *   kind, :colour, #how many a bucket wants (a start: how many seconds it waits), =which marbles come out of a start,
 *   @x,y (or a row or column of them: 2..5,3), and which way round: < turned to the left, ^2 the third way
 */
import { KINDS } from './marble3-sim.js';
const WORD = /^([a-z]+)(\d?)(?::(\w))?(?:#(\d+))?(?:=(\w+))?@(\d+)(?:\.\.(\d+))?,(\d+)(?:\.\.(\d+))?(?:(<)|\^(\d))?$/;
export function parse(text) {
  const out = [];
  for (const w of (text || '').split(/\s+/)) {
    if (!w) continue;
    const m = WORD.exec(w);
    if (!m || !KINDS[m[1]]) throw new Error(`marble3: can't read “${w}”`);
    const [, k, d, c, n, send, x, x2, y, y2, left, turn] = m;
    for (let b = +y; b <= +(y2 ?? y); b++) for (let a = +x; a <= +(x2 ?? x); a++) {
      const p = { k, x: a, y: b };
      if (left || turn) p.r = left ? 1 : +turn;
      if (c) p.c = c;
      if (n != null) p[k === 'start' ? 'after' : 'n'] = +n;
      if (d) p.d = +d;
      if (send) p.send = send;
      out.push(p);
    }
  }
  return out;
}
/** The pieces in the hand: 'ramp ramp jelly:r'. */
export const parseHand = (text) => (text || '').split(/\s+/).filter(Boolean).map((w) => { const [, k, d, c] = /^([a-z]+)(\d?)(?::(\w))?$/.exec(w) || []; if (!KINDS[k]) throw new Error(`marble3: no piece “${w}”`); return { k, ...(c ? { c } : {}), ...(d ? { d: +d } : {}) }; });
export const write = (items) => items.map((p) => `${p.k}${p.d || ''}${p.c ? ':' + p.c : ''}${p.n != null || p.after ? '#' + (p.n ?? p.after) : ''}${p.send ? '=' + p.send : ''}@${p.x},${p.y}${p.r === 1 ? '<' : p.r ? '^' + p.r : ''}`).join(' ');
