/*
 * hop3-sound.js — the sounds of Fruit Hop, made on the spot (no sound files) with the sound maker of Roll Along.
 *
 * The run is the music: there is a soft beat under it (a hop takes exactly one beat), and every hop and every squash plays
 * the next note of the tune of that place. All the tunes are old enough to belong to everybody.
 *
 *   const snd = new HopSounds(() => AudioContext or null)
 *   snd.tune('beach')         another tune          snd.next(loud)     its next note
 *   snd.beat(n)               the drum and the bass, on beat n
 *   snd.play('squash', k)     one sound (see BOOK)
 */
import { Sounds, tuneOf, TUNES } from './roll3-sound.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), any = (a, b) => a + Math.random() * (b - a), up = (f, n) => f * 2 ** (n / 12);
const chord = (s, list, { d = 0.24, type = 'triangle', v = 0.11, gap = 0.07 } = {}) => list.forEach((f, i) => s.tone(f, d, type, v, 0, i * gap));

/* One word a note (as in roll3-sound.js); how long they are doesn't matter here: the feet say when the next one comes. */
const NOTES = {
  macdonald: `G G G D E E D B B A A G D G G G D E E D B B A A G D D G G G D D G G G G G G G G G G G G G G G D E E D B B A A G`,
  jingle: `E E E E E E E G C D E F F F F F E E E E D D E D G E E E E E E E G C D E F F F F F E E E G G F D C`,
  jacques: `C D E C C D E C E F G E F G G A G F E C G A G F E C C G, C C G, C`,
  oldman: `G E G G E G A G F E D E F E F G C C C C C D E F G G D D F E D C`,
  london: `G A G F E F G D E F E F G G A G F E F G D G E C`,
};
const TUNE_OF = { orchard: 'macdonald', beach: 'row', jungle: 'cancan', dino: 'king', snow: 'jingle', market: 'twinkle', clouds: 'joy', mine: 'elise', numbers: 'oldman', cafe: 'london', '': 'london' };
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const read = (t) => t.trim().split(/\s+/).map((w) => { const m = /^([A-G])([#b]?)([',]?)$/.exec(w); return STEPS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (m[3] === "'" ? 12 : m[3] === ',' ? -12 : 0); });
const known = new Map();
/** The notes of a place's tune: semitones above the C in the middle. */
export function notesOf(place) {
  const name = TUNE_OF[place] || (NOTES[place] || TUNES[place] ? place : 'london');
  if (!known.has(name)) known.set(name, NOTES[name] ? read(NOTES[name]) : tuneOf(name).map((q) => q[0]).filter((n) => n != null));
  return known.get(name);
}
/** What the bass plays: four beats of each. */
const BASS = [0, 0, 5, 0, -5, 0, 5, -5];

const BOOK = {
  hop(s) { s.tone(300, 0.13, 'sine', 0.07, 560); },
  double(s) { s.tone(480, 0.2, 'triangle', 0.09, 1050); s.hiss(0.14, 900, 1, 0.05, 'bandpass', 0, 2200); },
  land(s) { s.tone(140, 0.07, 'sine', 0.1, 80); s.hiss(0.05, 700, 1, 0.05); },
  /** k: how big the fruit is. */
  squash(s, k = 1) { s.hiss(0.18, 900 - k * 200, 0.8, 0.6, 'lowpass', 0, 260); s.hiss(0.09, 2600, 0.9, 0.24, 'bandpass', 0.015, 1000); s.tone(290 - k * 60, 0.14, 'sine', 0.3, 80); if (k > 1.2) { s.tone(110, 0.22, 'sine', 0.24, 50); s.hiss(0.22, 900, 0.7, 0.16, 'bandpass', 0.03, 300); } },
  super(s) { s.tone(260, 0.4, 'sine', 0.2, 1250); s.tone(520, 0.34, 'triangle', 0.08, 1900, 0.03); s.hiss(0.3, 800, 1, 0.08, 'bandpass', 0, 3000); },
  tramp(s) { s.tone(170, 0.42, 'sine', 0.24, 900); s.tone(340, 0.3, 'triangle', 0.08, 1400, 0.02); },
  splash(s, k = 1) { s.hiss(0.32, 900, 0.7, 0.2 * k, 'bandpass', 0, 2300); s.hiss(0.5, 2600, 0.8, 0.09 * k, 'highpass', 0.05); s.tone(320, 0.16, 'sine', 0.1 * k, 120); },
  pop(s) { s.hiss(0.05, 2400, 0.7, 0.3); s.tone(520, 0.09, 'triangle', 0.16, 1500); },
  gold(s) { [1047, 1319, 1568, 2093, 2637].forEach((f, i) => { s.tone(f, 0.34, 'triangle', 0.11, 0, i * 0.06); s.tone(f * 1.5, 0.3, 'sine', 0.035, 0, i * 0.06 + 0.03); }); },
  heart(s) { chord(s, [659, 880, 1047, 1319], { d: 0.2, v: 0.12, gap: 0.07 }); },
  bonk(s) { s.tone(210, 0.2, 'sine', 0.26, 90); s.hiss(0.07, 900, 1, 0.2); s.tone(900, 0.09, 'triangle', 0.08, 400); },
  no(s) { s.tone(330, 0.14, 'triangle', 0.1); s.tone(247, 0.24, 'triangle', 0.1, 0, 0.13); },
  spill(s) { s.tone(700, 0.28, 'sine', 0.1, 240); s.hiss(0.2, 1200, 0.9, 0.08, 'bandpass', 0.08, 500); },
  /** One more in the glass: n of them now, out of so many. */
  glass(s, [n, of]) { const f = up(523.25, [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24][clamp(Math.round((n / of) * 12), 0, 14)]); s.tone(f, 0.3, 'triangle', 0.12, 0, 0.05); s.tone(f * 2, 0.36, 'sine', 0.05, 0, 0.05); s.tone(420 + n * 14, 0.09, 'sine', 0.09, 900, 0.02); },
  done(s) { chord(s, [523, 659, 784, 1047, 1319], { d: 0.3, v: 0.12, gap: 0.08 }); },
  /** Five, ten, fifteen in a row. */
  chain(s, n = 5) { const k = up(1, Math.min(12, (n / 5 - 1) * 3)); chord(s, [784 * k, 988 * k, 1175 * k, 1568 * k], { d: 0.2, v: 0.1, gap: 0.05 }); },
  vine(s) { s.hiss(0.9, 380, 1.1, 0.16, 'bandpass', 0, 1100); s.tone(392, 0.5, 'sine', 0.07, 780); },
  roar(s) { s.tone(170, 0.5, 'sawtooth', 0.1, 92); s.tone(120, 0.55, 'square', 0.05, 70); s.hiss(0.5, 420, 0.8, 0.2, 'lowpass'); },
  crunch(s) { for (let i = 0; i < 4; i++) s.hiss(0.05, any(900, 2200), 1.2, 0.18, 'bandpass', i * 0.045); s.tone(150, 0.16, 'sine', 0.2, 70); },
  stomp(s, k = 1) { s.tone(92, 0.13, 'sine', 0.2 * k, 48); s.hiss(0.06, 260, 0.8, 0.14 * k, 'lowpass'); },
  rail(s) { s.tone(300, 0.04, 'triangle', 0.05, 200); s.tone(260, 0.04, 'triangle', 0.05, 180, 0.07); },
  glide(s) { s.hiss(0.5, 1500, 0.6, 0.05, 'bandpass', 0, 1100); },
  flap(s) { s.hiss(0.16, 420, 1.1, 0.12, 'bandpass', 0, 860); s.tone(392, 0.14, 'sine', 0.06, 560); },
  bell(s) { s.tone(1568, 0.5, 'sine', 0.12); s.tone(2349, 0.6, 'sine', 0.07, 0, 0.08); },
  gate(s) { chord(s, [523, 659, 784, 988, 1175, 1568], { d: 0.36, type: 'sine', v: 0.1, gap: 0.05 }); s.hiss(0.8, 900, 0.9, 0.1, 'bandpass', 0, 3600); },
  flag(s) { chord(s, [784, 988, 1319, 1568], { d: 0.18, type: 'square', v: 0.035, gap: 0.08 }); s.hiss(1, 1200, 0.5, 0.08, 'bandpass', 0.1, 1700); },
  best(s) { chord(s, [659, 784, 988, 1319, 1568, 1976], { d: 0.32, v: 0.12, gap: 0.08 }); s.hiss(1.4, 1000, 0.5, 0.12, 'bandpass', 0.2, 1600); },
  whirr(s, d = 1.4) { s.tone(118, d, 'sawtooth', 0.07, 178); s.tone(236, d, 'square', 0.025, 356); s.hiss(d, 700, 0.7, 0.16, 'bandpass', 0, 1500); },
  blop(s, n = 0) { const f = up(330, [0, 4, 7, 12, 16, 19, 24, 28][n % 8]); s.tone(f, 0.12, 'sine', 0.16, f * 1.8); s.hiss(0.05, 700, 1, 0.08); },
  slurp(s) { for (let i = 0; i < 7; i++) s.hiss(0.09, 700 + i * 130, 2.2, 0.13, 'bandpass', i * 0.11, 1500 + i * 120); s.tone(300, 0.8, 'sine', 0.04, 760); },
  aah(s) { s.tone(620, 0.5, 'sine', 0.09, 420, 0); s.tone(930, 0.45, 'sine', 0.04, 640, 0.02); },
  cheer(s, k = 1) { s.hiss(1.5, 900, 0.5, 0.17 * k, 'bandpass', 0, 1500); s.hiss(1.1, 2100, 0.7, 0.08 * k, 'bandpass', 0.05, 1500); for (let i = 0; i < 5 * k; i++) { const f = any(520, 980); s.tone(f, 0.28, 'sine', 0.022 * k, f * any(1.15, 1.5), any(0, 0.7)); } },
  star(s, i = 0) { chord(s, [[784, 988], [988, 1175], [1175, 1568, 1976]][i] || [784], { v: 0.13, gap: 0.08, d: 0.34 }); s.hiss(0.3, 6500, 1, 0.03, 'highpass'); },
  crown(s) { chord(s, [523, 659, 784, 1047, 1319, 1568], { v: 0.12, gap: 0.09, d: 0.4 }); },
  over(s) { chord(s, [523, 440, 349, 262], { d: 0.28, v: 0.12, gap: 0.16 }); },
  toss(s) { s.tone(360, 0.22, 'sine', 0.12, 820); s.hiss(0.16, 700, 1, 0.07, 'bandpass', 0, 1800); },
  /** Tapped on the mat, just right. n: how many in a row. */
  good(s, n = 1) { const f = up(784, [0, 2, 4, 7, 9, 12, 14, 16][clamp(n - 1, 0, 7)]); s.tone(f, 0.16, 'triangle', 0.13); s.tone(f * 1.5, 0.22, 'sine', 0.07, 0, 0.06); },
  /** The world waits for you. */
  wait(s) { s.tone(620, 0.1, 'sine', 0.09, 760); s.tone(620, 0.1, 'sine', 0.07, 760, 0.16); },
  rocket(s) { s.hiss(3.4, 240, 0.6, 0.42, 'lowpass', 0, 900); s.hiss(3, 900, 0.7, 0.14, 'bandpass', 0.2, 2600); s.tone(70, 3, 'sawtooth', 0.07, 190); },
  tick(s, i = 0) { s.tone(up(392, i), 0.09, 'square', 0.05); s.tone(up(784, i), 0.12, 'sine', 0.08); },
  /* the presents in the café */
  piano(s, n = 0) { const f = up(523.25, n); s.tone(f, 0.7, 'triangle', 0.17); s.tone(f * 2, 0.4, 'sine', 0.05); s.tone(f * 3, 0.18, 'sine', 0.025); },
  drum(s, i = 0) { s.tone(i % 2 ? 150 : 120, 0.24, 'sine', 0.34, 55); s.hiss(0.09, 500, 0.8, 0.22, 'lowpass'); },
  toot(s) { for (const [t, d] of [[0, 0.18], [0.28, 0.5]]) for (const f of [466, 587, 698]) s.tone(f, d, 'square', 0.028, 0, t); for (let i = 0; i < 6; i++) s.hiss(0.09, 700, 0.9, 0.13, 'bandpass', 0.9 + i * 0.17); },
  clop(s) { for (let i = 0; i < 6; i++) s.tone(i % 2 ? 620 : 780, 0.05, 'square', 0.05, 400, i * 0.16); },
  beep(s) { [880, 1320, 990, 1760].forEach((f, i) => s.tone(f, 0.09, 'square', 0.045, 0, i * 0.11)); },
  tweet(s) { for (let i = 0; i < 5; i++) s.tone(any(2300, 2900), 0.09, 'sine', 0.09, any(3200, 3800), i * 0.14); },
  boom(s) { s.hiss(0.7, 420, 0.7, 0.3, 'lowpass', 0, 90); for (let i = 0; i < 7; i++) s.hiss(0.05, any(3000, 6000), 1.2, 0.05, 'bandpass', 0.2 + i * 0.07); },
  swap(s) { chord(s, [523, 784, 659, 988], { d: 0.16, v: 0.11, gap: 0.09 }); },
  ready(s, i = 0) { s.tone([523, 523, 784][i] || 523, i > 1 ? 0.34 : 0.13, 'triangle', 0.13); },
};

export class HopSounds extends Sounds {
  constructor(get) { super(get, BOOK); this.at = 0; this.list = notesOf('orchard'); this.music = true; this.silent = false; this.key = 0; }
  play(name, value) { if (!this.silent) super.play(name, value); }
  /** The tune of a place, from its first note. */
  tune(place) { const l = notesOf(place); if (l === this.list) return; this.list = l; this.at = 0; }
  /** The next note of the tune: a hop plays it softly, a squash loudly. */
  next(loud = 1) {
    if (this.silent || !this.music || !this.wake()) return;
    const n = this.list[this.at++ % this.list.length], f = up(523.25, n + this.key);
    this.tone(f, 0.34, 'triangle', 0.075 * loud); this.tone(f * 4, 0.07, 'sine', 0.028 * loud); this.tone(f * 2, 0.24, 'sine', 0.022 * loud);
  }
  /** Drum and bass. */
  beat(n) {
    if (this.silent || !this.music || !this.wake()) return;
    const bar = Math.floor(n / 4) % BASS.length, k = ((n % 4) + 4) % 4, f = up(130.8, BASS[(bar + BASS.length) % BASS.length] + (k === 2 ? 7 : k === 3 ? 4 : 0) + this.key);
    this.tone(f, 0.24, 'triangle', k ? 0.06 : 0.09); this.tone(f / 2, 0.2, 'sine', 0.06);
    if (k % 2 === 0) this.tone(96, 0.09, 'sine', 0.14, 48); else this.hiss(0.045, 5200, 0.8, 0.045, 'highpass');
  }
}
