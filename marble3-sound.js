/*
 * marble3-sound.js — the sounds of the 3D Marble Run, made on the spot (no sound files) with the sound maker of Roll Along.
 *
 * A machine is a music box: every piece a marble meets plays the next note of the tune of that place, so a longer machine
 * plays more of the tune. All the tunes are old enough to belong to everybody.
 *
 *   const snd = new MarbleSounds(() => AudioContext or null)
 *   snd.tune('garden')        another tune, from its first note        snd.next(loud)     its next note
 *   snd.play('boing', k)      one sound (see BOOK)
 */
import { Sounds } from './roll3-sound.js';
import { notesOf } from './hop3-sound.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), any = (a, b) => a + Math.random() * (b - a), up = (f, n) => f * 2 ** (n / 12);
const chord = (s, list, { d = 0.24, type = 'triangle', v = 0.11, gap = 0.07, at = 0 } = {}) => list.forEach((f, i) => s.tone(f, d, type, v, 0, at + i * gap));
const TUNE = { toy: 'twinkle', garden: 'macdonald', beach: 'row', sweets: 'london', dino: 'king', snow: 'jingle', space: 'elise', factory: 'cancan', tower: 'joy' };

const BOOK = {
  drop(s) { s.tone(420, 0.1, 'sine', 0.12, 260); s.hiss(0.04, 1400, 1, 0.08); },
  /** On wood. k: how hard. */
  tok(s, k = 1) { const f = any(300, 420); s.tone(f, 0.06, 'triangle', 0.13 * k, f * 0.6); s.hiss(0.03, 1700, 1.2, 0.12 * k); },
  bump(s, k = 1) { s.tone(any(200, 250), 0.09, 'triangle', 0.12 * k, 130); s.hiss(0.03, 1100, 1, 0.1 * k); },
  boing(s) { s.tone(190, 0.38, 'sine', 0.24, 760); s.tone(380, 0.26, 'triangle', 0.07, 1200, 0.02); },
  ding(s) { s.tone(1568, 0.6, 'sine', 0.15); s.tone(3136, 0.35, 'sine', 0.045); s.tone(2349, 0.7, 'sine', 0.06, 0, 0.02); },
  press(s) { s.tone(520, 0.05, 'square', 0.06, 380); s.tone(980, 0.16, 'triangle', 0.13, 0, 0.05); },
  /** Trapdoors open. */
  open(s) { for (let i = 0; i < 3; i++) s.tone(240 - i * 30, 0.05, 'square', 0.045, 150, i * 0.05); s.tone(130, 0.24, 'sine', 0.24, 60, 0.12); chord(s, [659, 988], { v: 0.1, at: 0.14 }); },
  load(s) { [0, 0.2, 0.38, 0.52].forEach((t, i) => s.tone(620 + i * 170, 0.05, 'square', 0.035, 0, t)); s.hiss(0.6, 500, 1.2, 0.06, 'bandpass', 0.05, 1600); },
  boom(s) { s.hiss(0.6, 1100, 0.6, 0.5, 'lowpass', 0, 90); s.tone(170, 0.4, 'sine', 0.4, 42); s.tone(500, 0.6, 'sine', 0.07, 1500, 0.04); for (let i = 0; i < 5; i++) s.tone(any(900, 2200), 0.08, 'triangle', 0.04, 0, any(0.05, 0.4)); },
  dive(s) { s.tone(360, 0.18, 'sine', 0.16, 150); s.hiss(0.2, 700, 0.8, 0.14, 'lowpass', 0, 300); },
  paint(s) { s.tone(260, 0.2, 'sine', 0.2, 640); s.hiss(0.2, 500, 0.9, 0.22, 'lowpass', 0, 1500); s.tone(620, 0.16, 'triangle', 0.08, 930, 0.08); },
  flip(s) { s.tone(700, 0.04, 'square', 0.05, 420); s.tone(330, 0.08, 'triangle', 0.16, 210, 0.05); },
  twin(s) { chord(s, [784, 1175, 1568], { d: 0.2, v: 0.11, gap: 0.05 }); },
  hold(s) { s.tone(260, 0.08, 'triangle', 0.12, 190); },
  slip(s) { s.tone(640, 0.2, 'sine', 0.1, 260); },
  door(s) { s.tone(880, 0.34, 'sine', 0.12, 220); s.tone(1320, 0.3, 'sine', 0.05, 330, 0.03); s.hiss(0.34, 1800, 1.4, 0.06, 'bandpass', 0, 500); },
  exit(s) { s.tone(240, 0.28, 'sine', 0.13, 940); s.tone(1175, 0.24, 'triangle', 0.06, 1568, 0.14); },
  lift(s) { for (let i = 0; i < 7; i++) s.tone(300 + i * 55, 0.07, 'triangle', 0.075, 340 + i * 55, i * 0.12); s.tone(170, 0.8, 'sine', 0.06, 340); },
  liftOut(s) { s.tone(988, 0.16, 'triangle', 0.1); },
  grab(s) { s.tone(230, 0.22, 'sawtooth', 0.05, 900); s.tone(900, 0.07, 'square', 0.05, 700, 0.2); s.tone(140, 0.4, 'sine', 0.07, 150, 0.1); },
  let(s) { s.tone(720, 0.12, 'sine', 0.1, 360); },
  loop(s) { s.tone(330, 0.85, 'sine', 0.13, 1320); s.tone(495, 0.7, 'triangle', 0.05, 1760, 0.08); s.hiss(0.9, 700, 0.9, 0.12, 'bandpass', 0, 2600); },
  slow(s) { s.tone(520, 0.5, 'sine', 0.12, 260); },
  tip(s) { s.tone(210, 0.16, 'sawtooth', 0.04, 330); s.tone(120, 0.14, 'sine', 0.24, 70, 0.04); },
  fling(s) { s.tone(330, 0.4, 'sine', 0.17, 1180); s.hiss(0.3, 700, 1, 0.09, 'bandpass', 0, 2400); },
  /** One domino after the other: s seconds from the first to the last. */
  domino(s, d = 1.3) { const N = [0, 2, 4, 5, 7, 9, 11, 12]; N.forEach((n, i) => { const t = (i / 7) * d; s.tone(up(523, n), 0.1, 'triangle', 0.1, 0, t); s.hiss(0.03, 2300, 1.2, 0.1, 'bandpass', t); }); },
  sink(s) { s.tone(260, 0.24, 'sine', 0.17, 120); s.tone(420, 0.14, 'sine', 0.08, 200, 0.05); },
  spit(s) { s.tone(300, 0.12, 'triangle', 0.13, 190); s.tone(190, 0.22, 'triangle', 0.13, 420, 0.1); },
  /** Into the bucket, n of so many. */
  cup(s, [n, of] = [1, 1]) { const f = up(784, [0, 4, 7, 12, 16][clamp(of > 4 ? Math.round((n / of) * 4) : n - 1 + (n === of ? 1 : 0), 0, 4)]); s.tone(f, 0.3, 'triangle', 0.15); s.tone(f * 2, 0.34, 'sine', 0.06, 0, 0.02); s.tone(150, 0.12, 'sine', 0.2, 80); },
  whoosh(s) { s.hiss(0.7, 480, 1.1, 0.14, 'bandpass', 0, 1150); },
  floor(s) { s.tone(150, 0.2, 'sine', 0.24, 62); s.tone(330, 0.26, 'triangle', 0.08, 196, 0.12); },
  star(s, i = 0) { chord(s, [[988, 1319], [1175, 1568], [1319, 1760, 2349]][i] || [988], { v: 0.13, gap: 0.07, d: 0.3 }); s.hiss(0.3, 6500, 1, 0.03, 'highpass'); },
  won(s) { chord(s, [523, 659, 784, 1047, 1319], { d: 0.3, v: 0.13, gap: 0.09 }); s.tone(1568, 0.7, 'triangle', 0.1, 0, 0.5); s.tone(262, 0.7, 'sine', 0.12, 0, 0.45); },
  crown(s) { chord(s, [523, 659, 784, 1047, 1319, 1568], { v: 0.12, gap: 0.09, d: 0.4 }); },
  cheer(s, k = 1) { s.hiss(1.5, 900, 0.5, 0.15 * k, 'bandpass', 0, 1500); s.hiss(1.1, 2100, 0.7, 0.07 * k, 'bandpass', 0.05, 1500); for (let i = 0; i < 5 * k; i++) { const f = any(520, 980); s.tone(f, 0.28, 'sine', 0.022 * k, f * any(1.15, 1.5), any(0, 0.7)); } },
  oh(s) { s.tone(520, 0.4, 'sine', 0.09, 300); s.tone(780, 0.34, 'sine', 0.035, 450, 0.02); },
  /** In the hand: picked up, put down with a click, turned, put back. */
  pick(s) { s.tone(520, 0.07, 'triangle', 0.09, 740); },
  snap(s) { s.tone(880, 0.04, 'square', 0.06, 620); s.tone(330, 0.09, 'triangle', 0.2, 230, 0.02); s.hiss(0.03, 2400, 1, 0.16, 'bandpass', 0.01); },
  turn(s) { s.tone(440, 0.05, 'square', 0.04, 560); s.tone(660, 0.09, 'triangle', 0.12, 0, 0.05); },
  back(s) { s.tone(560, 0.12, 'triangle', 0.1, 300); },
  no(s) { s.tone(330, 0.13, 'triangle', 0.1); s.tone(262, 0.2, 'triangle', 0.1, 0, 0.12); },
  hint(s) { chord(s, [659, 880, 1175], { d: 0.22, type: 'sine', v: 0.11, gap: 0.09 }); },
  num(s, n = 1) { const f = up(523, [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17][clamp(n - 1, 0, 10)]); s.tone(f, 0.35, 'triangle', 0.15); s.tone(f * 2, 0.4, 'sine', 0.05); },
  /** Keep it rolling. */
  plop(s) { s.tone(700, 0.34, 'sine', 0.13, 150); s.hiss(0.24, 700, 0.8, 0.18, 'lowpass', 0.24, 200); },
  metre(s, n = 1) { chord(s, [784, 988, 1175, 1568].map((f) => up(f, Math.min(9, n * 2))), { d: 0.18, v: 0.09, gap: 0.05 }); },
  hurry(s) { s.tone(880, 0.05, 'square', 0.035); },
  over(s) { chord(s, [523, 440, 349, 262], { d: 0.28, v: 0.12, gap: 0.16 }); },
  best(s) { chord(s, [659, 784, 988, 1319, 1568, 1976], { d: 0.32, v: 0.12, gap: 0.08 }); s.hiss(1.4, 1000, 0.5, 0.12, 'bandpass', 0.2, 1600); },
  /** The dinosaurs. */
  roar(s) { s.tone(170, 0.5, 'sawtooth', 0.1, 92); s.tone(120, 0.55, 'square', 0.05, 70); s.hiss(0.5, 420, 0.8, 0.2, 'lowpass'); },
  gulp(s) { s.tone(300, 0.16, 'sine', 0.2, 110); s.tone(170, 0.14, 'sine', 0.2, 320, 0.2); },
  burp(s) { s.tone(110, 0.34, 'sawtooth', 0.13, 78); s.tone(150, 0.3, 'square', 0.05, 96, 0.02); s.hiss(0.3, 300, 0.9, 0.2, 'lowpass'); },
  crack(s) { for (let i = 0; i < 3; i++) s.hiss(0.04, any(1800, 3000), 1.2, 0.2, 'bandpass', i * 0.08); chord(s, [1047, 1319, 1568], { d: 0.16, v: 0.09, at: 0.26 }); },
  toot(s) { s.tone(330, 0.3, 'triangle', 0.13, 440); s.tone(440, 0.34, 'triangle', 0.1, 330, 0.28); },
  rumble(s) { s.hiss(1, 240, 0.8, 0.4, 'lowpass', 0, 420); s.tone(62, 0.9, 'sine', 0.24, 90); },
};

export class MarbleSounds extends Sounds {
  constructor(get) { super(get, BOOK); this.at = 0; this.list = notesOf('twinkle'); this.music = true; this.silent = false; }
  play(name, value) { if (!this.silent) super.play(name, value); }
  /** The tune of a place, from its first note. */
  tune(place) { this.list = notesOf(TUNE[place] || 'twinkle'); this.at = 0; }
  next(loud = 1) {
    if (this.silent || !this.music || !this.wake()) return;
    const f = up(523.25, this.list[this.at++ % this.list.length]);
    this.tone(f, 0.5, 'triangle', 0.12 * loud); this.tone(f * 4, 0.08, 'sine', 0.045 * loud); this.tone(f * 2, 0.36, 'sine', 0.035 * loud);
  }
}
