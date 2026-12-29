/*
 * marble3-balls.js — the marbles of the Marble Run: the ones that can be won with stars, and how the new ones are painted.
 * (The others are the balls of Roll Along: roll3-balls.js.)
 */
import { addBall, paintKit, ballPic, COIN_BALLS } from './roll3-balls.js';

const { W, H, TAU, fill, on, dot, spread, noise, cap, face } = paintKit;
const mix = (hex, to, k) => { const f = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `#${[0, 1, 2].map((i) => Math.round(f(hex, i) + (f(to, i) - f(hex, i)) * k).toString(16).padStart(2, '0')).join('')}`; };
/** A glass marble with a twist of colour in it, like a real one. */
addBall('glass', (g, c = '#3fa7ff') => {
  if (!/^#[0-9a-f]{6}$/i.test(c)) c = '#3fa7ff';
  fill(g, mix(c, '#ffffff', 0.72));
  noise(g, 7, 26, mix(c, '#ffffff', 0.86), 14, 34, 0.7);
  for (const [o, w, col] of [[0, 92, c], [0.055, 34, '#ffffff'], [0.33, 70, mix(c, '#1d2142', 0.18)], [0.375, 26, '#ffe14d'], [0.66, 84, c], [0.71, 30, '#ffffff']]) {
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'butt';
    for (const s of [-1, 0, 1]) { g.beginPath(); for (let y = -8; y <= H + 8; y += 8) { const v = y / H; g.lineTo((o + s + v * 0.62 + Math.sin(v * TAU) * 0.035) * W, y); } g.stroke(); }
  }
});
const ears = (g, u, c, inner) => { for (const s of [-1, 1]) on(g, u + s * 0.085, 0.2, () => { g.fillStyle = c; g.beginPath(); g.moveTo(-22, 18); g.lineTo(s * 8, -26); g.lineTo(22, 18); g.fill(); g.fillStyle = inner; g.beginPath(); g.moveTo(-10, 14); g.lineTo(s * 5, -10); g.lineTo(11, 14); g.fill(); }); };
addBall('fox', (g) => {
  fill(g, '#ff8a2a'); cap(g, '#e9701a', 0.08);
  for (const u of [0.5, 0]) { on(g, u, 0.62, () => { g.fillStyle = '#fff6e8'; g.beginPath(); g.ellipse(0, 10, 62, 34, 0, 0, 7); g.fill(); }); ears(g, u, '#23283f', '#ffb37a'); }
  face(g, { r: 9, gap: 32, y: 0.45, mouth: '' });
  for (const u of [0.5, 0]) dot(g, u, 0.56, 12, '#23283f');
  for (const u of [0.25, 0.75]) on(g, u, 0.6, () => { g.fillStyle = '#fff6e8'; g.beginPath(); g.ellipse(0, 0, 20, 46, 0, 0, 7); g.fill(); });
});
addBall('frog', (g) => {
  fill(g, '#5fcf4a'); noise(g, 15, 18, '#48b83a', 8, 20, 0.8);
  for (const u of [0.5, 0]) {
    for (const s of [-1, 1]) { dot(g, u + s * 0.075, 0.24, 27, '#5fcf4a'); dot(g, u + s * 0.075, 0.24, 21, '#ffffff'); dot(g, u + s * 0.075, 0.25, 11, '#1d2142'); dot(g, u + s * 0.12, 0.52, 13, '#ff9ab0'); }
    on(g, u, 0.44, () => { g.strokeStyle = '#1d4a1a'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 44, 0.4, Math.PI - 0.4); g.stroke(); });
  }
});
addBall('moss', (g) => { fill(g, '#2f9e6a'); spread(30, (u, v, i) => dot(g, u, v, 10 + (i % 4) * 5, ['#57c98d', '#1f7a4e', '#8fe0b4'][i % 3])); });

const NAME = Object.fromEntries(COIN_BALLS.map((b) => [b.id, b.name]));
/** need: so many stars, crowns and mended machines together. The first Marble Run's own are as easy to get as they were. */
export const MARBLES3 = [
  ['mine', 0, 'My colour'], ['smiley', 0, 'Smiley'], ['cat', 6], ['beach', 9], ['fox', 12, 'Fox'], ['melon', 16], ['soccer', 20], ['bug', 24], ['frog', 28, 'Frog'], ['berry', 33], ['planet', 38, 'Planet'], ['hoops', 44],
  ['king', 50, 'Crown'], ['donut', 57], ['rainbow', 64, 'Rainbow'], ['panda', 72], ['numbers', 80], ['dinoegg', 88], ['bee', 96], ['monster', 104], ['cookie', 112], ['zebra', 120], ['pumpkin', 128], ['robot', 136],
  ['hearts', 144], ['lava', 152], ['galaxy', 160, 'Galaxy'], ['unicorn', 168], ['disco', 178, 'Disco ball'], ['night', 188], ['crystal', 198, 'Crystal'], ['opal', 208], ['gold', 220, 'Gold'],
].map(([id, need, name]) => ({ id, need, name: name || NAME[id] || id }));
export const marbleById = Object.fromEntries(MARBLES3.map((m) => [m.id, m]));
/** The marble that was chosen in the first Marble Run. */
export const OLD_SKINS = { '': 'mine', '🙂': 'smiley', '🐱': 'cat', '🦊': 'fox', '⚽': 'soccer', '🐸': 'frog', '🌍': 'planet', '👑': 'king', '🌈': 'rainbow' };
/** What paintBall is asked for: my own marble is glass, in my colour. */
export const paintId = (id, kid) => (id === 'mine' || !marbleById[id] ? `glass:${/^#[0-9a-f]{6}$/i.test(kid?.color || '') ? kid.color : '#3fa7ff'}` : id);
export const marblePic = (id, kid, px = 72) => ballPic(paintId(id, kid), px);
