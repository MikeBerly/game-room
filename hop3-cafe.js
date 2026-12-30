/*
 * hop3-cafe.js — the Smoothie Café of Fruit Hop: the animals who got a smoothie come back.
 *
 * Every day three of them sit there and want something. Their orders are made here (nobody wrote them down), and they grow
 * with whoever brings them: longer, more kinds, layers, sums, and roads with more in them. After each one there is a present
 * to choose: it stands in the café from then on, and does something when it is tapped (hop3-cafe-scene.js).
 *
 * In hop3-save.js:  saved.cafe  { level, day, guests: [who], lv: how hard today started, done: a bit for each guest, served, more: guests after the three,
 *                               place: where the café stands }
 *                   stars       { 'c:bell': 1, ... } the presents (so they are in the back-up)
 */
import { LETTER, fruitById } from './hop3-fruit.js';
import { PIECES, RIDES, PLACES, NUMBER_LAND } from './hop3-road.js';
import { LEVELS } from './hop3-orders.js';
import { NUMBERS } from './hop3-numbers.js';
import { dayKey } from './roll-tracks.js';
import { rng } from './puzzles.js';

export const OPENS = 3, TOP = 30, SEATS = 3; // smoothies before it opens; the hardest orders; guests a day
export const GIFTS = [
  { id: 'lights', name: 'Fairy lights', em: '💡' }, { id: 'flowers', name: 'Flower pots', em: '🌷' }, { id: 'bell', name: 'Bell', em: '🔔' },
  { id: 'bubbles', name: 'Bubble machine', em: '🫧' }, { id: 'piano', name: 'Piano', em: '🎹' }, { id: 'drum', name: 'Drum', em: '🥁' },
  { id: 'train', name: 'Little train', em: '🚂' }, { id: 'fish', name: 'Fish bowl', em: '🐠' }, { id: 'parasol', name: 'Sunshade', em: '⛱️' },
  { id: 'popcorn', name: 'Popcorn machine', em: '🍿' }, { id: 'disco', name: 'Disco ball', em: '🪩' }, { id: 'cake', name: 'Cake', em: '🎂' },
  { id: 'dino', name: 'Dinosaur', em: '🦖' }, { id: 'fountain', name: 'Fountain', em: '⛲' }, { id: 'balloons', name: 'Balloons', em: '🎈' },
  { id: 'horse', name: 'Rocking horse', em: '🐴' }, { id: 'robot', name: 'Robot waiter', em: '🤖' }, { id: 'bird', name: 'Bird house', em: '🐦' },
  { id: 'wheels', name: 'Windmills', em: '🎡' }, { id: 'icecream', name: 'Giant ice cream', em: '🍦' }, { id: 'radio', name: 'Radio', em: '📻' },
  { id: 'kite', name: 'Kite', em: '🪁' }, { id: 'rainbow', name: 'Rainbow', em: '🌈' }, { id: 'fireworks', name: 'Fireworks', em: '🎆' },
];
export const giftById = Object.fromEntries(GIFTS.map((g) => [g.id, g]));
/** Where the café can stand: one more after every three presents. (Not in the mine: there is a wall.) */
export const SPOTS = ['orchard', 'beach', 'numbers', 'snow', 'market', 'jungle', 'dino', 'clouds'].map((id, i) => ({ ...[...PLACES, NUMBER_LAND].find((p) => p.id === id), after: i * 3 }));

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mixed = (list, r) => { const l = list.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

/* ---------- an order ---------- */
const WORDS = ['Splash', 'Fizz', 'Dream', 'Swirl', 'Punch', 'Shake', 'Cooler', 'Surprise', 'Special', 'Sparkle'], EASY = 'aebkguvr', ALSO = 'aebkguvrlto';
const GOLDEN = ['. . x .=2* .=2G .=2* . .', '. . T .+4G . . x .', '. . x . ~+2.5G . x .'];
/** What a guest wants. level: 0 to TOP. The same numbers always make the same order. */
export function guestOrder({ who, level = 0, seed = 1, id = 'c:guest' }) {
  const L = clamp(Math.round(level), 0, TOP), r = rng(seed >>> 0 || 1), int = (a, b) => a + Math.floor(r() * (b - a + 1)), one = (l) => l[Math.floor(r() * l.length)];
  const fruit = mixed([...(L < 6 ? EASY : ALSO)], r), place = one(PLACES).id;
  const kind = L < 2 ? 'one' : L < 4 ? one(['one', 'two']) : L < 8 ? one(['two', 'two', 'row', 'sum', 'any']) : one(['two', 'three', 'row', 'row', 'sum', 'any']);
  let def, total;
  if (kind === 'one') { total = 5 + Math.floor(L / 2); def = { want: { [fruit[0]]: total } }; } else if (kind === 'two') { const a = 3 + Math.floor(L / 6) + int(0, 1), b = 2 + Math.floor(L / 6) + int(0, 1); total = a + b; def = { want: { [fruit[0]]: a, [fruit[1]]: b } }; } else if (kind === 'three') { const n = [0, 1, 2].map(() => 2 + Math.floor(L / 10) + int(0, 1)); total = n[0] + n[1] + n[2]; def = { want: Object.fromEntries(n.map((q, i) => [fruit[i], q])) }; } else if (kind === 'row') {
    total = clamp(4 + Math.floor(L / 5), 4, 9);
    const k = L < 7 ? 2 : L < 16 ? 3 : 4, part = L > 11 && r() < 0.5 ? null : mixed(fruit.slice(0, k), r);
    let row = ''; while (row.length < total) row += part ? part[row.length % part.length] : one(fruit.slice(0, k).filter((c) => c !== row[row.length - 1]));
    def = { row };
  } else if (kind === 'sum') { const S = [5, 5, 6, 7, 8, 10, 10, 12, 15, 20][clamp(Math.floor((L - 4) / 2.4) + int(0, 1), 0, 9)], max = clamp(Math.ceil(S * 0.6), 3, 9); def = { sum: S, times: 2, max, fruit: fruit.slice(0, 3).join('') }; total = Math.round((S * 2) / (max * 0.5)); } else { total = 7 + Math.floor(L / 4); def = { any: total, not: fruit[0], fruit: fruit.slice(1, 4).join('') }; }
  // the road: a bit harder all the time, a golden apple somewhere, and later something to ride on
  const D = 0.7 + L * 0.19, can = PIECES.filter((p) => (!p.on || p.on === place) && p.d <= D + 0.2 && p.d >= Math.min(D - 2.2, 4) && /x/.test(p.t)), road = [L < 3 ? '. . x . . . x .' : '. . x . . x . .'];
  let last = road[0];
  for (let i = Math.min(12, Math.ceil(total * 0.75) + 1); i > 0; i--) { const l = can.filter((p) => p.t !== last); road.push((last = one(l.length ? l : can).t)); }
  road.splice(int(1, Math.min(3, road.length)), 0, one(GOLDEN));
  if (L >= 4 && r() < 0.65) road.splice(int(2, road.length - 1), 0, one(RIDES[place]));
  const main = fruitById[LETTER[def.row ? def.row[0] : def.want ? Object.keys(def.want)[0] : def.fruit[0]]].name.replace(' fruit', '');
  return { id, who, place, n: -1, cafe: true, name: `${main} ${one(WORDS)}`, other: 'hle'.replace(new RegExp(`[${def.want ? Object.keys(def.want).join('') : '-'}]`, 'g'), '') || 'h', ...def, road, pace: clamp(1.06 - L * 0.006, 0.88, 1.06), ...(L < 3 ? { more: ['. . x . . x . .', '. . x . . . x .'] } : {}) };
}

/* ---------- today ---------- */
/** book: hopBook (hop3-save.js). now: which day it is (an iPad can stay open overnight). */
export function cafeOf(book, id, now = dayKey) {
  const S = book.saved, friends = () => [...LEVELS, ...NUMBERS].filter((l) => book.has(l.id)).map((l) => l.who);
  const c = {
    get open() { return friends().length >= OPENS; },
    /** How many smoothies are missing until it opens. */
    get missing() { return Math.max(0, OPENS - friends().length); },
    get gifts() { return GIFTS.filter((g) => book.has(`c:${g.id}`)).map((g) => g.id); },
    get level() { return S.cafe?.level ?? clamp(Math.max(Math.round(LEVELS.filter((l) => book.has(l.id, 2)).length * 0.4), c.gifts.length), 0, TOP); },
    get place() { return SPOTS.find((p) => p.id === S.cafe?.place && c.gifts.length >= p.after)?.id || 'orchard'; },
    set place(p) { S.cafe = { ...c.today(), place: p }; book.keep(); },
    get spots() { const n = c.gifts.length; return SPOTS.map((p) => ({ ...p, open: n >= p.after })); },
    /** Who sits there today. (Written down, so that a new friend doesn't change who is there.) */
    today() {
      const day = now();
      if (S.cafe?.day === day && S.cafe.guests?.length) return S.cafe;
      const r = rng(hash(`${id} ${day}`) || 1), was = new Set(S.cafe?.guests || []), l = mixed(friends(), r), fresh = [...l.filter((w) => !was.has(w)), ...l.filter((w) => was.has(w))];
      S.cafe = { ...(S.cafe || {}), level: c.level, day, guests: fresh.slice(0, SEATS), lv: c.level, done: 0, more: 0 };
      book.keep();
      return S.cafe;
    },
    get guests() { const t = c.today(); return t.guests.map((who, i) => ({ who, i, done: !!(t.done & (1 << i)) })); },
    get left() { return c.open ? c.guests.filter((g) => !g.done).length : 0; },
    /** What guest i wants. Behind the three there are always more: 3, 4... */
    order(i) {
      const t = c.today(), extra = i >= SEATS, seed = hash(`${id} ${t.day} ${i}`), more = friends().filter((w) => !t.guests.includes(w));
      return { ...guestOrder({ who: extra ? (more.length ? more : t.guests)[seed % (more.length || t.guests.length)] : t.guests[i], level: (extra ? c.level : t.lv + i), seed, id: `c:${i}` }), seat: i };
    },
    /** The one after the three of today. */
    get extra() { return SEATS + (c.today().more || 0); },
    /** It was brought. Returns { gift: is there something to choose, harder: the next orders are bigger }. */
    serve(i, { bumps = 0, way = 'easy' } = {}) {
      const t = c.today(), was = c.level, fresh = i < SEATS && !(t.done & (1 << i));
      const level = clamp(was + (way === 'help' ? 0 : bumps === 0 ? 2 : bumps <= 2 ? 1 : bumps >= 7 ? -1 : 0), 0, TOP);
      S.cafe = { ...t, level, served: (t.served || 0) + 1, ...(i < SEATS ? { done: t.done | (1 << i) } : { more: (t.more || 0) + 1 }) };
      book.keep();
      return { gift: fresh && c.choice().length > 0, harder: level > was };
    },
    /** Three presents to choose from: the same ones until one is taken. */
    choice() { const have = new Set(c.gifts), l = GIFTS.filter((g) => !have.has(g.id)), r = rng(hash(`${id} ${have.size}`) || 1); return mixed(l.slice(0, 6), r).slice(0, 3); },
    take(g) { return book.star(`c:${g}`, 1) > 0; },
  };
  return c;
}
