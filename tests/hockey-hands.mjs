// Pretend hands for air hockey in the browser (the tests put this into the page): real paddle moves, by the game's own clock.
//   hands.strike(st, x, y)      gets behind the puck and pushes it towards a place on the table
//   hands.play(style)           a robot plays for everybody who has no robot (a style of hockey-robots.js); hands.play(null) stops
//   hands.count(n)              number shoot: gives n right answers, one after the other; hands.counted is how many it has given
export const HANDS = `window.hands = (() => {
  const H = () => document.querySelector('.hk3').hockey;
  let style = null, left = 0, was = null, at = -9;
  setInterval(() => { const s = H()?.st?.sim; if (s && style) for (const p of s.players) if (!p.robot && !p.none) { p.robot = style; p.brain = {}; } }, 40);
  setInterval(() => {
    const h = H(), st = h?.st, a = h?.mode?.answer?.();
    if (!left || a == null || h.state !== 'play') return;
    if (was != null && a !== was) { left--; api.counted++; was = null; return; }
    const b = st.sim.things[0].list.find((q) => q.on && q.up > 0.9 && q.pic === 'n' + a);
    if (!b || (was != null && st.t - at < 1.6)) return; // (that shot is still on its way)
    if (api.strike(st, b.x, b.y)) { was = a; at = st.t; }
  }, 30);
  const api = {
    counted: 0,
    count(n) { left = n; was = null; api.counted = 0; },
    play(s) { style = s; },
    strike(st, x, y) {
      const s = st.sim, p = s.players[0], q = s.pucks[0];
      if (!q || q.air > 0) return false;
      if (q.y > -2 || q.y < -5 || Math.abs(q.x) > 3) { q.x = Math.max(-3, Math.min(3, q.x)); q.y = -4; } // (back within reach: only the hit itself matters here)
      q.vx = q.vy = 0;
      const d = Math.hypot(x - q.x, y - q.y), ux = (x - q.x) / d, uy = (y - q.y) / d, L = p.R + 0.9;
      p.x = p.tx = q.x - ux * L; p.y = p.ty = q.y - uy * L;
      st.put(0, q.x + ux * 0.6, q.y + uy * 0.6);
      return true;
    },
  };
  return api;
})();`;
