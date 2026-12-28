/*
 * hockey-sound.js — the sounds of air hockey, made on the spot (no sound files) with the sound maker of Roll Along
 * (roll3-sound.js): the clack of the puck, the crowd, the horn, and everything that stands on the tables.
 *
 *   const snd = new HockeySounds(() => AudioContext or null)
 *   snd.play('hit', { v, mine })     one sound (see BOOK); v: how hard, 0 to 1
 *   snd.slide(speed, wind)           the puck gliding along, the wind blowing: once every frame
 */
import { Sounds } from './roll3-sound.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), any = (a, b) => a + Math.random() * (b - a);
const chord = (s, list, { d = 0.24, type = 'triangle', v = 0.11, gap = 0.07 } = {}) => list.forEach((f, i) => s.tone(f, d, type, v, 0, i * gap));
/** Everybody cheers: k is how much. */
function cheer(s, k = 1, at = 0) {
  s.hiss(1.5, 900, 0.5, 0.17 * k, 'bandpass', at, 1500); s.hiss(1.1, 2100, 0.7, 0.08 * k, 'bandpass', at + 0.05, 1500);
  for (let i = 0; i < 5 * k; i++) { const f = any(520, 980); s.tone(f, 0.28, 'sine', 0.022 * k, f * any(1.15, 1.5), at + any(0, 0.7)); }
}
const BOOK = {
  hit(s, { v = 0.5, mine = false } = {}) { // two hard things knock together
    const k = clamp(v, 0.12, 1), f = (mine ? 760 : 640) + k * 420;
    s.tone(f, 0.05 + k * 0.03, 'triangle', 0.1 + 0.2 * k, f * 0.55); s.tone(f * 2.1, 0.025, 'square', 0.02 + 0.03 * k, f);
    s.hiss(0.03, 2600 + k * 1800, 1, 0.1 + 0.22 * k);
    if (k > 0.55) s.tone(150, 0.12, 'sine', 0.26 * k, 60);
  },
  rail(s, v = 0.5) { const k = clamp(v, 0.1, 1); s.tone(330 + k * 120, 0.06, 'triangle', 0.05 + 0.13 * k, 200); s.hiss(0.03, 1300, 1, 0.04 + 0.12 * k); },
  post(s) { s.tone(1480, 0.5, 'sine', 0.09); s.tone(2210, 0.35, 'sine', 0.05); s.hiss(0.03, 3600, 1, 0.14); },
  knockout(s) { s.tone(900, 0.04, 'triangle', 0.14, 600); s.hiss(0.02, 3000, 1, 0.12); },
  drop(s) { s.tone(1100, 0.32, 'sine', 0.05, 420); }, // a new puck comes down
  land(s) { s.tone(210, 0.09, 'sine', 0.2, 90); s.hiss(0.05, 900, 1, 0.14); },
  puff(s) { s.hiss(0.3, 700, 0.8, 0.14, 'bandpass', 0, 2200); },
  whistle(s) { for (const t of [0, 0.16]) { s.tone(2100, 0.12, 'square', 0.014, 2180, t); s.tone(2240, 0.12, 'sine', 0.05, 2160, t); } },
  // goals
  goal(s, k = 1) { // the horn and a cheer
    for (const f of [311, 392, 466]) { s.tone(f, 0.7, 'sawtooth', 0.035 * k); s.tone(f, 0.75, 'triangle', 0.05 * k); }
    chord(s, [659, 784, 988, 1319], { v: 0.1 * k, gap: 0.08 }); cheer(s, k, 0.05);
  },
  letin(s) { s.tone(392, 0.2, 'triangle', 0.1, 330); s.tone(294, 0.34, 'triangle', 0.1, 220, 0.18); },
  cheer(s, k = 1) { cheer(s, k); },
  aww(s) { s.hiss(0.8, 700, 0.8, 0.09, 'bandpass', 0, 380); s.tone(440, 0.7, 'sine', 0.04, 300); },
  claps(s) { [0, 0.42, 0.84, 1.05, 1.26].forEach((t) => { for (let i = 0; i < 3; i++) s.hiss(0.05, any(1100, 1900), 1.2, 0.13, 'bandpass', t + any(0, 0.03)); }); },
  star(s, i = 0) { chord(s, [[784, 988], [988, 1175], [1175, 1568, 1976]][i] || [784], { v: 0.13, gap: 0.08, d: 0.34 }); s.hiss(0.3, 6500, 1, 0.03, 'highpass'); },
  crown(s) { chord(s, [523, 659, 784, 1047, 1319, 1568], { v: 0.12, gap: 0.09, d: 0.4 }); cheer(s, 0.8, 0.3); },
  lose(s) { chord(s, [523, 466, 440, 392], { v: 0.09, gap: 0.2, d: 0.34 }); },
  match(s) { chord(s, [523, 659, 784], { v: 0.11, gap: 0.1 }); s.tone(1047, 0.4, 'triangle', 0.1, 0, 0.32); cheer(s, 0.4, 0.2); },
  // things on the table
  drum(s) { s.tone(220, 0.24, 'sine', 0.3, 110); s.tone(440, 0.12, 'triangle', 0.1, 260); s.hiss(0.05, 1600, 1, 0.12); },
  gear(s) { s.tone(620, 0.3, 'triangle', 0.11, 600); s.tone(1240, 0.22, 'sine', 0.06, 1220); s.hiss(0.04, 3200, 1, 0.12); },
  starry(s) { chord(s, [1047, 1319, 1568], { v: 0.09, gap: 0.04, d: 0.24 }); },
  boing(s) { s.tone(190, 0.32, 'sine', 0.26, 520); s.tone(380, 0.2, 'triangle', 0.08, 760, 0.02); },
  cars(s) { s.tone(300, 0.08, 'triangle', 0.16, 190); s.tone(1175, 0.16, 'sine', 0.05, 0, 0.02); },
  tail(s) { s.tone(170, 0.16, 'sine', 0.26, 80); s.hiss(0.12, 380, 0.8, 0.16, 'lowpass'); },
  crackle(s, ice) { s.hiss(0.09, ice ? 4200 : 2300, 1, 0.2); s.tone(ice ? 1800 : 520, 0.06, 'triangle', 0.07, ice ? 1100 : 260); },
  shatter(s, ice) { for (let i = 0; i < 7; i++) { const f = any(ice ? 1500 : 500, ice ? 3400 : 1300); s.tone(f, 0.13, 'triangle', 0.05, f * 0.7, i * 0.022); } s.hiss(0.22, ice ? 5200 : 1900, 0.7, 0.26, 'bandpass', 0, ice ? 2600 : 700); },
  hatch(s) { s.hiss(0.1, 2300, 1, 0.22); [0.1, 0.24, 0.34].forEach((t, i) => s.tone(900 + i * 220, 0.1, 'sine', 0.12, 1500 + i * 200, t)); },
  grow(s) { s.tone(420, 0.14, 'triangle', 0.06, 700); },
  slam(s) { s.tone(160, 0.12, 'sine', 0.13, 90); s.hiss(0.06, 700, 1, 0.08); },
  squeak(s) { s.tone(880, 0.14, 'sine', 0.13, 1500); s.tone(1300, 0.2, 'sine', 0.08, 700, 0.13); },
  gust(s) { s.hiss(1.3, 420, 1.1, 0.14, 'bandpass', 0, 1100); },
  rumble(s) { s.hiss(1.5, 120, 0.7, 0.6, 'lowpass'); s.tone(58, 1.4, 'sawtooth', 0.09, 78); },
  erupt(s) { s.hiss(0.7, 900, 0.6, 0.6, 'lowpass', 0, 90); s.tone(130, 0.5, 'sine', 0.42, 40); s.tone(400, 0.6, 'sine', 0.07, 1300, 0.05); },
  fizz(s) { s.hiss(0.5, 5200, 0.8, 0.1, 'highpass'); },
  gong(s) { s.tone(130, 0.5, 'sine', 0.32, 118); s.tone(196, 0.4, 'triangle', 0.08); },
  zwip(s) { s.tone(1500, 0.2, 'sine', 0.13, 300); s.tone(300, 0.24, 'triangle', 0.1, 1700, 0.08); },
  ping(s) { s.tone(1319, 0.3, 'sine', 0.12); s.tone(1976, 0.22, 'sine', 0.05); },
  zoom(s) { s.hiss(0.42, 500, 1.1, 0.2, 'bandpass', 0, 3000); s.tone(260, 0.34, 'sawtooth', 0.045, 1100); },
  tock(s) { s.tone(520, 0.08, 'triangle', 0.13, 340); s.hiss(0.03, 1700, 1, 0.1); },
  clang(s) { s.tone(1760, 0.34, 'triangle', 0.06); s.tone(2637, 0.28, 'sine', 0.05); s.hiss(0.04, 5000, 1, 0.12); },
  // surprises
  blub(s) { s.tone(300, 0.14, 'sine', 0.1, 560); s.tone(420, 0.12, 'sine', 0.07, 800, 0.1); },
  gift(s) { s.hiss(0.05, 2400, 0.7, 0.3); chord(s, [784, 1047, 1319, 1568], { v: 0.1, gap: 0.05 }); },
  fire(s) { s.hiss(0.5, 700, 0.8, 0.34, 'bandpass', 0, 2600); s.tone(180, 0.4, 'sawtooth', 0.07, 520); },
  freeze(s) { [2093, 2637, 3136].forEach((f, i) => s.tone(f, 0.4, 'sine', 0.05, 0, i * 0.05)); s.hiss(0.4, 6000, 1, 0.06, 'highpass'); },
  shield(s) { s.tone(880, 0.3, 'sine', 0.13, 1320); s.tone(1760, 0.24, 'triangle', 0.05, 0, 0.03); },
  quack(s) { for (const t of [0, 0.15]) { s.tone(430, 0.11, 'sawtooth', 0.07, 300, t); s.tone(860, 0.09, 'square', 0.02, 610, t); } },
  // trick shots and number shoot
  pull(s, v = 0) { s.tone(180 + v * 320, 0.05, 'triangle', 0.06); },
  sling(s, v = 1) { s.tone(240, 0.22, 'sawtooth', 0.05 + 0.05 * v, 70); s.hiss(0.22, 600, 1, 0.12 + 0.14 * v, 'bandpass', 0, 2400); },
  swap(s) { s.tone(600, 0.07, 'triangle', 0.08, 900); },
  back(s) { s.hiss(0.35, 1500, 0.9, 0.1, 'bandpass', 0, 400); }, // the replay winds back
};

export class HockeySounds extends Sounds {
  constructor(get) { super(get, BOOK); }
  start() { this.loops = { slide: this.loop('bandpass', 1500, 0.6), wind: this.loop('bandpass', 520, 0.8) }; }
  slide(v, wind = 0) {
    try {
      if (!this.wake()) return;
      if (!this.loops) this.start();
      this.set('slide', clamp(v / 18, 0, 1) * 0.055, 900 + v * 130);
      this.set('wind', clamp(Math.abs(wind), 0, 1) * 0.1, 420 + Math.abs(wind) * 420);
    } catch { this.loops = null; }
  }
}
