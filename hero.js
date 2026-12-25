/*
 * hero.js — "My character": the one each player is in the games. Picked on game/hero (tap your character on the games
 * menu): their player picture, themselves from 👗 Dress up, anything in their wardrobe, or a monster.
 * It rides on the ball in Roll Along and Rescue Team, runs in Fruit Hop, walks Wobble Bridge, visits the garden and
 * travels the adventure map.
 *
 * Saved (device): hero.{playerId} = { kind: 'emoji' | 'me' | 'person' | 'monster' | 'dino' (look: { id }), look?, at }. 'me' follows their
 * Dress up look, so a new outfit shows up everywhere. Shared record `heroes`: { [playerId]: that, as text, with the
 * look filled in }, so the others see it too (text, because the record merges field by field).
 */
import { personSVG } from './dressup.js';
import { monsterSVG } from './monsters.js';
import { DINOS, dinoById, dinoSVG } from './dino-art.js';

let device = { get: () => null, set() {} };
/** games.js hands over the store's `device` once, at the start (so the tests can use their own). */
export const useDevice = (d) => { device = d; };
let shared = {};
const parse = (t) => { try { return JSON.parse(t); } catch { return null; } };
const EMOJI = { kind: 'emoji' };

/** What this iPad has for a player: { kind, look?, at }, with 'me' turned into their look right now. */
function mine(id) {
  const dress = device.get(`dressup.${id}`) || {}, old = device.get(`wobble.${id}`)?.hero; // (old: picked in Wobble Bridge, before there was one for everything)
  const h = device.get(`hero.${id}`) || (old && old.kind !== 'emoji' ? { ...old, at: 0 } : { kind: dress.me ? 'me' : 'emoji', at: 0 });
  if (h.kind !== 'me') return h;
  return dress.me ? { kind: 'person', look: dress.me, me: true, at: Math.max(h.at || 0, dress.meAt || 0) } : { ...EMOJI, at: h.at || 0 };
}
export function heroOf(id) {
  const a = mine(id), b = parse(shared[id]);
  return b && (b.at || 0) > (a.at || 0) ? b : a;
}
/** Keeps the shared record up to date with what's on this iPad. */
export function shareHero(id, live) {
  const a = mine(id), b = parse(shared[id]);
  if (!live || !a.at || (b && b.at >= a.at)) return;
  shared = { ...shared, [id]: JSON.stringify(a) };
  live.update('heroes', { [id]: shared[id] }).catch(() => {});
}
export const heardHeroes = (rec) => { shared = rec || {}; };

const crop = (svg, from, to) => svg.replace(`viewBox="${from}"`, `viewBox="${to}" preserveAspectRatio="xMidYMax meet"`);
/** The character as a drawing that stands on the bottom of its box. */
export function heroSVG(h, avatar = '🙂') {
  if (h?.kind === 'person') return crop(personSVG({ ...h.look, bg: 'none' }), '0 0 300 400', '55 10 190 372');
  if (h?.kind === 'monster') return crop(monsterSVG(h.look, 'idle'), '-10 -20 220 250', '-10 -20 220 236');
  if (h?.kind === 'dino' && dinoById(h.look?.id)) return dinoSVG(h.look.id).replace('viewBox=', 'preserveAspectRatio="xMidYMax meet" viewBox=');
  return `<span class="hero-emoji">${avatar}</span>`;
}

/* For the games drawn on a canvas: the drawing is turned into a picture once, then kept. */
const pictures = new Map();
function picture(h) {
  if (!h || h.kind === 'emoji') return null;
  const key = h.kind + JSON.stringify(h.look);
  if (!pictures.has(key)) {
    if (pictures.size > 30) pictures.clear();
    const [w, ht] = h.kind === 'person' ? [190, 372] : h.kind === 'dino' ? [304, 238] : [220, 236], img = new Image();
    const svg = heroSVG(h).replace(' xmlns="http://www.w3.org/2000/svg"', '').replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${ht * 2}" `);
    img.ready = new Promise((ok) => { img.onload = img.onerror = ok; });
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    pictures.set(key, img);
  }
  return pictures.get(key);
}
export const heroReady = (h) => picture(h)?.ready || Promise.resolve();
/** Draws the character standing at (x, y), `size` tall. */
export function drawHero(g, h, avatar, x, y, size, tilt = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  const img = picture(h);
  if (img?.naturalWidth) {
    const ht = h.kind === 'monster' ? size * 0.82 : h.kind === 'dino' ? size * 0.8 : size, w = (ht * img.naturalWidth) / img.naturalHeight;
    g.drawImage(img, -w / 2, -ht, w, ht);
  } else {
    g.font = `${Math.round(size * 0.7)}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText(avatar || '🙂', 0, 0);
  }
  g.restore();
}

/* ---------- the screen where you pick ---------- */
export function heroScreen(k) {
  const { app, esc, say, chime, celebrate, live, listen, onCleanup, soloShell, href } = k;
  return function screen(kid) {
    let zoo = {};
    const same = (a, b) => a.kind === b.kind && JSON.stringify(a.look || 0) === JSON.stringify(b.look || 0);
    function options() {
      const d = device.get(`dressup.${kid.id}`) || {}, own = (m) => (m.by || []).includes(kid.id);
      return [
        ['Me!', d.me ? { kind: 'person', look: d.me, me: true } : null], [kid.name, EMOJI],
        ...(d.wardrobe || []).map(({ at, ...look }) => ['', { kind: 'person', look }]),
        ...DINOS.map((d) => [d.name, { kind: 'dino', look: { id: d.id } }]),
        ...Object.values(zoo).filter((m) => m?.p).sort((a, b) => own(b) - own(a) || (b.at || 0) - (a.at || 0)).slice(0, 18).map((m) => [m.n, { kind: 'monster', look: m.p }]),
      ].filter(([, h]) => h);
    }
    let list = [];
    function paint(jump) {
      const now = heroOf(kid.id);
      list = options();
      const on = list.findIndex(([, h]) => same(h, now));
      app.innerHTML = soloShell(kid, '🌟 My character', `<div class="hero-screen">
        <div class="hero-big${jump ? ' jump' : ''}">${heroSVG(now, esc(kid.avatar))}</div>
        <div class="hero-side"><p class="dg-say">Who do you want to be? They come with you to the games!</p>
          <div class="hero-picks">${list.map(([name, h], i) => `<button class="hero-pick${i === on ? ' on' : ''}" data-hero="${i}"><span>${heroSVG(h, esc(kid.avatar))}</span><small${name.length > 11 ? ' class="long"' : ''}>${esc(name)}</small></button>`).join('')}</div>
          <div class="row"><a class="btn go" href="${href(kid, 'game/dressup')}">👗 ${list.some(([, h]) => h.me) ? 'Change my outfit' : 'Make me in Dress up'}</a><a class="btn ghost" href="${href(kid, 'game/monsters')}">👾 Make a monster</a></div>
        </div></div>`);
    }
    listen((e) => {
      const b = e.target.closest('[data-hero]');
      if (!b) return;
      const [name, h] = list[Number(b.dataset.hero)];
      device.set(`hero.${kid.id}`, h.me ? { kind: 'me', at: Date.now() } : { ...h, at: Date.now() });
      shareHero(kid.id, live);
      paint(true);
      chime([659.25, 783.99, 1046.5]);
      celebrate('🌟', 8);
      say(h.kind === 'monster' ? `${name}!` : h.kind === 'dino' ? `${dinoById(h.look.id).say || name}!` : h.me ? `It's you, ${kid.name}!` : 'Great choice!');
    });
    if (live) {
      // the Monster Zoo: read it once
      let stop = null, done = false;
      stop = live.watch('monsterzoo', (r) => { zoo = r || {}; if (!done) paint(); done = true; stop?.(); }, () => {});
      onCleanup(() => stop?.());
    }
    paint();
    say('Who do you want to be?');
  };
}
