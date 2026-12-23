/*
 * learn.js — the number and letter games. Each has levels that grow with the player: three right in a row moves up,
 * two misses in a row moves down (tracker in games.js; levels are saved per player and backed up by progress.js).
 *
 * MAKE holds the question makers: MAKE[game][level - 1]() returns
 *   { scene, say, again?, choices: [{ html, value, wrongSay? }], answer, praise?, choiceClass? }
 * (say is spoken with the question; again is what 🔊 says, when that's different). They draw nothing themselves, so
 * tests/learn.test.mjs can check hundreds of each. Fill the jar, Pop the bubbles and Build a word have their own screens.
 * Questions are spoken, so nobody has to read, except in the reading games, where tapping a word says it.
 */
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[rnd(0, arr.length - 1)];
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const some = (list, n, not = []) => shuffle(list.filter((x) => !not.includes(x))).slice(0, n);
const PRAISE = ['Yes!', 'Great job!', 'You got it!', 'Super!', 'Awesome!', 'Way to go!'];

// Things to count, with the word for several of them and for one.
const THINGS = [
  ['⭐', 'stars', 'star'], ['🍎', 'apples', 'apple'], ['🐶', 'puppies', 'puppy'], ['🚗', 'cars', 'car'], ['🎈', 'balloons', 'balloon'], ['🌸', 'flowers', 'flower'],
  ['🍪', 'cookies', 'cookie'], ['🦖', 'dinosaurs', 'dinosaur'], ['🚀', 'rockets', 'rocket'], ['🐞', 'ladybugs', 'ladybug'], ['🍓', 'strawberries', 'strawberry'],
];
const WORDS = [
  ['ant', '🐜'], ['apple', '🍎'], ['ball', '⚽'], ['bee', '🐝'], ['bus', '🚌'], ['bear', '🐻'], ['bird', '🐦'], ['boat', '⛵'],
  ['bed', '🛏️'], ['box', '📦'], ['bat', '🦇'], ['cat', '🐱'], ['cake', '🎂'], ['car', '🚗'], ['cow', '🐄'], ['cup', '🥤'],
  ['dog', '🐶'], ['duck', '🦆'], ['egg', '🥚'], ['fish', '🐟'], ['fox', '🦊'], ['frog', '🐸'], ['goat', '🐐'], ['hat', '🎩'],
  ['house', '🏠'], ['juice', '🧃'], ['kite', '🪁'], ['lion', '🦁'], ['moon', '🌙'], ['milk', '🥛'], ['nut', '🥜'], ['nose', '👃'],
  ['octopus', '🐙'], ['owl', '🦉'], ['pig', '🐷'], ['pizza', '🍕'], ['queen', '👸'], ['rabbit', '🐰'], ['robot', '🤖'],
  ['sun', '☀️'], ['star', '⭐'], ['sock', '🧦'], ['tiger', '🐯'], ['train', '🚂'], ['tree', '🌳'], ['umbrella', '☂️'],
  ['van', '🚐'], ['web', '🕸️'], ['watch', '⌚'], ['yo-yo', '🪀'], ['zebra', '🦓'],
];
// More words, for spelling, reading and endings (not for first letters: sh and ch make sounds of their own).
const MORE = [
  ['key', '🔑'], ['bug', '🐛'], ['pen', '🖊️'], ['bell', '🔔'], ['drum', '🥁'], ['corn', '🌽'], ['book', '📖'], ['leaf', '🍃'], ['ring', '💍'], ['snake', '🐍'], ['spoon', '🥄'],
  ['truck', '🚚'], ['bread', '🍞'], ['heart', '❤️'], ['snail', '🐌'], ['horse', '🐴'], ['grapes', '🍇'], ['rocket', '🚀'], ['banana', '🍌'], ['carrot', '🥕'], ['monkey', '🐵'], ['flower', '🌸'],
];
const PAIRS = [ // words that start with two letters making one sound
  ['sheep', '🐑', 'sh'], ['ship', '🚢', 'sh'], ['shell', '🐚', 'sh'], ['shark', '🦈', 'sh'], ['shoe', '👟', 'sh'], ['shirt', '👕', 'sh'],
  ['cheese', '🧀', 'ch'], ['chair', '🪑', 'ch'], ['cherry', '🍒', 'ch'], ['chick', '🐥', 'ch'], ['chocolate', '🍫', 'ch'],
  ['thumb', '👍', 'th'], ['three', '3️⃣', 'th'],
  ['whale', '🐋', 'wh'], ['wheel', '🛞', 'wh'],
];
const RHYMES = [
  [['cat', '🐱'], ['bat', '🦇'], ['hat', '🎩']], [['dog', '🐶'], ['frog', '🐸']], [['bee', '🐝'], ['tree', '🌳'], ['key', '🔑']], [['fox', '🦊'], ['box', '📦']],
  [['star', '⭐'], ['car', '🚗']], [['moon', '🌙'], ['spoon', '🥄']], [['cake', '🎂'], ['snake', '🐍']], [['goat', '🐐'], ['boat', '⛵']], [['house', '🏠'], ['mouse', '🐭']],
  [['bear', '🐻'], ['pear', '🍐']], [['king', '🤴'], ['ring', '💍']], [['train', '🚂'], ['plane', '✈️']], [['duck', '🦆'], ['truck', '🚚']], [['bell', '🔔'], ['shell', '🐚']],
  [['nose', '👃'], ['rose', '🌹']], [['whale', '🐋'], ['snail', '🐌']],
];
const ALL = [...WORDS, ...MORE];
const sized = (lo, hi = lo) => ALL.filter(([w]) => /^[a-z]+$/.test(w) && w.length >= lo && w.length <= hi);

/* ---------- drawing bits ---------- */
const items = (emoji, n, countable = false, gone = 0) =>
  `<div class="q-items n${n > 12 ? 'l' : n > 6 ? 'm' : 's'}">${Array.from({ length: n }, (_, i) => `<span class="q-item${countable ? ' tap' : ''}${i >= n - gone ? ' gone' : ''}">${emoji}</span>`).join('')}</div>`;
// n things in boxes of `by`, so big numbers can be counted a box at a time
const boxes = (emoji, n, by) => {
  const full = Array.from({ length: Math.floor(n / by) }, () => by);
  if (n % by) full.push(n % by);
  return `<div class="q-boxes by${by}">${full.map((c) => `<span class="q-box">${Array.from({ length: c }, () => `<i>${emoji}</i>`).join('')}</span>`).join('')}</div>`;
};
const num = (v) => ({ html: `<b>${v}</b>`, value: v });
function numbers(n, { min = 1, by = [1, 2] } = {}) {
  const set = new Set([n]);
  while (set.size < 3) {
    const v = n + pick(by) * pick([-1, 1]);
    if (v >= min) set.add(v);
  }
  return [...set].sort((a, b) => a - b).map(num);
}
const sum = (html) => `<div class="q-word q-math">${html}</div>`;
const pic = (e) => `<div class="q-pic">${e}</div>`;
const small = ([w, e], wrongSay = `That's ${w}.`) => ({ html: `<span class="q-pic sm">${e}</span>`, value: w, wrongSay });

/* ---------- numbers ---------- */
const count = (lo, hi) => () => {
  const n = rnd(lo, hi), [e, name] = pick(THINGS);
  return { scene: items(e, n, true), say: `How many ${name}? Tap them to count.`, choices: numbers(n), answer: n, praise: `Yes! ${n} ${name}!` };
};
const countBoxes = (by, lo, hi, exact) => () => {
  const n = exact ? rnd(lo / by, hi / by) * by : rnd(lo, hi), [e, name] = pick(THINGS);
  return {
    scene: boxes(e, n, by), say: `How many ${name}? There are ${by} in every full box.`,
    choices: numbers(n, { by: exact ? [by] : [1, by] }), answer: n, praise: `Yes! ${n} ${name}!`,
  };
};
const more = (lo, hi, gap, fewerToo, show) => () => {
  const fewer = fewerToo && Math.random() < 0.5;
  let a, b;
  do { a = rnd(lo, hi); b = rnd(lo, hi); } while (Math.abs(a - b) < gap);
  const [e, name] = pick(THINGS), what = show ? 'number is' : `side has`, word = show ? (fewer ? 'smaller' : 'bigger') : `${fewer ? 'fewer' : 'more'} ${name}`;
  const small_ = Math.min(a, b), big = Math.max(a, b);
  return {
    choiceClass: 'two', say: `Which ${what} ${word}?`, answer: (fewer ? a < b : a > b) ? 0 : 1,
    choices: [a, b].map((v, i) => ({ html: show ? `<b class="q-num">${show(v)}</b>` : items(e, v), value: i })),
    praise: fewer ? `Yes! ${small_} is ${show ? 'smaller' : 'fewer'} than ${big}!` : `Yes! ${big} is ${show ? 'bigger' : 'more'} than ${small_}!`,
  };
};
const add = (max, bMax) => () => {
  const a = rnd(1, max - 1), b = rnd(1, Math.min(max - a, bMax)), [e, name] = pick(THINGS);
  return {
    scene: `<div class="q-sum">${items(e, a)}<span class="q-op">➕</span>${items(e, b)}</div>`, say: `${a} ${name}, and ${b} more. How many altogether?`,
    choices: numbers(a + b, { min: 2 }), answer: a + b, praise: `Yes! ${a} and ${b} makes ${a + b}!`,
  };
};
const LINE = (list, hole) => `<div class="q-line">${list.map((v, i) => `<span class="${i === hole ? 'hole' : ''}">${i === hole ? '?' : v}</span>`).join('')}</div>`;
// a line of numbers going up or down by `by`, with one missing
const line = (lo, hi, by, middle) => () => {
  const step = pick([].concat(by)), len = 5, span = Math.abs(step) * (len - 1), unit = Math.abs(step) >= 5 ? Math.abs(step) : 1;
  const low = rnd(Math.ceil(lo / unit), Math.floor((hi - span) / unit)) * unit, list = Array.from({ length: len }, (_, i) => (step > 0 ? low + i * step : low + span + i * step));
  const hole = middle ? rnd(1, 3) : 4, s = Math.abs(step);
  return {
    scene: LINE(list, hole), say: `${list.map((v, i) => (i === hole ? 'hmm' : v)).join(', ')}. Which number is missing?`,
    choices: numbers(list[hole], { min: 0, by: s >= 5 ? [s] : [1, 2] }), answer: list[hole], praise: `Yes! ${list.join(', ')}!`,
  };
};
const pattern = (rules) => () => {
  const rule = pick(rules), kinds = some(THINGS, 4), seq = Array.from({ length: 7 }, (_, i) => kinds[Number(rule[i % rule.length])]);
  const hole = 6, ans = seq[hole];
  const used = [...new Set(seq)], choices = shuffle([ans, ...some([...used, kinds[3]], 3, [ans])].slice(0, 3));
  return {
    scene: LINE(seq.map((t) => t[0]), hole), say: `${seq.slice(0, hole).map((t) => t[2]).join(', ')}. What comes next?`,
    choices: choices.map((t) => ({ html: `<span class="q-pic sm">${t[0]}</span>`, value: t[2], wrongSay: `Not the ${t[2]}. Say the pattern out loud!` })), answer: ans[2], praise: `Yes! ${cap(ans[2])}!`,
  };
};

/* ---------- letters and words ---------- */
const VOWELS = ['a', 'e', 'i', 'o', 'u'];
const letters = (list, show = (l) => l) => shuffle(list).map((l) => ({ html: `<b class="q-letter">${show(l)}</b>`, value: l, wrongSay: `That's ${l.toUpperCase()}. Try again!` }));
const ABC = 'abcdefghijklmnopqrstuvwxyz'.split('');
const letterAt = (where, show) => () => {
  const [word, e] = pick(where === 'start' ? WORDS : sized(3, 5).filter(([w]) => /[bdgkmnprtx]$/.test(w) && !/ng$|ck$/.test(w)));
  const l = where === 'start' ? word[0] : word.at(-1);
  return {
    scene: pic(e), say: `${cap(word)}! What letter does ${word} ${where} with?`, choices: letters([l, ...some(ABC, 2, [l])], show), answer: l,
    praise: `Yes! ${cap(word)} ${where}s with ${l.toUpperCase()}!`,
  };
};
const missingVowel = () => {
  const [word, e] = pick(sized(3).filter(([w]) => VOWELS.includes(w[1]) && !VOWELS.includes(w[0]) && !/[aeiouwy]$/.test(w) && w !== 'car')), l = word[1];
  return {
    scene: `<div class="q-side"><div class="q-pic">${e}</div><div class="q-word">${word[0]}<u>&nbsp;?&nbsp;</u>${word[2]}</div></div>`, say: `${cap(word)}! Which letter is missing in ${word}?`,
    choices: letters([l, ...some(VOWELS, 2, [l])]), answer: l, praise: `Yes! ${word.toUpperCase().split('').join(', ')}. ${cap(word)}!`,
  };
};
const letterPair = () => {
  const [word, e, p] = pick(PAIRS);
  return {
    scene: `<div class="q-side"><div class="q-pic">${e}</div><div class="q-word"><u>&nbsp;?&nbsp;</u>${word.slice(2)}</div></div>`, say: `${cap(word)}! Which two letters start ${word}?`,
    choices: letters([p, ...some(['sh', 'ch', 'th', 'wh'], 2, [p])]), answer: p, praise: `Yes! ${cap(word)} starts with ${p[0].toUpperCase()}, ${p[1].toUpperCase()}!`,
  };
};
const startsWith = (show) => () => {
  const picks = [];
  for (const w of shuffle(WORDS)) if (picks.length < 3 && !picks.some(([p]) => p[0] === w[0][0])) picks.push(w);
  const [word] = picks[0], L = word[0].toUpperCase();
  return {
    scene: `<div class="q-big-letter">${show(L)}</div>`, say: `Which one starts with ${L}?`, answer: word, praise: `Yes! ${cap(word)} starts with ${L}!`,
    choices: shuffle(picks).map((w) => small(w, `That's ${w[0]}. ${cap(w[0])} starts with ${w[0][0].toUpperCase()}.`)),
  };
};
const endsWith = () => {
  const picks = [];
  for (const w of shuffle(sized(3, 5).filter(([w]) => /[bdgkmnprtx]$/.test(w) && !/ng$|ck$/.test(w)))) if (picks.length < 3 && !picks.some(([p]) => p.at(-1) === w[0].at(-1))) picks.push(w);
  const [word] = picks[0], L = word.at(-1).toUpperCase();
  return {
    scene: `<div class="q-big-letter">&hellip;${L.toLowerCase()}</div>`, say: `Which one ends with ${L}? Listen to the end of the word.`, answer: word, praise: `Yes! ${cap(word)} ends with ${L}!`,
    choices: shuffle(picks).map((w) => small(w, `That's ${w[0]}. ${cap(w[0])} ends with ${w[0].at(-1).toUpperCase()}.`)),
  };
};
const rhyme = () => {
  const [g, h, i] = some(RHYMES, 3), [a, b] = shuffle(g);
  return { scene: pic(a[1]), say: `What rhymes with ${a[0]}?`, choices: shuffle([b, pick(h), pick(i)]).map((w) => small(w, `${cap(a[0])}, ${w[0]}. They don't rhyme.`)), answer: b[0], praise: `Yes! ${cap(a[0])}, ${b[0]}!` };
};
const wordToPicture = (lo, hi) => () => {
  const picks = some(sized(lo, hi), 3), [word] = picks[0];
  return { scene: `<div class="q-word">${word}</div>`, say: 'Which picture matches this word?', again: 'Sound it out! Which picture matches this word?', choices: shuffle(picks).map((w) => small(w)), answer: word, praise: `Yes! It says ${word}!` };
};
// the picture is given; the words look alike when they can (same first letter, or the same length)
const pictureToWord = (lo, hi) => () => {
  const list = sized(lo, hi), [word, e] = pick(list);
  const near = shuffle(list.filter(([w]) => w !== word)).sort((a, b) => (b[0][0] === word[0]) - (a[0][0] === word[0])).slice(0, 2);
  return {
    scene: pic(e), say: `Which word says ${word}?`, answer: word, praise: `Yes! ${word.toUpperCase().split('').join(', ')}. ${cap(word)}!`,
    choices: shuffle([word, ...near.map(([w]) => w)]).map((w) => ({ html: `<b class="q-w">${w}</b>`, value: w, wrongSay: `That says ${w}.` })),
  };
};

/* ---------- Read and find: a few words or a short sentence, and three pictures ---------- */
const read = (text, pictures, choiceClass = '') => ({
  scene: `<div class="q-read">${text.split(' ').map((w) => `<button data-word="${w.replace(/[^\w'-]/g, '')}">${w}</button>`).join(' ')}</div>`,
  say: 'Read it, then find the picture. Tap a word to hear it.', again: text, choiceClass: `read ${choiceClass}`, answer: text,
  choices: shuffle([text, ...pictures.slice(1).map(([t]) => t)]).map((t) => ({ html: pictures.find(([x]) => x === t)[1], value: t, wrongSay: `That one is: ${t}` })), praise: `Yes! ${text}`,
});
const COLORS = { red: ['❤️', '🔴', '📕'], blue: ['💙', '🔵', '📘'], green: ['💚', '🟢', '📗'] }, SHAPES = ['heart', 'ball', 'book'];
const PETS = [['cat', '🐱', 'cats'], ['dog', '🐶', 'dogs'], ['pig', '🐷', 'pigs'], ['frog', '🐸', 'frogs'], ['fox', '🦊', 'foxes'], ['hen', '🐔', 'hens']];
const SPOTS = [['box', '📦'], ['bed', '🛏️'], ['bus', '🚌'], ['car', '🚗']];
const NUM = ['', 'one', 'two', 'three', 'four'];
const place = { on: 'on', under: 'under', 'next to': 'by' };
const at = (who, how, spot) => `<span class="q-at ${place[how]}"><i>${who}</i><i class="o">${spot}</i></span>`;
const READ = [
  () => { // a red ball
    const [c, c2] = some(Object.keys(COLORS), 2), [s, s2] = some([0, 1, 2], 2), p = (cc, ss) => [`a ${cc} ${SHAPES[ss]}`, `<span class="q-pic sm">${COLORS[cc][ss]}</span>`];
    return read(p(c, s)[0], [p(c, s), p(c2, s), p(c, s2)]);
  },
  () => { // three dogs
    const [a, b] = some(PETS, 2), [n, m] = some([2, 3, 4], 2), p = (k, w) => [`${NUM[k]} ${w[2]}`, `<span class="q-many">${`<i>${w[1]}</i>`.repeat(k)}</span>`];
    return read(p(n, a)[0], [p(n, a), p(m, a), p(n, b)]);
  },
  () => { // a big cat and a little dog
    const [a, b] = some(PETS, 2), p = (x, y) => [`a big ${x[0]} and a little ${y[0]}`, `<span class="q-size"><i class="big">${x[1]}</i><i>${y[1]}</i></span>`], c = pick(PETS.filter((x) => x !== a && x !== b));
    return read(p(a, b)[0], [p(a, b), p(b, a), p(a, c)]);
  },
  () => { // The cat is on the box.
    const [a, b] = some(PETS, 2), o = pick(SPOTS), [h, i] = some(Object.keys(place), 2), p = (x, how) => [`The ${x[0]} is ${how} the ${o[0]}.`, at(x[1], how, o[1])];
    return read(p(a, h)[0], [p(a, h), p(a, i), p(b, h)]);
  },
  () => { // The cat and the dog are under the bed.
    const [a, b, c] = some(PETS, 3), o = pick(SPOTS), [h, i] = some(Object.keys(place), 2), p = (x, y, how) => [`The ${x[0]} and the ${y[0]} are ${how} the ${o[0]}.`, at(x[1] + y[1], how, o[1])];
    return read(p(a, b, h)[0], [p(a, b, h), p(a, b, i), p(a, c, h)]);
  },
  () => { // Can a fish swim?
    const [q, yes] = pick(ASK), text = q, ans = yes ? 'Yes' : 'No';
    return {
      ...read(text, [[text, '']]), say: 'Read the question. Is it yes or no? Tap a word to hear it.', answer: ans, praise: `${ans}! You read it!`, choiceClass: 'two read',
      choices: [['Yes', '👍'], ['No', '👎']].map(([w, e]) => ({ html: `<span class="q-yes">${e}<b>${w}</b></span>`, value: w, wrongSay: 'Hmm, read it again!' })),
    };
  },
];
const ASK = [
  ['Can a fish swim?', 1], ['Can a pig fly?', 0], ['Is the sun hot?', 1], ['Is snow hot?', 0], ['Can a frog hop?', 1], ['Can a bus eat?', 0], ['Do dogs have legs?', 1], ['Is milk blue?', 0],
  ['Can a bird fly?', 1], ['Is an ant big?', 0], ['Do cats drive cars?', 0], ['Can you clap?', 1], ['Is a banana yellow?', 1], ['Do fish wear socks?', 0], ['Can a hen lay an egg?', 1], ['Is a bed for sleeping?', 1],
  ['Do trees have leaves?', 1], ['Can a rock sing?', 0], ['Is the moon in the sky?', 1], ['Do bees make honey?', 1], ['Can a hat run?', 0], ['Is ice cold?', 1],
];

export const MAKE = {
  count: [count(1, 5), count(1, 10), count(5, 15), count(10, 20), countBoxes(5, 10, 25), countBoxes(10, 15, 40), countBoxes(10, 30, 60), countBoxes(10, 30, 100, true)],
  more: [more(1, 5, 2), more(1, 10, 3), more(1, 10, 1, true), more(5, 20, 1, true), more(1, 20, 2, true, String), more(10, 50, 3, true, String), more(20, 100, 1, true, String),
    more(5, 18, 1, true, (v) => { const a = rnd(1, v - 1); return `${a} + ${v - a}`; })],
  add: [add(5, 3), add(10, 10), add(15, 10), add(20, 10),
    () => { // some go away
      const a = rnd(3, 10), b = rnd(1, a - 1), [e, name] = pick(THINGS);
      return { scene: items(e, a, false, b), say: `${a} ${name}. ${b} ${b === 1 ? 'goes' : 'go'} away. How many are left?`, choices: numbers(a - b, { min: 0 }), answer: a - b, praise: `Yes! ${a} take away ${b} is ${a - b}!` };
    },
    () => { // written sums, up to 20
      const plus = Math.random() < 0.5, a = plus ? rnd(2, 12) : rnd(6, 20), b = plus ? rnd(2, 8) : rnd(1, Math.min(9, a - 1)), n = plus ? a + b : a - b;
      return { scene: sum(`${a} ${plus ? '+' : '−'} ${b}`), say: `What is ${a} ${plus ? 'plus' : 'take away'} ${b}?`, choices: numbers(n, { min: 0 }), answer: n, praise: `Yes! It makes ${n}!` };
    },
    () => { // the missing number
      const n = rnd(5, 12), a = rnd(1, n - 1);
      return { scene: sum(`${a} + <u>&nbsp;?&nbsp;</u> = ${n}`), say: `${a} plus what makes ${n}?`, choices: numbers(n - a), answer: n - a, praise: `Yes! ${a} plus ${n - a} makes ${n}!` };
    },
    () => { // tens
      const a = rnd(1, 7) * 10, b = rnd(1, (100 - a) / 10) * 10;
      return { scene: sum(`${a} + ${b}`), say: `What is ${a} plus ${b}?`, choices: numbers(a + b, { min: 10, by: [10, 20] }), answer: a + b, praise: `Yes! ${a} plus ${b} is ${a + b}!` };
    }],
  next: [pattern(['01']), pattern(['012']), pattern(['001', '011', '0011']), line(1, 12, 1), line(0, 20, -1), line(5, 40, [1, -1], true), line(0, 60, [2, 10], true), line(0, 60, [5, 3, -2], true)],
  letter: [letterAt('start', (l) => l.toUpperCase()), letterAt('start'), letterAt('end'), missingVowel, letterPair],
  sound: [startsWith((L) => L), startsWith((L) => `${L} ${L.toLowerCase()}`), rhyme, endsWith],
  words: [wordToPicture(3, 3), wordToPicture(4, 4), pictureToWord(3, 4), wordToPicture(5, 5), pictureToWord(5, 6)],
  read: READ,
};
// Fill the jar: { target, start?, goal (shown), say }
const FILL = [[1, 5], [2, 10], [5, 15], [8, 20]].map(([lo, hi]) => () => { const target = rnd(lo, hi); return { target, goal: `Put <b>${target}</b> in the jar`, say: `Put ${target} in the jar!` }; });
FILL.push(
  () => { const start = rnd(2, 8); return { target: 10, start, goal: 'Make <b>10</b>', say: `There are ${start} in the jar. Make it 10!` }; },
  () => { let start = rnd(6, 18), target; do target = rnd(8, 20); while (Math.abs(target - start) < 2 || Math.abs(target - start) > 7); return { target, start, goal: `Make <b>${target}</b>`, say: `There are ${start} in the jar. Make it ${target}!` }; },
  () => { const n = rnd(4, 14), d = rnd(1, 3), up = Math.random() < 0.5; return { target: up ? n + d : n - d, goal: `<b>${d}</b> ${up ? 'more' : 'less'} than <b>${n}</b>`, say: `Put in ${d} ${up ? 'more' : 'less'} than ${n}!` }; },
  () => { const a = rnd(2, 9), b = rnd(2, 9); return { target: a + b, goal: `<b>${a} + ${b}</b>`, say: `Put in ${a} plus ${b}!` }; }
);
const upTo = (n, by = 1) => Array.from({ length: n }, (_, i) => (i + 1) * by);
const POP = [upTo(5), upTo(8), upTo(12), upTo(20), upTo(10).reverse(), upTo(10, 2), upTo(10, 10), upTo(12, 5)];
// Build a word: [shortest, longest, extra letters, how many letters are given]
const SPELL = [[3, 3, 0, 1], [3, 3, 0, 0], [3, 3, 2, 0], [4, 4, 0, 0], [4, 4, 2, 0], [5, 5, 0, 0], [5, 6, 2, 0]];
export function spelling(level) {
  const [lo, hi, extra, given] = SPELL[level - 1], [word, e] = pick(sized(lo, hi));
  return { word, e, given, tiles: shuffle([...word.slice(given), ...some(ABC, extra, [...word])]) };
}
export const LEVELS = { ...Object.fromEntries(Object.entries(MAKE).map(([id, l]) => [id, l.length])), fill: FILL.length, pop: POP.length, spell: SPELL.length };
export { FILL, POP };
const PLANT = ['🌱', '🌿', '🍀', '🪴', '🌷', '🌻', '🌳', '🍎'];

export function learnGames(k) {
  const { app, esc, page, tracker, finish, listen, later, say, chime, dots, ROUND } = k;
  const sayBtn = '<button class="fun-say" data-say aria-label="Say it again">🔊</button>';
  const badge = (tr) => `<div class="q-level" aria-label="Level ${tr.level}">${PLANT[tr.level - 1]} Level ${tr.level}</div>`;
  const start = (kid, id) => {
    const tr = tracker(kid.id, id, LEVELS[id]), from = tr.level;
    return Object.assign(tr, { done: () => finish(kid, id, `<p class="q-grow">${tr.level > from ? `You grew! ${PLANT[from - 1]} ➜ ${PLANT[tr.level - 1]}` : PLANT.slice(0, tr.level).join(' ')}</p>`, tr.level > from) });
  };
  const shake = (el) => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
  const dotOn = () => app.querySelector('.fun-dots span:not(.on)')?.classList.add('on');

  const choices = (id) => (kid) => {
    const tr = start(kid, id);
    let n = 0, q, firstTry, locked;
    function next() {
      if (n >= ROUND) return tr.done();
      q = MAKE[id][tr.level - 1]();
      firstTry = true;
      locked = false;
      app.innerHTML = page(kid, id, `${badge(tr)}${dots(n)}<div class="q-scene">${q.scene || ''}</div>
        <div class="q-choices ${q.choiceClass || ''}">${q.choices.map((c, i) => `<button class="q-choice" data-i="${i}">${c.html}</button>`).join('')}</div>${sayBtn}`);
      later(() => say(q.say), 250);
    }
    listen((e) => {
      if (e.target.closest('[data-say]')) return say(q.again || q.say);
      const w = e.target.closest('[data-word]');
      if (w) { w.classList.add('heard'); return say(w.dataset.word); }
      const item = e.target.closest('.q-item.tap');
      if (item) {
        item.classList.toggle('counted');
        return say(String(app.querySelectorAll('.q-item.counted').length || ''));
      }
      const b = e.target.closest('.q-choice');
      if (!b || locked || b.disabled) return;
      const c = q.choices[Number(b.dataset.i)];
      if (c.value === q.answer) {
        locked = true;
        tr.result(firstTry);
        b.classList.add('right');
        chime([659.25, 880, 1046.5]);
        say(q.praise || pick(PRAISE));
        n++;
        dotOn();
        later(next, q.choiceClass?.includes('read') ? 2600 : 1700);
      } else {
        firstTry = false;
        b.classList.add('wrong');
        b.disabled = true;
        say(c.wrongSay || 'Try again!');
      }
    });
    next();
  };

  /* Fill the jar: tap + and −, then ✅. */
  function fill(kid) {
    const tr = start(kid, 'fill');
    let n = 0, q, count, firstTry, locked;
    const jar = () => {
      app.querySelector('.fill-jar').innerHTML = items(esc(kid.sticker), count);
      app.querySelector('.fill-count').textContent = count;
    };
    function next() {
      if (n >= ROUND) return tr.done();
      q = FILL[tr.level - 1]();
      count = q.start || 0;
      firstTry = true;
      locked = false;
      app.innerHTML = page(kid, 'fill', `${badge(tr)}${dots(n)}
        <div class="fill-goal">${q.goal}</div>
        <div class="fill-row"><div class="fill-jar"></div><div class="fill-count">0</div></div>
        <div class="fill-buttons">
          <button class="fill-btn" data-fill="-1" aria-label="Take one out">➖</button>
          <button class="fill-btn add" data-fill="1" aria-label="Put one in">➕</button>
          <button class="fill-btn done" data-fill="done" aria-label="Done">✅</button>
        </div>${sayBtn}`);
      jar();
      later(() => say(q.say), 250);
    }
    listen((e) => {
      if (e.target.closest('[data-say]')) return say(q.say);
      const b = e.target.closest('[data-fill]');
      if (!b || locked) return;
      if (b.dataset.fill !== 'done') {
        count = Math.max(0, Math.min(25, count + Number(b.dataset.fill)));
        jar();
        return say(String(count));
      }
      if (count === q.target) {
        locked = true;
        tr.result(firstTry);
        chime([659.25, 880, 1046.5]);
        say(`Yes! ${q.target}!`);
        n++;
        dotOn();
        later(next, 1500);
      } else {
        firstTry = false;
        say(count < q.target ? 'More! Put some in.' : 'Too many! Take some out.');
        shake(app.querySelector('.fill-jar'));
      }
    });
    next();
  }

  /* Pop the bubbles in order: 1, 2, 3… (later backwards, and in twos, tens and fives) */
  function pop(kid) {
    const tr = start(kid, 'pop'), seq = POP[tr.level - 1];
    const cells = shuffle(Array.from({ length: 20 }, (_, i) => i)).slice(0, seq.length);
    let i = 0, misses = 0;
    const how = seq[0] > seq[1] ? `Count back from ${seq[0]}!` : seq[0] > 1 ? `Count in ${{ 2: 'twos', 5: 'fives', 10: 'tens' }[seq[0]]}!` : 'Pop the bubbles in order.';
    app.innerHTML = page(kid, 'pop', `${badge(tr)}<div class="pop-next">Find <b>${seq[0]}</b></div>
      <div class="pop-field">${cells.map((cell, j) => `<button class="bubble-btn" data-n="${seq[j]}" style="left:${(cell % 5) * 20 + rnd(2, 6)}%;top:${Math.floor(cell / 5) * 23.5 + rnd(1, 4)}%;animation-delay:${(j % 5) * 0.3}s">${seq[j]}</button>`).join('')}</div>${sayBtn}`);
    later(() => say(`${how} Start with ${seq[0]}!`), 250);
    // the first numbers are shown; in the harder levels, only while they get going
    const showNext = () => { app.querySelector('.pop-next').innerHTML = tr.level < 5 || i < 3 ? `Find <b>${seq[i]}</b>` : 'What comes <b>next?</b>'; };
    listen((e) => {
      if (e.target.closest('[data-say]')) return say(`Find ${seq[i]}!`);
      const b = e.target.closest('.bubble-btn');
      if (!b || i >= seq.length || b.classList.contains('popped')) return;
      if (Number(b.dataset.n) === seq[i]) {
        b.classList.add('popped');
        say(String(seq[i]));
        chime([523.25 + ++i * 20]);
        if (i < seq.length) return showNext();
        tr.bump(misses <= 1 ? 1 : misses >= 4 ? -1 : 0);
        later(() => tr.done(), 900);
      } else {
        misses++;
        shake(b);
        say(`Find ${seq[i]}!`);
      }
    });
  }

  /* Build a word: tap the letters in order. */
  function spell(kid) {
    const tr = start(kid, 'spell');
    let n = 0, q, i, misses, locked, last = '';
    const slots = () => [...q.word].map((l, j) => `<span class="${j < i ? 'in' : j === i ? 'now' : ''}">${j < i ? l : ''}</span>`).join('');
    function next() {
      if (n >= ROUND) return tr.done();
      do q = spelling(tr.level); while (q.word === last);
      last = q.word;
      i = q.given;
      misses = 0;
      locked = false;
      app.innerHTML = page(kid, 'spell', `${badge(tr)}${dots(n)}<div class="q-scene">${pic(q.e)}</div><div class="sp-slots">${slots()}</div>
        <div class="sp-tiles">${q.tiles.map((l) => `<button class="sp-tile" data-l="${l}">${l}</button>`).join('')}</div>${sayBtn}`);
      later(() => say(`Build the word ${q.word}!`), 250);
    }
    listen((e) => {
      if (e.target.closest('[data-say]')) return say(`${q.word}. The next letter is ${q.word[i]?.toUpperCase() || ''}.`);
      const b = e.target.closest('.sp-tile');
      if (!b || locked || b.disabled) return;
      if (b.dataset.l !== q.word[i]) {
        misses++;
        shake(b);
        say(misses > 1 ? `Find ${q.word[i].toUpperCase()}!` : `Not ${b.dataset.l.toUpperCase()} yet. Say it slowly: ${q.word}.`);
        if (misses > 1) app.querySelector(`.sp-tile[data-l="${q.word[i]}"]:not(:disabled)`)?.classList.add('hint');
        return;
      }
      b.disabled = true;
      app.querySelectorAll('.sp-tile.hint').forEach((t) => t.classList.remove('hint'));
      i++;
      app.querySelector('.sp-slots').innerHTML = slots();
      if (i < q.word.length) { chime([523.25 + i * 60]); return say(b.dataset.l.toUpperCase()); }
      locked = true;
      tr.result(!misses);
      app.querySelector('.sp-slots').classList.add('done');
      chime([659.25, 880, 1046.5]);
      say(`${[...q.word].join(', ').toUpperCase()}. ${cap(q.word)}!`);
      n++;
      dotOn();
      later(next, 2300);
    });
    next();
  }

  return { ...Object.fromEntries(Object.keys(MAKE).map((id) => [id, choices(id)])), fill, pop, spell };
}
