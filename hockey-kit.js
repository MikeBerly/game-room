/*
 * hockey-kit.js — what you play air hockey with: pucks, paddles and goal parties. New ones come with stars (at: how many
 * stars). Each is saved by its id, so ids never change; new ones can be added anywhere.
 */
import { pictures } from './roll3-draw.js';
import { MAT, shade } from './roll3-things.js';
import { clamp, lerp, IN } from './hockey-math.js';

const G = MAT.gloss, TAU = Math.PI * 2;
export const PUCKS = [
  { id: 'classic', name: 'Classic', c: '#ff3b5c', ring: '#ffffff', at: 0 },
  { id: 'smile', name: 'Smiley', em: '😄', c: '#ffcf33', ring: '#ffffff', at: 0 },
  { id: 'soccer', name: 'Soccer', em: '⚽', c: '#ffffff', ring: '#1d2142', at: 0 },
  { id: 'cookie', name: 'Cookie', em: '🍪', c: '#c98544', ring: '#ffe6bf', at: 3 },
  { id: 'paw', name: 'Dino foot', em: '🐾', c: '#5fc77a', ring: '#fff3cf', at: 8 },
  { id: 'donut', name: 'Donut', em: '🍩', c: '#ff8fc4', ring: '#fff0f8', at: 14 },
  { id: 'bug', name: 'Ladybug', em: '🐞', c: '#ff4a3d', ring: '#1d2142', at: 21 },
  { id: 'melon', name: 'Watermelon', em: '🍉', c: '#39b35a', ring: '#ff6b7f', at: 29 },
  { id: 'pizza', name: 'Pizza', em: '🍕', c: '#ffb43f', ring: '#d9542b', at: 38 },
  { id: 'moon', name: 'Moon', em: '🌜', c: '#5b6bff', ring: '#ffe14d', at: 48, glow: 0.3 },
  { id: 'ghost', name: 'Ghost', em: '👻', c: '#8a5cff', ring: '#ffffff', at: 60, glow: 0.3 },
  { id: 'gem', name: 'Diamond', em: '💎', c: '#38d8ff', ring: '#ffffff', at: 74, glow: 0.45 },
  { id: 'sun', name: 'Sunshine', em: '🌞', c: '#ff9a1f', ring: '#ffe14d', at: 90, glow: 0.55 },
  { id: 'crown', name: 'Champion', em: '👑', c: '#7a2bd6', ring: '#ffd23f', at: 110, glow: 0.4 },
];
export const PADDLES = [
  { id: 'classic', em: '🏒', name: 'Classic', at: 0 },
  { id: 'star', em: '⭐', name: 'Star', at: 0 },
  { id: 'cat', em: '🐱', name: 'Kitty', at: 5 },
  { id: 'spikes', em: '🦖', name: 'Dino', at: 11 },
  { id: 'flower', em: '🌸', name: 'Flower', at: 17 },
  { id: 'drum', em: '🥁', name: 'Drum', at: 25 },
  { id: 'rocket', em: '🚀', name: 'Rocket', at: 33 },
  { id: 'ufo', em: '🛸', name: 'Flying saucer', at: 43 },
  { id: 'unicorn', em: '🦄', name: 'Unicorn', at: 54 },
  { id: 'ice', em: '🧊', name: 'Ice', at: 67 },
  { id: 'fire', em: '🔥', name: 'Dragon', at: 82 },
  { id: 'crown', em: '👑', name: 'Champion', at: 100 },
];
export const PARTIES = [
  { id: 'confetti', em: '🎉', name: 'Confetti', at: 0 },
  { id: 'balloons', em: '🎈', name: 'Balloons', at: 0 },
  { id: 'stars', em: '🌟', name: 'Stars', at: 12 },
  { id: 'hearts', em: '💖', name: 'Hearts', at: 19 },
  { id: 'bubbles', em: '🫧', name: 'Bubbles', at: 31 },
  { id: 'snow', em: '❄️', name: 'Snow', at: 46 },
  { id: 'fireworks', em: '🎆', name: 'Fireworks', at: 64 },
  { id: 'coins', em: '🪙', name: 'Treasure', at: 86 },
];
export const KITS = { puck: PUCKS, paddle: PADDLES, party: PARTIES };
export const kitById = (kind, id) => KITS[kind].find((k) => k.id === id) || KITS[kind][0];
/** What a new number of stars has brought. */
export const newKits = (was, now) => Object.entries(KITS).flatMap(([kind, list]) => list.filter((k) => k.at > was && k.at <= now).map((k) => ({ kind, ...k })));
/** The next thing to earn. */
export const nextKit = (stars) => Object.entries(KITS).flatMap(([kind, list]) => list.map((k) => ({ kind, ...k }))).filter((k) => k.at > stars).sort((a, b) => a.at - b.at)[0] || null;

/* ---------- drawing them ---------- */
const own = {}; // pictures that are drawn by the game (a player's character): name → (g, x, y, size)
export const teach = (name, draw) => { own[name] = draw; };
export const picturesOf = (names) => pictures(names.length ? names : ['n1'], own);
/** Somebody's paddle: the one they chose, in their colour, with their character on top (just the face and the shoulders). hero: how to draw it (games.js). */
export function kitOf(p, saved, hero, color = p.color) {
  const h = hero?.of(p.id), pic = `me:${p.id}:${h?.kind || ''}:${h?.at || 0}:${p.avatar}`;
  teach(pic, (g, x, y, s) => {
    g.save();
    g.beginPath(); g.arc(x + s / 2, y + s / 2, s / 2, 0, 7); g.clip();
    g.fillStyle = '#ffffff'; g.fillRect(x, y, s, s);
    if (!h || h.kind === 'emoji') { g.font = `${s * 0.74}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.avatar || '🙂', x + s / 2, y + s * 0.55); }
    else hero.draw(g, p.id, x + s / 2, y + s * (h.kind === 'person' ? 2.02 : 0.95), s * (h.kind === 'person' ? 1.98 : 0.98));
    g.restore();
  });
  return { paddle: saved?.paddle || 'classic', pic, color: color || '#8b5cf6' };
}
const q = (m, p, s, c, mat = G, more) => ({ m, p, s, c, mat, ...more });
const FLAT = { turn: [0, -Math.PI / 2] };

export function drawPuck(d, p, id, o, sim) {
  const k = kitById('puck', id), t = o.t, gold = p.gold, hot = p.hot > sim.t, c = gold ? '#ffc61a' : hot ? '#ff7a1a' : p.lava ? '#ff5a1f' : k.c, ring = gold ? '#fff3b0' : hot ? '#ffe14d' : p.lava ? '#7a2a14' : k.ring, r = p.r, glow = gold || hot || p.lava ? 0.55 : k.glow || 0.12;
  const wob = p.air > 0 ? Math.sin(t * 9) * 0.25 : 0, P = d.at(p.x, p.y, (p.z || 0) + 0.03, p.a);
  if (wob) { const ca = Math.cos(wob), sa = Math.sin(wob); for (let i = 0; i < 3; i++) { const a = P[6 + i], b = P[9 + i]; P[6 + i] = a * ca + b * sa; P[9 + i] = b * ca - a * sa; } }
  d.add(P, q('cyl', [0, 0, 0.13], [r, r, 0.13], c), 1, null, glow);
  d.add(P, q('hoop', [0, 0, 0.23], [r * 0.76, r * 0.76, r * 0.42], ring), 1, null, glow * 0.6);
  const em = gold ? '⭐' : p.lava ? null : k.em;
  if (em) d.add(d.at(p.x, p.y, (p.z || 0) + 0.03, p.a * 0.35 + (o.turn || 0)), { m: 'pic', p: [0, 0, 0.285], s: [r * 0.7, 1, r * 0.7], c: '#fff', pic: em, mat: MAT.pic, ...FLAT }, 1, null, 0.25);
}

/** What a paddle has on it, by kind: (add, R, t, colour). The knob is 0.56 R wide and its top is at 0.92; most things stand round the edge or on the knob, where you can see them. */
const round = (n, r, f, a0 = 0) => { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; f(Math.sin(a) * r, Math.cos(a) * r, i, a); } };
const TOPS = {
  star: (add, R, t) => { add(q('star', [0, 0, 1.2 + Math.sin(t * 3) * 0.05], [0.36, 0.36, 0.36], '#ffd23f'), 0.35); round(5, R * 0.9, (x, y) => add(q('star', [x, y, 0.42], [0.17, 0.17, 0.17], '#ffd23f'), 0.2), 0.63); },
  cat: (add, R, t, c) => { for (const x of [-1, 1]) { add(q('cone', [x * R * 0.4, R * 0.14, 1.2], [0.24, 0.17, 0.27], c)); add(q('cone', [x * R * 0.4, R * 0.02, 1.16], [0.14, 0.1, 0.19], '#ffb8d0')); add(q('orb', [x * R * 0.62, -R * 0.62, 0.32], [0.24, 0.27, 0.14], '#ffffff')); } },
  spikes: (add, R) => round(9, R * 0.9, (x, y, i) => add(q('cone', [x, y, 0.5], [0.19, 0.19, 0.29], i % 3 ? (i % 3 > 1 ? '#ff8a3d' : '#5fd068') : '#ffd23f')), 0.35),
  flower: (add, R, t) => round(7, R * 0.66, (x, y, i) => add(q('orb', [x, y, 0.84], [0.3, 0.3, 0.09], i % 2 ? '#ff8fc4' : '#ffc1de')), t * 0.4),
  drum: (add, R) => {
    add(q('cyl', [0, 0, 0.26], [R * 1.01, R * 1.01, 0.16], '#ff4d5e')); add(q('cyl', [0, 0, 0.43], [R * 0.95, R * 0.95, 0.02], '#fff7e8'));
    round(12, R * 1.02, (x, y, i) => add(q('orb', [x, y, i % 2 ? 0.38 : 0.15], [0.085, 0.085, 0.085], '#ffd23f')));
    for (const k of [-1, 1]) { add(q('cyl', [k * R * 0.42, -R * 0.6, 0.52], [0.055, 0.055, 0.42], '#e8b878', G, { turn: [1, Math.PI / 2 - k * 0.12] })); add(q('orb', [k * -R * 0.03, -R * 0.6 + k * 0.03, 0.52], [0.12, 0.12, 0.12], '#c98544')); }
  },
  rocket: (add, R, t) => { add(q('cone', [0, 0, 1.4], [0.26, 0.26, 0.34], '#ff4d4d')); round(4, R * 0.78, (x, y, i, a) => add(q('box', [x, y, 0.52], [0.07, 0.22, 0.24], '#ff4d4d', G, { turn: [2, -a] })), 0.785); round(6, R * 1.02, (x, y, i) => add(q('orb', [x, y, 0.1], [0.13, 0.13, 0.08], i % 2 ? '#ffb01f' : '#ff6a2a', MAT.glow), 0.5 + 0.4 * Math.sin(t * 13 + i * 2)), 0.2); },
  ufo: (add, R, t) => { round(8, R * 0.95, (x, y, i) => add(q('orb', [x, y, 0.3], [0.14, 0.14, 0.11], ['#ffe14d', '#5dea7a', '#ff6bd6', '#5fd8ff'][i % 4], MAT.glow), 0.4 + 0.5 * Math.max(0, Math.sin(t * 5 - i * 0.8))), t * 0.6); add(q('cyl', [0, R * 0.3, 1.25], [0.03, 0.03, 0.27], '#d6deee')); add(q('orb', [0, R * 0.3, 1.55], [0.12, 0.12, 0.12], '#5dea7a', MAT.glow), 0.6); },
  unicorn: (add, R) => { add(q('cone', [0, R * 0.1, 1.44], [0.14, 0.14, 0.44], '#ffd23f'), 0.1); ['#ff8fd0', '#ffd23f', '#8fe08f', '#7fc8ff', '#b58af0'].forEach((c, i) => add(q('orb', [Math.sin((i - 2) * 0.55) * R * 0.66, Math.cos((i - 2) * 0.55) * R * 0.5, 1.02], [0.19, 0.19, 0.22], c))); for (const x of [-1, 1]) add(q('cone', [x * R * 0.36, R * 0.02, 1.13], [0.12, 0.1, 0.2], '#ffffff')); },
  ice: (add, R) => round(8, R * 0.88, (x, y, i) => add(q('gem', [x, y, i % 2 ? 0.44 : 0.56], [0.2, 0.2, i % 2 ? 0.26 : 0.4], i % 2 ? '#d8f6ff' : '#8fe2ff'), 0.15), 0.2),
  fire: (add, R, t) => round(9, R * 0.9, (x, y, i) => { const k = Math.sin(t * 11 + i * 2.3) * 0.07; add(q('cone', [x, y, 0.56 + k], [0.22, 0.22, 0.36 + k], i % 2 ? '#ff7a1f' : '#ffc42f', MAT.glow), 0.35); }, 0.17),
  crown: (add, R) => { add(q('cyl', [0, 0, 1.12], [0.34, 0.34, 0.1], '#ffd23f'), 0.15); round(6, 0.28, (x, y, i) => { add(q('cone', [x, y, 1.33], [0.1, 0.1, 0.15], '#ffd23f'), 0.15); add(q('orb', [x, y, 1.52], [0.065, 0.065, 0.065], i % 2 ? '#ff4d6a' : '#38d8ff'), 0.2); }); round(8, R * 0.92, (x, y, i) => add(q('gem', [x, y, 0.36], [0.11, 0.11, 0.15], ['#ff4d6a', '#38d8ff', '#5dea7a', '#ffd23f'][i % 4]), 0.25)); },
};
/** kit: { paddle (id), pic (name of the picture on top) } */
export function drawPaddle(d, p, kit, o, sim) {
  const c = p.color || '#3b82f6', R = p.R, cold = p.frozen > sim.t, base = cold ? '#a8e4ff' : c, [ix, iy] = IN[p.side], turn = Math.atan2(-ix, iy), T = kitById('paddle', kit.paddle), fire = p.fire > sim.t, z = 0.03, squash = clamp(1 - (o.t - (p.hitAt ?? -9)) / 0.16, 0, 1);
  const P = d.at(p.x, p.y, z, turn), add = (e, glow = 0) => d.add(P, e, 1, null, glow);
  add(q('cyl', [0, 0, 0.15], [R, R, 0.15], base), fire ? 0.35 : 0);
  add(q('hoop', [0, 0, 0.27], [R * 0.86, R * 0.86, 0.34], fire ? '#ffb01f' : shade(base, 0.82)), fire ? 0.6 : 0);
  add(q('cyl', [0, 0, 0.3], [R * 0.7, R * 0.7, 0.03], '#ffffff'));
  add(q('cyl', [0, 0, 0.55], [R * 0.3, R * 0.3, 0.3], shade(base, 0.92)));
  const top = 0.92 - squash * 0.12;
  add(q('cyl', [0, 0, top], [R * 0.56, R * 0.56, 0.09], '#ffffff')); add(q('hoop', [0, 0, top], [R * 0.56, R * 0.56, 0.3], base));
  if (kit.pic && !cold) d.add(P, { m: 'pic', p: [0, 0, top + 0.105], s: [R * 0.5, 1, R * 0.5], c: '#fff', pic: kit.pic, mat: MAT.pic, turn: [0, -Math.PI / 2] }, 1, null, 0.35);
  if (T.id !== 'classic' && TOPS[T.id]) TOPS[T.id](add, R, o.t, shade(base, 0.92));
  if (cold) for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; add(q('gem', [Math.sin(a) * R * 0.85, Math.cos(a) * R * 0.85, 0.4], [0.2, 0.2, 0.34], '#d8f6ff'), 0.2); }
}
export { lerp };
