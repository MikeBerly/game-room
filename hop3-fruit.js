/*
 * hop3-fruit.js — the fruit of Fruit Hop: what they're called, what colour their juice is, how big they are.
 *
 * need: how many coins it takes before a fruit can be put in the basket for the long run (in the orders they are all there).
 * adds: how many one of them is, in an order (cherries hang together in twos).
 * r, h: how wide (from the middle) and how high they are, in metres. n: how many beats you fly when you bounce off them.
 */
export const FRUITS = [
  { id: 'apple', em: '🍎', name: 'Apple', many: 'apples', juice: '#ff4a40' },
  { id: 'orange', em: '🍊', name: 'Orange', many: 'oranges', juice: '#ff9a1f' },
  { id: 'melon', em: '🍉', name: 'Watermelon', many: 'watermelons', juice: '#ff5468', r: 0.74, h: 1.26, n: 2 },
  { id: 'pineapple', em: '🍍', name: 'Pineapple', many: 'pineapples', juice: '#ffd23f', r: 0.42, h: 1.2, spiky: true },
  { id: 'coconut', em: '🥥', name: 'Coconut', many: 'coconuts', juice: '#fff6e6' },
  { id: 'banana', em: '🍌', name: 'Banana', many: 'bananas', juice: '#ffe14d', r: 0.5, h: 0.72 },
  { id: 'strawberry', em: '🍓', name: 'Strawberry', many: 'strawberries', juice: '#ff3b5c', r: 0.42, h: 0.86 },
  { id: 'lemon', em: '🍋', name: 'Lemon', many: 'lemons', juice: '#fff05a', need: 30 },
  { id: 'peach', em: '🍑', name: 'Peach', many: 'peaches', juice: '#ffb07f', need: 60 },
  { id: 'cherries', em: '🍒', name: 'Cherries', many: 'cherries', juice: '#e01f4c', h: 0.8, need: 100, adds: 2 },
  { id: 'kiwi', em: '🥝', name: 'Kiwi fruit', many: 'kiwis', juice: '#9ad14a', need: 150 },
  { id: 'mango', em: '🥭', name: 'Mango', many: 'mangoes', juice: '#ffb020', need: 210 },
  { id: 'blueberries', em: '🫐', name: 'Blueberries', many: 'blueberries', juice: '#6a6cf0', h: 0.74, need: 280 },
  { id: 'avocado', em: '🥑', name: 'Avocado', many: 'avocados', juice: '#a8d65c', need: 360 },
  { id: 'pear', em: '🍐', name: 'Pear', many: 'pears', juice: '#cfe663', h: 1, need: 450 },
  { id: 'tomato', em: '🍅', name: 'Tomato', many: 'tomatoes', juice: '#ff4b2f', need: 550 },
].map((f) => ({ r: 0.46, h: 0.88, n: 1, adds: 1, ...f }));
export const fruitById = Object.fromEntries(FRUITS.map((f) => [f.id, f]));
/** For the roads (hop3-road.js), where every fruit is one letter. */
export const LETTER = { a: 'apple', o: 'orange', m: 'melon', p: 'pineapple', c: 'coconut', b: 'banana', s: 'strawberry', l: 'lemon', e: 'peach', h: 'cherries', k: 'kiwi', g: 'mango', u: 'blueberries', v: 'avocado', r: 'pear', t: 'tomato' };
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
export const word = (n) => WORDS[n] ?? String(n);
/** 'three apples', 'one banana' */
export const some = (id, n) => { const f = fruitById[id]; return `${word(n)} ${n === 1 ? f.name.toLowerCase() : f.many}`; };
