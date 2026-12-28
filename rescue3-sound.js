/*
 * rescue3-sound.js — the sounds of Rescue Team, made on the spot (no sound files) with the sound maker of Roll Along
 * (roll3-sound.js): bridges, lifts, water, the friends' bubbles, and the horns to earn.
 *
 *   const snd = new RescueSounds(() => AudioContext or null)
 *   snd.play('horn', 'neenaw')     one of HORNS
 *   snd.machine(m, what, i, k)     what a machine does (rescue3-machines.js tells: go, step, ready...); k: how loud
 */
import { Sounds } from './roll3-sound.js';

const any = (a, b) => a + Math.random() * (b - a);
const C4 = 523.25, SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17], up = (n) => C4 * 2 ** (n / 12);
const chord = (s, list, { d = 0.24, type = 'triangle', v = 0.11, gap = 0.07, at = 0 } = {}) => list.forEach((f, i) => s.tone(f, d, type, v, 0, at + i * gap));

/** The horns: tap one any time. The first two are there from the start, the others are for friends you bring home. */
export const HORNS = {
  neenaw: { name: 'Nee-naw', icon: '🚨', need: 0, play(s) { for (let i = 0; i < 4; i++) { const f = i % 2 ? 440 : 587; s.tone(f, 0.3, 'sawtooth', 0.035, 0, i * 0.3); s.tone(f, 0.3, 'triangle', 0.1, 0, i * 0.3); } } },
  honk: { name: 'Honk honk', icon: '📯', need: 0, play(s) { for (const t of [0, 0.26]) for (const f of [349, 440]) { s.tone(f, 0.2, 'sawtooth', 0.045, 0, t); s.tone(f / 2, 0.2, 'square', 0.02, 0, t); } } },
  bell: { name: 'Ding ding', icon: '🔔', need: 6, play(s) { for (let i = 0; i < 5; i++) { s.tone(1568, 0.3, 'sine', 0.1, 0, i * 0.17); s.tone(3140, 0.16, 'sine', 0.035, 0, i * 0.17); } } },
  toot: { name: 'Choo choo', icon: '🚂', need: 12, play(s) { for (const [t, d] of [[0, 0.22], [0.3, 0.7]]) for (const f of [311, 370, 466, 554]) { s.tone(f, d, 'triangle', 0.055, f * 0.985, t); s.hiss(d, 1500, 1, 0.012, 'bandpass', t); } } },
  quack: { name: 'Quack', icon: '🦆', need: 18, play(s) { for (const t of [0, 0.2, 0.4]) { s.tone(520, 0.13, 'sawtooth', 0.07, 330, t); s.tone(1040, 0.1, 'square', 0.02, 640, t); } } },
  moo: { name: 'Moo', icon: '🐄', need: 24, play(s) { s.tone(150, 0.35, 'sawtooth', 0.08, 208); s.tone(208, 0.75, 'sawtooth', 0.08, 140, 0.33); s.tone(416, 0.7, 'triangle', 0.05, 285, 0.33); } },
  laser: { name: 'Pew pew', icon: '⚡', need: 30, play(s) { for (const t of [0, 0.14, 0.28, 0.42]) s.tone(1900, 0.13, 'square', 0.03, 260, t); } },
  roar: { name: 'Roar', icon: '🦖', need: 36, play(s) { s.tone(110, 0.9, 'sawtooth', 0.13, 62); s.tone(165, 0.8, 'sawtooth', 0.07, 82, 0.05); s.hiss(0.9, 420, 0.8, 0.22, 'bandpass', 0, 160); } },
  boing: { name: 'Boing', icon: '🪀', need: 42, play(s) { s.tone(170, 0.4, 'sine', 0.24, 620); s.tone(340, 0.28, 'triangle', 0.08, 1100, 0.02); s.tone(200, 0.3, 'sine', 0.14, 700, 0.34); } },
  whistle: { name: 'Whee-oo', icon: '🎶', need: 48, play(s) { s.tone(500, 0.42, 'sine', 0.12, 1700); s.tone(1700, 0.5, 'sine', 0.12, 420, 0.42); } },
  rocket: { name: 'Blast off', icon: '🚀', need: 54, play(s) { s.hiss(1.4, 200, 0.6, 0.4, 'lowpass', 0, 1800); s.tone(70, 1.3, 'sawtooth', 0.07, 300); } },
  royal: { name: 'Ta-da-da', icon: '🎺', need: 63, play(s) { [[392, 0, 0.12], [392, 0.14, 0.12], [392, 0.28, 0.12], [523, 0.42, 0.3], [659, 0.74, 0.16], [784, 0.92, 0.6]].forEach(([f, t, d]) => { s.tone(f, d, 'sawtooth', 0.045, 0, t); s.tone(f, d, 'triangle', 0.08, 0, t); s.tone(f * 1.5, d, 'triangle', 0.03, 0, t); }); } },
  party: { name: 'Hooray', icon: '🎉', need: 72, play(s) { chord(s, [523, 659, 784, 1047, 1319], { gap: 0.08, d: 0.4 }); s.hiss(1.3, 1400, 0.6, 0.14, 'bandpass', 0.2, 2400); for (let i = 0; i < 9; i++) s.tone(any(600, 1100), 0.24, 'sine', 0.025, any(900, 1700), 0.2 + any(0, 0.8)); } },
};

const creak = (s, d = 0.8, k = 1) => { for (let i = 0; i < 6; i++) s.tone(any(150, 210), 0.07, 'sawtooth', 0.028 * k, any(120, 170), (i / 6) * d + any(0, 0.03)); s.hiss(d, 320, 1, 0.05 * k, 'bandpass', 0, 220); };
const splash = (s, k = 1) => { s.hiss(0.5, 700, 0.6, 0.24 * k, 'bandpass', 0, 2600); s.hiss(0.7, 3800, 0.8, 0.06 * k, 'highpass', 0.08); };
const BOOK = {
  horn(s, id) { (HORNS[id] || HORNS.neenaw).play(s); },
  push(s) { s.tone(430, 0.07, 'triangle', 0.16, 660); s.hiss(0.03, 2400, 1, 0.12); },
  nothing(s) { s.tone(300, 0.09, 'triangle', 0.09, 250); },
  uhoh(s) { s.tone(392, 0.16, 'triangle', 0.12, 350); s.tone(311, 0.3, 'triangle', 0.12, 262, 0.18); },
  note(s, i = 0) { const f = up(SCALE[i % 11]); s.tone(f, 0.34, 'triangle', 0.17); s.tone(f * 2, 0.2, 'sine', 0.06); s.tone(f * 4, 0.05, 'sine', 0.03); },
  thunk(s, k = 1) { s.tone(140, 0.16, 'sine', 0.3 * k, 58); s.hiss(0.08, 500, 0.8, 0.22 * k, 'lowpass'); },
  ready(s, k = 1) { chord(s, [659, 784, 1047], { v: 0.12 * k, gap: 0.07, d: 0.3 }); },
  creak: (s, k) => creak(s, 0.8, k), splash: (s, k) => splash(s, k),
  spray(s, k = 1) { s.hiss(0.7, 1800, 0.5, 0.22 * k, 'bandpass', 0, 3200); s.hiss(0.6, 700, 0.6, 0.1 * k, 'lowpass', 0.1, 400); },
  sizzle(s, k = 1) { s.hiss(0.7, 5200, 0.8, 0.09 * k, 'highpass', 0, 2600); },
  crumble(s, k = 1) { for (let i = 0; i < 5; i++) { s.hiss(0.1, any(240, 600), 0.8, 0.24 * k, 'lowpass', i * 0.09); s.tone(any(80, 130), 0.09, 'sine', 0.16 * k, 50, i * 0.09); } },
  engine(s, k = 1) { for (let i = 0; i < 10; i++) { s.tone(any(64, 72) + i, 0.08, 'sawtooth', 0.075 * k, 58, i * 0.075); s.hiss(0.05, 260, 0.8, 0.07 * k, 'lowpass', i * 0.075); } },
  lift(s, k = 1) { s.tone(196, 0.9, 'triangle', 0.09 * k, 392); s.tone(98, 0.9, 'sawtooth', 0.022 * k, 196); },
  lower(s, k = 1) { s.tone(392, 0.9, 'triangle', 0.09 * k, 196); s.tone(196, 0.9, 'sawtooth', 0.022 * k, 98); },
  ding(s, k = 1) { s.tone(1319, 0.5, 'sine', 0.12 * k); s.tone(2638, 0.3, 'sine', 0.04 * k); },
  shiphorn(s, k = 1) { for (const f of [147, 185]) { s.tone(f, 0.7, 'sawtooth', 0.05 * k); s.tone(f, 0.75, 'triangle', 0.12 * k); } splash(s, 0.5 * k); },
  rotor(s, k = 1) { for (let i = 0; i < 18; i++) s.hiss(0.05, 180 + i * 6, 0.9, (0.22 - Math.abs(i - 6) * 0.008) * k, 'lowpass', i * 0.08); },
  whoosh(s, k = 1) { s.hiss(0.9, 300, 0.7, 0.24 * k, 'bandpass', 0, 1600); s.hiss(0.7, 1600, 0.7, 0.12 * k, 'bandpass', 0.7, 300); },
  ufo(s, k = 1) { for (let i = 0; i < 12; i++) s.tone(i % 2 ? 740 : 590, 0.1, 'sine', 0.075 * k, i % 2 ? 620 : 700, i * 0.085); },
  beep(s, i = 1) { s.tone(i > 0 ? 880 : 1760, i > 0 ? 0.12 : 0.4, 'square', 0.035); s.tone(i > 0 ? 440 : 880, 0.14, 'triangle', 0.09); },
  blast(s, k = 1) { s.hiss(1.9, 160, 0.6, 0.5 * k, 'lowpass', 0, 1500); s.tone(58, 1.7, 'sawtooth', 0.09 * k, 230); },
  zap(s, k = 1) { s.tone(1400, 0.35, 'square', 0.04 * k, 120); s.tone(700, 0.4, 'triangle', 0.08 * k, 90, 0.04); },
  magic(s, k = 1) { for (let i = 0; i < 9; i++) s.tone(up(SCALE[i] + 12), 0.24, 'sine', 0.06 * k, 0, i * 0.045); },
  leaves(s, k = 1) { for (let i = 0; i < 7; i++) s.hiss(0.09, any(2200, 4200), 0.9, 0.1 * k, 'bandpass', i * 0.08); },
  crack(s, k = 1) { for (let i = 0; i < 6; i++) { s.hiss(0.04, any(2600, 5200), 2, 0.22 * k, 'bandpass', i * 0.07); s.tone(any(1300, 2400), 0.05, 'triangle', 0.05 * k, 0, i * 0.07); } },
  dig(s, k = 1) { s.hiss(0.16, 900, 0.8, 0.26 * k, 'bandpass', 0, 420); s.hiss(0.2, 2200, 0.8, 0.09 * k, 'bandpass', 0.14, 900); },
  clank(s, k = 1) { s.tone(620, 0.12, 'triangle', 0.12 * k, 560); s.tone(1530, 0.08, 'sine', 0.06 * k); s.hiss(0.03, 3400, 1, 0.14 * k); },
  wheee(s, k = 1) { s.tone(1500, 1, 'sine', 0.1 * k, 420); s.tone(1508, 1, 'sine', 0.05 * k, 424); },
  boing(s, k = 1) { s.tone(150, 0.46, 'sine', 0.3 * k, 760); s.tone(300, 0.3, 'triangle', 0.09 * k, 1400, 0.02); },
  puffball(s, k = 1) { s.tone(900, 0.05, 'square', 0.05 * k, 200); s.hiss(0.09, 2600, 0.7, 0.3 * k); },
  // animals
  quack(s, k = 1) { s.tone(500, 0.13, 'sawtooth', 0.075 * k, 320); s.tone(1000, 0.1, 'square', 0.02 * k, 600); },
  squawk(s, k = 1) { s.tone(700, 0.1, 'sawtooth', 0.05 * k, 900); s.tone(900, 0.12, 'sawtooth', 0.05 * k, 520, 0.09); },
  clip(s, k = 1) { for (const t of [0, 0.09]) s.tone(1900, 0.03, 'square', 0.05 * k, 1200, t); },
  blub(s, k = 1) { s.tone(210, 0.16, 'sine', 0.24 * k, 420); s.tone(330, 0.12, 'sine', 0.14 * k, 620, 0.1); },
  whaley(s, k = 1) { s.tone(180, 0.7, 'sine', 0.2 * k, 340); s.tone(340, 0.6, 'sine', 0.16 * k, 210, 0.6); splash(s, 0.8 * k); },
  trunk(s, k = 1) { s.tone(330, 0.22, 'sawtooth', 0.07 * k, 520); s.tone(520, 0.5, 'sawtooth', 0.07 * k, 440, 0.2); splash(s, 0.7 * k); },
  snap(s, k = 1) { splash(s, 0.8 * k); for (const t of [0.35, 0.6]) { s.hiss(0.04, 1400, 1, 0.3 * k, 'bandpass', t); s.tone(240, 0.06, 'triangle', 0.16 * k, 130, t); } },
  bigone(s, k = 1) { s.tone(120, 0.8, 'triangle', 0.24 * k, 190); s.tone(240, 0.7, 'sine', 0.1 * k, 330, 0.1); },
  // friends
  help(s) { s.tone(660, 0.12, 'sine', 0.09, 880); s.tone(880, 0.16, 'sine', 0.09, 700, 0.13); },
  bubble(s, i = 0) { s.tone(420, 0.2, 'sine', 0.2, 980); chord(s, [0, 4, 7, 12].map((n) => up(n + [0, 2, 4, 5][i % 4])), { gap: 0.075, d: 0.3, at: 0.14 }); },
  plop(s) { s.tone(760, 0.07, 'sine', 0.14, 1300); s.hiss(0.04, 3200, 1, 0.12); },
  home(s) { // a little fanfare, and everybody claps
    [[523, 0, 0.14], [523, 0.16, 0.14], [523, 0.32, 0.14], [659, 0.48, 0.3], [523, 0.8, 0.16], [659, 0.98, 0.16], [784, 1.16, 0.7]].forEach(([f, t, d]) => { s.tone(f, d, 'triangle', 0.13, 0, t); s.tone(f / 2, d, 'triangle', 0.07, 0, t); s.tone(f * 1.26, d, 'sine', 0.05, 0, t); });
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) s.hiss(0.05, any(1000, 1900), 1.2, 0.1, 'bandpass', 0.5 + i * 0.16 + any(0, 0.05));
  },
  tada(s) { chord(s, [523, 659, 784, 1047], { gap: 0.09, d: 0.45, v: 0.13 }); },
};
/** Which sound for which machine: [when it goes, when it is there]. */
const OF = {
  draw: ['creak', 'thunk'], rise: ['splash', 'thunk'], swing: ['creak', 'thunk'], log: ['creak', 'thunk'], light: ['magic', 'ding'], plank: [null, 'thunk'], tile: [null, null], turtle: ['splash', null], ice: ['splash', null],
  whale: ['whaley', 'splash'], longneck: ['bigone', 'thunk'], elephant: ['trunk', 'splash'], croc: ['snap', null],
  raft: ['splash', 'thunk'], boat: ['shiphorn', 'thunk'], lift: ['lift', 'ding'], floors: ['lift', 'ding'], cable: ['lift', 'thunk'], crane: ['engine', 'thunk'], heli: ['rotor', 'thunk'], flyer: ['whoosh', 'thunk'], balloon: ['whoosh', 'thunk'], ufo: ['ufo', 'ding'], rocket: ['blast', 'thunk'], cart: ['engine', 'thunk'],
  castle: ['creak', 'thunk'], barn: ['creak', 'thunk'], roller: ['clank', 'thunk'], laser: ['zap', null], vines: ['leaves', null], bone: ['clank', 'thunk'],
  fire: ['spray', 'sizzle'], rock: ['engine', 'crumble'], snow: ['engine', 'dig'], hay: ['engine', 'thunk'], duck: ['quack', null], crab: ['clip', null], penguin: ['squawk', null], slime: ['blub', null],
  ladder: ['clank', null], basket: ['creak', null], neck: ['bigone', null], slide: ['clank', null], dig: ['dig', null],
};
export class RescueSounds extends Sounds {
  constructor(get) { super(get, BOOK); }
  machine(m, what, i, k = 1) {
    if (k < 0.06) return;
    const [go, there] = m.kind === 'clear' && m.look === 'balloon' ? ['puffball', null] : m.kind === 'fetch' && m.look === 'balloon' ? ['clank', null] : m.kind === 'gate' && m.look === 'ice' ? ['crack', null] : (OF[m.kind === 'floors' ? 'floors' : m.look] || ['creak', 'thunk']);
    if (what === 'go') { if (m.kind === 'lock') this.play('ready', k); else if (go) this.play(m.look === 'lift' && i === 0 ? 'lower' : go, k); }
    else if (what === 'step') { if (there) this.play(there, k * 0.8); this.play('note', m.kind === 'floors' ? i : i - 1); }
    else if (what === 'there') this.play(there || 'ding', k);
    else if (what === 'back') this.play('thunk', k);
    else if (what === 'count') this.play('note', i - 1);
    else if (what === 'ready') { if (there) this.play(there, k); if (m.n > 1 && m.kind !== 'lock') this.play('note', i - 1); this.play('ready', k); }
    else if (what === 'slide') this.play(m.look === 'dig' || m.look === 'basket' ? 'plop' : 'wheee', k);
    else if (what === 'boing') this.play('boing', k);
  }
}
