/*
 * roll3-sound.js — the sounds of the 3D worlds in Roll Along, made on the spot (no sound files).
 *
 *   const snd = new Sounds(() => AudioContext or null)
 *   snd.play('coin')              one sound (see SOUNDS); play(name, value) where it takes one
 *   snd.near(name, distance)      an obstacle's sound, quieter the further away it is
 *   snd.frame(run, big)           the ball rolling, the wind, big things rumbling along: once every frame; on the bars of
 *                                 the Dream Sky roads the ball plays a tune, as fast as it rolls. Gives the note it
 *                                 has just played (0 to 6, for its colour), or -1
 *   snd.hush()                    stops the rolling (menus, a hidden screen, leaving)
 */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TUNE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // coins in a row climb up this tune
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17];
export const BAR = 0.62; // bars of road for each unit, on the Dream Sky roads (as in roll3-draw.js)
const up = (f, semis) => f * 2 ** (semis / 12);

/*
 * The tunes, all old enough to belong to everybody. One word for each bar of the road: a note (C to B, with # or b, and
 * ' for the octave above or , for the one below), or - while a note goes on. chords: what is played softly below it,
 * one for every `per` bars (after the first `from`: a tune that starts before the beat).
 */
export const TUNES = {
  twinkle: { per: 4, notes: `C - C - G - G - A - A - G - - - F - F - E - E - D - D - C - - - G - G - F - F - E - E - D - - - G - G - F - F - E - E - D - - - C - C - G - G - A - A - G - - - F - F - E - E - D - D - C - - -`, chords: 'C C F C F C G C C F C G C F C G C C F C F C G C' },
  joy: { per: 4, notes: `E - E - F - G - G - F - E - D - C - C - D - E - E - - D D - - - E - E - F - G - G - F - E - D - C - C - D - E - D - - C C - - - D - D - E - C - D - E F E - C - D - E F E - D - C - D - G, - - - E - E - F - G - G - F - E - D - C - C - D - E - D - - C C - - -`, chords: 'C C G G C C C G C C G G C C G C G C G C G G C G C C G G C C G C' },
  row: { per: 6, notes: `C - - C - - C - D E - - E - D E - F G - - - - - C' C' C' G G G E E E C C C G - F E - D C - - - - -`, chords: 'C C C C C C G C' },
  king: { per: 4, notes: `A, B, C D E C E - D# B, D# - D Bb, D - A, B, C D E C E A G E C E G - - - A, B, C D E C E - D# B, D# - D Bb, D - A, B, C D E C E A G E C E A - - - E F# G# A B G# B - C' G# C' - B G# B - E F# G# A B G# B - C' G# C' - B - - - E F# G# A B G# B - C' G# C' - B G# B - E F# G# A B G# B - C' G# C' - B - - -`, chords: 'a a a a a a C C a a a a a a C a E E E E E E E E E E E E E E E E' },
  elise: { from: 2, per: 6, notes: `E' D#' E' D#' E' B D' C' A - - C E A B - - E G# B C' - - E E' D#' E' D#' E' B D' C' A - - C E A B - - E C' B A - - B C' D' E' - - G F' E' D' - - F E' D' C' - - E D' C' B - - E E' -`, chords: 'E a E a E a E a C G a E' },
  cancan: { per: 4, notes: `C - - - D F E D G - G - G A E F D - D - D F E D C C' B A G F E D C - - - D F E D G - G - G A E F D - D - D F E D C G D E C - - -`, chords: 'C G C C G G C G C G C C G G G C' },
};
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, CHORDS = { C: [0, 4, 7], F: [5, 9, 12], G: [-5, -1, 2], a: [-3, 0, 4], E: [-8, -4, -1] };
/** Every bar of a tune: [semitones above the C in the middle, or null while a note goes on, the soft note below it]. */
export function tuneOf(name) {
  const t = TUNES[name] || TUNES.twinkle, chords = t.chords.split(' ');
  return (t.bars ||= t.notes.split(/\s+/).map((w, i) => {
    const m = /^([A-G])([#b]?)([',]?)$/.exec(w), j = i - (t.from || 0), c = CHORDS[chords[Math.floor(j / t.per) % chords.length]], k = j % t.per;
    return [m ? STEPS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (m[3] === "'" ? 12 : m[3] === ',' ? -12 : 0) : null, j < 0 || k % 2 ? null : c[(k / 2) % 3]];
  }));
}
export const TUNE_NAMES = Object.keys(TUNES);

const SOUNDS = {
  coin(s) {
    const t = s.ac.currentTime;
    s.chain = t - (s.coinAt ?? -9) < 1.1 ? s.chain + 1 : 0;
    s.coinAt = t;
    const f = up(784, TUNE[Math.min(s.chain, TUNE.length - 1)]);
    s.tone(f, 0.12, 'triangle', 0.11); s.tone(f * 2, 0.22, 'sine', 0.06, 0, 0.02);
  },
  gem(s) { [1319, 1568, 1976, 2637].forEach((f, i) => { s.tone(f, 0.2, 'triangle', 0.1, 0, i * 0.06); s.tone(f * 2, 0.3, 'sine', 0.03, 0, i * 0.06); }); },
  check(s) { s.tone(659, 0.14, 'triangle', 0.12); s.tone(988, 0.3, 'triangle', 0.12, 0, 0.09); s.hiss(0.3, 6000, 1, 0.025, 'highpass', 0.09); },
  fall(s) { s.tone(880, 0.55, 'sine', 0.13, 170); s.hiss(0.4, 900, 1, 0.05, 'bandpass', 0.05, 250); },
  respawn(s) { s.tone(300, 0.12, 'sine', 0.13, 900); s.tone(900, 0.12, 'sine', 0.06, 1400, 0.09); },
  land(s, v = 5) { const k = clamp(v / 14, 0.25, 1); s.hiss(0.12, 260, 0.7, 0.3 * k, 'lowpass'); s.tone(130, 0.16, 'sine', 0.28 * k, 62); },
  knock(s, v = 4) { const k = clamp(v / 9, 0.25, 1); s.tone(430, 0.07, 'triangle', 0.16 * k, 250); s.hiss(0.035, 1900, 1.2, 0.18 * k); },
  bump(s) { s.tone(240, 0.24, 'sine', 0.2, 640); s.tone(520, 0.14, 'triangle', 0.08, 880, 0.03); },
  squash(s) { s.tone(210, 0.2, 'sawtooth', 0.09, 60); s.hiss(0.18, 420, 0.8, 0.28, 'lowpass'); },
  spring(s) { s.tone(170, 0.42, 'sine', 0.22, 940); s.tone(340, 0.3, 'triangle', 0.07, 1500, 0.02); },
  load(s) { [0, 0.28, 0.52, 0.7].forEach((t, i) => s.tone(700 + i * 160, 0.05, 'square', 0.035, 0, t)); },
  boom(s) { s.hiss(0.9, 900, 0.6, 0.6, 'lowpass', 0, 70); s.tone(150, 0.6, 'sine', 0.5, 34); s.tone(500, 0.9, 'sine', 0.06, 1300, 0.05); },
  boost(s) { s.hiss(0.5, 500, 1.1, 0.16, 'bandpass', 0, 2600); s.tone(220, 0.4, 'sawtooth', 0.035, 880); },
  wind(s) { s.hiss(0.7, 420, 1.2, 0.12, 'bandpass', 0, 950); },
  hoop(s) { [784, 1175, 1568].forEach((f, i) => s.tone(f, 0.2, 'triangle', 0.09, 0, i * 0.05)); },
  click(s) { s.tone(900, 0.05, 'square', 0.05); s.tone(1300, 0.12, 'triangle', 0.1, 0, 0.05); },
  shut(s) { s.tone(700, 0.1, 'triangle', 0.08, 380); },
  key(s) { [784, 988, 1175, 1568].forEach((f, i) => s.tone(f, 0.16, 'triangle', 0.11, 0, i * 0.07)); },
  crack(s) { s.hiss(0.07, 2600, 1, 0.16); s.tone(210, 0.07, 'square', 0.04, 120); },
  thud(s) { s.tone(110, 0.2, 'sine', 0.3, 55); s.hiss(0.1, 300, 0.8, 0.2, 'lowpass'); },
  tube(s) { s.tone(260, 0.6, 'sine', 0.12, 1300); s.hiss(0.6, 500, 1.4, 0.1, 'bandpass', 0, 2200); },
  tubeOut(s) { s.tone(1100, 0.18, 'sine', 0.14, 420); },
  chase(s) { s.tone(70, 0.9, 'sawtooth', 0.12, 48); s.hiss(0.9, 180, 0.7, 0.4, 'lowpass'); },
  caught(s) { SOUNDS.squash(s); SOUNDS.thud(s); },
  right(s) { [659, 784, 988, 1319].forEach((f, i) => s.tone(f, 0.22, 'triangle', 0.12, 0, i * 0.08)); },
  wrong(s) { s.tone(330, 0.16, 'triangle', 0.1); s.tone(262, 0.26, 'triangle', 0.1, 0, 0.15); },
  num(s, n = 1) { const f = up(523, SCALE[clamp(n - 1, 0, 10)]); s.tone(f, 0.35, 'triangle', 0.14); s.tone(f * 2, 0.4, 'sine', 0.05); },
  topple(s, o) { const n = o?.n || 6, gap = o?.gap || 0.17, fall = o?.fall || 0.5; for (let i = 0; i < n; i++) { const t = i * gap + fall; s.tone(up(300, i * 1.5), 0.12, 'triangle', 0.13, up(210, i * 1.5), t); s.hiss(0.05, 1500, 1, 0.12, 'bandpass', t); } },
  smash(s, list = []) { // [seconds from now] when each block goes
    s.hiss(0.35, 1300, 0.6, 0.3, 'lowpass', 0, 200);
    s.tone(120, 0.25, 'sine', 0.3, 50);
    const all = list.length > 16 ? list.filter((_, i) => i % Math.ceil(list.length / 16) === 0) : list;
    for (const t of all) { const f = 300 + Math.random() * 420, at = Math.max(0, t) + Math.random() * 0.03; s.tone(f, 0.08, 'triangle', 0.09, f * 0.6, at); s.hiss(0.03, 1500 + Math.random() * 1500, 1.2, 0.09, 'bandpass', at); }
  },
  clack(s, k = 1) { const f = 260 + Math.random() * 340; s.tone(f, 0.07, 'triangle', 0.07 * k, f * 0.6); },
  win(s) {
    [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [784, 0.52], [1047, 0.64]].forEach(([f, t], i) => { s.tone(f, i === 5 ? 0.6 : 0.22, 'triangle', 0.14, 0, t); s.tone(f / 2, i === 5 ? 0.6 : 0.2, 'sine', 0.09, 0, t); });
    [1319, 1568].forEach((f) => s.tone(f, 0.7, 'triangle', 0.06, 0, 0.64));
  },
  count(s, i = 0) { s.tone(up(880, Math.min(24, i)), 0.05, 'triangle', 0.05); },
  buy(s) { [523, 784, 1047, 1319, 1568].forEach((f, i) => s.tone(f, 0.2, 'triangle', 0.12, 0, i * 0.06)); },
  go(s) { s.tone(523, 0.12, 'triangle', 0.1); s.tone(784, 0.2, 'triangle', 0.11, 0, 0.1); },
  // the tricks of roll3-tricks.js
  bar(s, [n, low]) { // a bar of the road, hit by the ball
    if (n != null) { const f = up(523.25, n); s.tone(f, 0.42, 'triangle', 0.1); s.tone(f * 4, 0.09, 'sine', 0.035); }
    if (low != null) s.tone(up(261.63, low), 0.3, 'sine', n != null ? 0.05 : 0.06);
  },
  tile(s, n = 0) { const f = up(523.25, SCALE[Math.abs(n) % 8] + 12 * Math.floor(Math.abs(n) / 8 % 2)); s.tone(f, 0.4, 'triangle', 0.13); s.tone(f * 4, 0.1, 'sine', 0.04); },
  shown(s, [n, v]) { const f = up(523.25, SCALE[n % 8] + 12 * Math.floor((n / 8) % 2)); s.tone(f, 0.3, 'triangle', 0.09 * v); s.tone(f * 2, 0.34, 'sine', 0.04 * v); },
  fake(s) { s.tone(330, 0.3, 'square', 0.05, 110); s.tone(180, 0.36, 'triangle', 0.16, 70, 0.05); },
  tick(s, v) { s.tone(620, 0.07, 'triangle', 0.09 * v, 930); s.tone(930, 0.1, 'sine', 0.05 * v, 0, 0.06); },
  paint(s) { s.hiss(0.22, 500, 0.9, 0.3, 'lowpass', 0, 1500); s.tone(260, 0.18, 'sine', 0.2, 620); s.tone(620, 0.16, 'triangle', 0.07, 900, 0.09); },
  open(s) { [523, 659, 784, 1047].forEach((f, i) => s.tone(f, 0.24, 'triangle', 0.11, 0, i * 0.06)); s.tone(160, 0.45, 'sine', 0.16, 80, 0.05); },
  wings(s) { [523, 659, 784, 988, 1175, 1568].forEach((f, i) => s.tone(f, 0.3, 'sine', 0.08, 0, i * 0.05)); s.hiss(0.8, 500, 0.9, 0.14, 'bandpass', 0, 2400); },
  flap(s) { s.hiss(0.16, 420, 1.1, 0.07, 'bandpass', 0, 760); },
  landed(s) { [784, 659, 523].forEach((f, i) => s.tone(f, 0.18, 'triangle', 0.08, 0, i * 0.06)); },
  pop(s) { s.hiss(0.05, 2400, 0.7, 0.34); s.tone(520, 0.09, 'triangle', 0.16, 1500); },
  perfect(s) { [784, 988, 1175, 1568, 1976].forEach((f, i) => { s.tone(f, 0.34, 'triangle', 0.11, 0, i * 0.08); s.tone(f / 2, 0.34, 'sine', 0.06, 0, i * 0.08); }); },
  // obstacles, heard when they are near: v is how loud (0 to 1)
  whoosh(s, v) { s.hiss(0.34, 340, 1.6, 0.16 * v, 'bandpass', 0, 900); },
  flame(s, v) { s.hiss(0.42, 520, 0.8, 0.26 * v, 'lowpass', 0, 1300); s.tone(120, 0.3, 'sine', 0.12 * v, 70); },
  fireball(s, v) { s.tone(620, 0.24, 'sine', 0.07 * v, 180); s.hiss(0.2, 420, 0.8, 0.24 * v, 'lowpass', 0.14); },
  stomp(s, v) { s.tone(95, 0.22, 'sine', 0.42 * v, 42); s.hiss(0.12, 240, 0.8, 0.34 * v, 'lowpass'); },
  push(s, v) { s.hiss(0.16, 800, 1.4, 0.13 * v, 'bandpass', 0, 1500); s.tone(180, 0.1, 'triangle', 0.1 * v, 120, 0.05); },
  chomp(s, v) { s.tone(520, 0.05, 'square', 0.05 * v, 300); s.tone(300, 0.08, 'triangle', 0.16 * v, 150, 0.02); },
  bell(s, v) { [0, 0.3, 0.6, 0.9, 1.2, 1.5].forEach((t, i) => s.tone(i % 2 ? 988 : 1245, 0.24, 'triangle', 0.075 * v, 0, t)); },
  toot(s, v) { for (const t of [0, 0.34]) for (const f of [466, 587]) s.tone(f, 0.24, 'square', 0.022 * v, 0, t); },
};

export class Sounds {
  /** book: more sounds, for another game (hockey-sound.js). */
  constructor(get, book = {}) { this.get = get; this.book = { ...SOUNDS, ...book }; this.ac = null; this.out = null; this.noise = null; this.loops = null; this.chain = 0; this.tick = 0; }
  /** The app's sound, ready to use (it is thrown away and started again after the microphone was on). */
  wake() {
    const ac = this.get();
    if (!ac) return false;
    if (ac !== this.ac) {
      this.ac = ac;
      this.loops = null;
      try {
        const press = ac.createDynamicsCompressor();
        this.out = ac.createGain();
        this.out.gain.value = 1.5;
        this.out.connect(press).connect(ac.destination);
        const n = Math.floor(ac.sampleRate * 2), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        this.noise = b;
      } catch { this.ac = null; return false; }
    }
    return ac.state === 'running';
  }
  tone(f, d = 0.12, type = 'sine', v = 0.12, to = 0, at = 0) {
    const t = this.ac.currentTime + at, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + d + 0.03);
  }
  /** A burst of noise through a filter. */
  hiss(d, f, q, v, type = 'bandpass', at = 0, to = 0) {
    const t = this.ac.currentTime + at, s = this.ac.createBufferSource(), w = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noise;
    w.type = type;
    w.Q.value = q;
    w.frequency.setValueAtTime(f, t);
    if (to) w.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    s.connect(w).connect(g).connect(this.out);
    s.start(t, Math.random() * 1.2, d + 0.05);
  }
  play(name, value) {
    try { if (this.book[name] && this.wake()) this.book[name](this, value); } catch { /* no sound this time */ }
  }
  near(name, dist) { const v = clamp(1.25 - dist / 15, 0, 1); if (v > 0.04) this.play(name, v * v); }

  /* ---------- sounds that go on: rolling, wind, rumbling ---------- */
  /** A noise that goes on and on, silent until set() makes it louder. */
  loop(type, f, q) {
    const s = this.ac.createBufferSource(), w = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noise; s.loop = true;
    w.type = type; w.frequency.value = f; w.Q.value = q;
    g.gain.value = 0;
    s.connect(w).connect(g).connect(this.out);
    s.start(0, Math.random());
    return { s, w, g };
  }
  start() { this.loops = { roll: this.loop('bandpass', 220, 0.8), wind: this.loop('bandpass', 700, 0.7), rumble: this.loop('lowpass', 95, 0.6) }; }
  set(name, v, f) {
    const l = this.loops[name], t = this.ac.currentTime;
    l.g.gain.setTargetAtTime(v, t, 0.06);
    if (f) l.w.frequency.setTargetAtTime(f, t, 0.08);
  }
  frame(run, big = 0) {
    if (run.track.theme.road.style === 5) { const note = this.music(run); if (note >= 0) { this.roll(run, big); return note; } }
    return this.roll(run, big);
  }
  roll(run, big) {
    try {
      if (!this.wake()) return -1;
      if (!this.loops) this.start();
      const b = run.ball, v = Math.hypot(b.vx - b.sx, b.vy - b.sy, b.vz - b.sz), all = Math.hypot(b.vx, b.vy, b.vz), surf = run.seg?.surf, on = b.on && run.mode === 'roll' && !run.wait;
      const wood = run.track.theme.road.style === 0, wire = run.seg?.kind === 'wire', k = clamp(v / 11, 0, 1.3);
      this.set('roll', on ? k * (surf === 'ice' ? 0.035 : wire ? 0.05 : 0.12) : 0, surf === 'ice' ? 1700 + v * 90 : wire ? 1100 + v * 70 : surf === 'sticky' ? 130 : 130 + v * (wood ? 34 : 24));
      this.set('wind', clamp((all - 9) / 16, 0, 1) * 0.1 + (run.mode === 'tube' ? 0.06 : 0) + (run.mode === 'fly' || b.air > 0.3 ? 0.035 : 0), 480 + all * 38);
      this.set('rumble', clamp(big, 0, 1) * 0.55);
      // planks and joints in the road tick by
      const step = wood ? 1.4 : 2.8, n = Math.floor(run.s / step);
      if (on && n !== this.tick && v > 1 && (wood || run.track.theme.road.style === 3)) this.hiss(0.022, wood ? 700 : 1500, 1.5, 0.05 * clamp(v / 9, 0.2, 1), 'bandpass');
      this.tick = n;
    } catch { this.loops = null; }
    return -1;
  }
  /** The ball has rolled onto another bar of a Dream Sky road: the next note of its tune. */
  music(run) {
    if (run !== this.player) { this.player = run; this.bars = tuneOf(run.track.def.tune || TUNE_NAMES[(run.track.def.seed || 0) % TUNE_NAMES.length]); this.at = 0; this.last = null; }
    const b = run.ball, on = b.on && !run.on && run.mode === 'roll' && !run.wait && Math.hypot(b.vx, b.vy, b.vz) > 0.8, n = Math.floor(run.s * BAR) + run.road * 1000;
    if (!on || n === this.last) return -1;
    this.last = n;
    const q = this.bars[this.at++ % this.bars.length];
    this.play('bar', q);
    return q[0] == null ? -1 : ((q[0] % 12) + 12) % 12 / 2 | 0;
  }
  hush() { if (this.loops && this.ac) for (const l of Object.values(this.loops)) try { l.g.gain.setTargetAtTime(0, this.ac.currentTime, 0.05); } catch {} }
  stop() { if (this.loops) for (const l of Object.values(this.loops)) try { l.s.stop(); } catch {} this.loops = null; }
}
