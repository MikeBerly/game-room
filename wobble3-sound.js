/*
 * wobble3-sound.js — the sounds of the 3D Wobble Bridge, made on the spot (no sound files). Everybody who walks across plays
 * the tune of the place with their steps, one note for every plank and a bit; when it creaks the music stops.
 *
 *   snd.tune('garden')    another tune        snd.next(loud)   its next note        snd.play('splash', k)   see BOOK
 */
import { Sounds } from './roll3-sound.js';
import { notesOf } from './hop3-sound.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), any = (a, b) => a + Math.random() * (b - a), up = (f, n) => f * 2 ** (n / 12);
const chord = (s, list, { d = 0.24, type = 'triangle', v = 0.11, gap = 0.07, at = 0 } = {}) => list.forEach((f, i) => s.tone(f, d, type, v, 0, at + i * gap));
const TUNE = { garden: 'macdonald', beach: 'row', sweets: 'london', toy: 'twinkle', dino: 'king', snow: 'jingle', mill: 'cancan', space: 'elise', pile: 'joy', number: 'twinkle' };

const BOOK = {
  /** Somebody is sent; how heavy. */
  ready(s, m = 1) { const f = 620 - m * 60; s.tone(f, 0.09, 'triangle', 0.13, f * 1.5); s.tone(f * 1.5, 0.12, 'triangle', 0.09, f * 2, 0.08); },
  step(s, m = 1) { const f = 300 - m * 30; s.tone(f, 0.09, 'triangle', 0.13 + m * 0.012, f * 0.6); s.hiss(0.04, 1200 - m * 120, 1, 0.1); },
  tap(s) { s.tone(520, 0.06, 'triangle', 0.08, 700); },
  halt(s) { s.tone(480, 0.12, 'triangle', 0.1, 330); },
  /** Wood under strain. k: how near it is (0 to 1). */
  creak(s, k = 0.5) { const f = 150 + 90 * k + any(-14, 14); s.tone(f, 0.22, 'sawtooth', 0.035 + 0.03 * k, f * any(1.2, 1.5)); s.tone(f * 2.02, 0.17, 'square', 0.012 + 0.012 * k, f * 2.6, 0.04); s.hiss(0.14, 900 + 500 * k, 3, 0.05); },
  tick(s, k = 0) { s.tone(660 + 260 * k, 0.07, 'square', 0.03 + 0.02 * k); },
  phew(s) { s.tone(520, 0.12, 'triangle', 0.1); s.tone(784, 0.2, 'triangle', 0.12, 0, 0.1); },
  tip(s) { s.tone(420, 0.55, 'sine', 0.16, 130); s.hiss(0.5, 500, 1.2, 0.12, 'bandpass', 0, 1500); },
  splash(s, k = 1) { s.hiss(0.7, 900, 0.5, 0.42 * k, 'lowpass', 0, 200); s.hiss(0.5, 2600, 0.7, 0.13 * k, 'bandpass', 0.04, 900); s.tone(230, 0.28, 'sine', 0.2 * k, 70); for (let i = 0; i < 5; i++) s.tone(any(500, 1100), 0.07, 'sine', 0.05 * k, any(900, 1500), any(0.25, 0.8)); },
  hook(s, n = 1) { s.tone(1250 - n * 90, 0.05, 'square', 0.04, 900); s.tone(340 - n * 34, 0.16, 'triangle', 0.2, 200, 0.02); s.tone(2100, 0.22, 'sine', 0.03, 0, 0.02); },
  unhook(s) { s.tone(420, 0.09, 'triangle', 0.12, 640); s.tone(1700, 0.12, 'sine', 0.03, 0, 0.03); },
  pick(s) { s.tone(520, 0.07, 'triangle', 0.09, 740); },
  back(s) { s.tone(560, 0.12, 'triangle', 0.1, 300); },
  no(s) { s.tone(330, 0.13, 'triangle', 0.1); s.tone(262, 0.2, 'triangle', 0.1, 0, 0.12); },
  roll(s) { s.hiss(0.5, 260, 1.4, 0.2, 'lowpass', 0, 420); s.tone(96, 0.4, 'sine', 0.12, 120); },
  /** Somebody is across: the n-th. */
  home(s, n = 1) { const f = up(523, [0, 2, 4, 5, 7, 9, 11, 12, 14, 16][clamp(n - 1, 0, 9)]); s.tone(f, 0.26, 'triangle', 0.15); s.tone(f * 1.5, 0.3, 'triangle', 0.08, 0, 0.09); s.tone(f * 2, 0.34, 'sine', 0.05, 0, 0.09); },
  star(s) { chord(s, [988, 1319, 1760, 2349], { v: 0.13, gap: 0.07, d: 0.3 }); s.hiss(0.4, 6500, 1, 0.03, 'highpass'); },
  won(s) { chord(s, [523, 659, 784, 1047, 1319], { d: 0.3, v: 0.13, gap: 0.09 }); s.tone(1568, 0.7, 'triangle', 0.1, 0, 0.5); s.tone(262, 0.7, 'sine', 0.12, 0, 0.45); },
  pop(s, i = 0) { chord(s, [[784, 988], [880, 1175], [988, 1319, 1568]][i] || [784], { d: 0.24, v: 0.13, gap: 0.06 }); },
  crown(s) { chord(s, [523, 659, 784, 1047, 1319, 1568], { v: 0.12, gap: 0.09, d: 0.4 }); },
  cheer(s, k = 1) { s.hiss(1.5, 900, 0.5, 0.15 * k, 'bandpass', 0, 1500); s.hiss(1.1, 2100, 0.7, 0.07 * k, 'bandpass', 0.05, 1500); for (let i = 0; i < 5 * k; i++) { const f = any(520, 980); s.tone(f, 0.28, 'sine', 0.022 * k, f * any(1.15, 1.5), any(0, 0.7)); } },
  hint(s) { chord(s, [659, 880, 1175], { d: 0.22, type: 'sine', v: 0.11, gap: 0.09 }); },
  gull(s) { for (let i = 0; i < 3; i++) s.tone(1150, 0.16, 'sawtooth', 0.026, 820, i * 0.2); },
  flap(s) { for (let i = 0; i < 4; i++) s.hiss(0.05, 900, 1, 0.13, 'bandpass', i * 0.09); s.tone(1300, 0.16, 'sawtooth', 0.026, 900, 0.05); },
  inhale(s) { s.hiss(1.4, 400, 1.6, 0.13, 'bandpass', 0, 1700); s.tone(260, 1.2, 'sine', 0.035, 560); },
  wind(s) { s.hiss(3.4, 900, 1.1, 0.2, 'bandpass', 0, 420); s.hiss(3, 500, 0.8, 0.12, 'lowpass', 0.2, 300); },
  /** Pile them up. */
  land(s, m = 1) { const f = 260 - m * 26; s.tone(f, 0.15, 'triangle', 0.18, f * 0.55); s.tone(f * 3, 0.14, 'sine', 0.06, f * 4.2, 0.03); },
  puff(s) { s.hiss(0.16, 1500, 1, 0.16, 'bandpass', 0, 500); s.tone(900, 0.09, 'square', 0.03, 300); },
  drop(s) { s.tone(900, 0.3, 'sine', 0.09, 360); },
  row(s) { chord(s, [659, 784, 988, 1175, 1319, 1568], { d: 0.24, v: 0.12, gap: 0.06 }); s.hiss(0.8, 1400, 0.6, 0.08, 'bandpass', 0.1, 2400); },
  over(s) { chord(s, [523, 440, 349, 262], { d: 0.28, v: 0.12, gap: 0.16 }); },
  best(s) { chord(s, [659, 784, 988, 1319, 1568, 1976], { d: 0.32, v: 0.12, gap: 0.08 }); s.hiss(1.4, 1000, 0.5, 0.12, 'bandpass', 0.2, 1600); },
  hurry(s) { s.tone(880, 0.05, 'square', 0.03); },
  num(s, n = 1) { const f = up(523, [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17][clamp(n - 1, 0, 10)]); s.tone(f, 0.35, 'triangle', 0.15); s.tone(f * 2, 0.4, 'sine', 0.05); },
  level(s) { chord(s, [784, 1175, 1568], { d: 0.5, type: 'sine', v: 0.14, gap: 0.05 }); },
};
export class WobbleSounds extends Sounds {
  constructor(get) { super(get, BOOK); this.n = 0; this.list = notesOf('twinkle'); this.music = true; this.silent = false; }
  play(name, value) { if (!this.silent) super.play(name, value); }
  tune(place) { this.list = notesOf(TUNE[place] || 'twinkle'); this.n = 0; }
  next(loud = 1) { if (this.silent || !this.music || !this.wake()) return; const f = up(523.25, this.list[this.n++ % this.list.length]); this.tone(f, 0.45, 'triangle', 0.1 * loud); this.tone(f * 4, 0.08, 'sine', 0.035 * loud); this.tone(f * 2, 0.34, 'sine', 0.03 * loud); }
}
