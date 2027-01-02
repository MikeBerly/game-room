/*
 * drawing-words.js — what there is to draw in 🖍️ Draw & guess (drawing.js) and 🙈 Peekaboo pictures (together3.js).
 *
 * Every word has a picture, a family (animal, sea, bug…) and how hard it is to draw (1 to 3). A child's own setting, 1 easy,
 * 2 middle or 3 tricky, decides what they're asked to draw and which pictures they choose from when they guess: three that look
 * nothing alike (read out loud), four, or eight that mostly belong together. Each iPad works those out for its own child from the game's id,
 * so they stay the same all through a picture and nothing about them has to be shared.
 */
import { DINOS, dinoSVG } from './dino-art.js';

const LIST = `
animal: cat🐱1 dog🐶1 rabbit🐰1 bear🐻1 lion🦁1 pig🐷1 mouse🐭2 tiger🐯2 cow🐮2 monkey🐵2 fox🦊2 panda🐼1 koala🐨2 frog🐸1 elephant🐘2 giraffe🦒2 horse🐴3 zebra🦓3 kangaroo🦘3 camel🐫3 hippo🦛3 sheep🐑1 hedgehog🦔1 unicorn🦄3 squirrel🐿️3
sea: fish🐟1 whale🐳1 dolphin🐬2 shark🦈2 octopus🐙1 crab🦀2 turtle🐢1 seashell🐚2 lobster🦞3 mermaid🧜‍♀️3 pufferfish🐡3
bird: bird🐦1 duck🦆1 owl🦉2 penguin🐧1 chick🐥1 flamingo🦩3 parrot🦜3 swan🦢3 rooster🐓3 bat🦇2
bug: butterfly🦋1 spider🕷️1 bee🐝1 snail🐌1 ladybug🐞1 ant🐜2 caterpillar🐛2 snake🐍1 lizard🦎2 scorpion🦂3
dino: egg🥚1 bone🦴1 volcano🌋1 dragon🐉3 crocodile🐊2
go: car🚗1 bus🚌1 train🚂1 boat⛵1 rocket🚀1 truck🚚1 fire+truck🚒2 police+car🚓2 tractor🚜2 race+car🏎️2 bike🚲2 motorbike🏍️3 scooter🛴2 airplane✈️1 helicopter🚁2 flying+saucer🛸1 big+ship🚢2 canoe🛶2 skateboard🛹1
fruit: apple🍎1 banana🍌1 strawberry🍓1 watermelon🍉1 grapes🍇2 pineapple🍍2 pear🍐1 cherries🍒1 lemon🍋1 carrot🥕1 corn🌽2 broccoli🥦2 pumpkin🎃1 mushroom🍄1 tomato🍅1
treat: cake🎂1 ice+cream🍦1 pizza🍕1 lollipop🍭1 donut🍩1 cookie🍪1 cupcake🧁2 hot+dog🌭2 hamburger🍔2 popcorn🍿3 taco🌮2 cheese🧀1 fried+egg🍳1 pretzel🥨2 sandwich🥪2 pancakes🥞2
sky: sun☀️1 moon🌙1 star⭐1 cloud☁️1 rainbow🌈1 lightning⚡1 snowflake❄️2 raindrop💧1 planet🪐1 tornado🌪️2 fire🔥1 Earth🌍2
outside: flower🌷1 tree🌳1 sunflower🌻2 cactus🌵1 palm+tree🌴2 leaf🍁2 rose🌹2 mountain⛰️1 island🏝️2 snowman⛄1 house🏠1 castle🏰2 tent⛺1 fountain⛲3 ferris+wheel🎡3 bridge🌉3
wear: hat🎩1 shoe👟2 sock🧦1 crown👑1 glasses👓1 dress👗2 shirt👕1 boot👢2 mitten🧤1 scarf🧣2 ring💍2 backpack🎒2 pants👖1 bow🎀2 cap🧢2 umbrella☂️1
thing: key🔑1 bell🔔1 clock⏰1 book📖1 pencil✏️1 light+bulb💡1 scissors✂️3 cup☕1 spoon🥄1 phone📱1 camera📷2 TV📺1 candle🕯️1 bed🛏️2 door🚪1 broom🧹2 bathtub🛁2 hammer🔨2 magnet🧲1 present🎁1 letter✉️1 flashlight🔦2 chair🪑2
play: ball⚽1 kite🪁1 balloon🎈1 guitar🎸2 drum🥁1 trumpet🎺2 piano🎹2 teddy+bear🧸2 dice🎲1 yo-yo🪀1 puzzle+piece🧩2 violin🎻3 roller+skate🛼3 trophy🏆2 basketball🏀1
pretend: ghost👻1 robot🤖1 heart❤️1 tooth🦷1 ear👂2 eye👁️1 nose👃2 hand✋1 foot🦶2 fairy🧚3 alien👽1 smiley+face😀1 wizard🧙3 pirate+flag🏴‍☠️2 clown🤡2 treasure+map🗺️3`;

// [word, picture, family, how hard, dinosaur's id]
export const DG_WORDS = LIST.trim().split('\n').flatMap((row) => {
  const [fam, words] = row.split(/: (.*)/);
  return words.split(' ').map((w) => { const [, name, pic, hard] = w.match(/^([A-Za-z+-]+)(.+)([123])$/u); return [name.replace(/\+/g, ' '), pic, fam, Number(hard)]; });
});
const HARD = { brachiosaurus: 1, trex: 2, triceratops: 2, stegosaurus: 2, pteranodon: 2 };
for (const d of DINOS) DG_WORDS.push([d.name, dinoSVG(d.id, 'dw-dino'), 'dino', HARD[d.id] || 3, d.id]);

const THE = new Set(['sun', 'moon', 'Earth']), PLAIN = new Set(['glasses', 'grapes', 'cherries', 'pants', 'scissors', 'pancakes', 'popcorn', 'cheese', 'broccoli', 'corn', 'lightning', 'fire']);
export const wordOf = (n) => DG_WORDS[n] || ['?', '❓', '', 1];
/** "a cat", "an owl", "the sun", "glasses" */
export const aWord = (n) => { const w = wordOf(n)[0]; return THE.has(w) ? `the ${w}` : PLAIN.has(w) ? w : `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w}`; };
/** …as the iPad's voice should read it */
export const sayWord = (n) => aWord(n).replace('T. rex', 'T Rex');

/* ---------- chance that every iPad can repeat ---------- */
export const seedOf = (s) => { let h = 0x811c9dc5; for (const ch of String(s)) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193); return h >>> 0; };
export function dice(seed) {
  let a = seedOf(seed);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const mix = (arr, r) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- a child's own setting ---------- */
export const LEVELS = { 1: ['🐣', 'Easy', '3 pictures, read out loud'], 2: ['🙂', 'Middle', '4 pictures'], 3: ['🧠', 'Tricky', '8 pictures that look alike'] };
const ALL = [...DG_WORDS.keys()], fam = (n) => DG_WORDS[n][2], hard = (n) => DG_WORDS[n][3];
// Pictures too much alike to tell apart from a drawing: never offered against each other to a child on easy or middle.
const TWINS = [['cupcake', 'cake'], ['basketball', 'ball'], ['car', 'race car'], ['car', 'police car'], ['truck', 'fire truck'], ['boat', 'big ship'], ['bear', 'teddy bear'], ['sun', 'sunflower'], ['tree', 'broccoli'], ['egg', 'fried egg'], ['raindrop', 'fire'], ['moon', 'banana'], ['lemon', 'egg'], ['crocodile', 'lizard'], ['star', 'seashell'], ['bow', 'butterfly'], ['cookie', 'pizza'], ['ball', 'cookie'], ['Earth', 'ball'], ['tomato', 'apple'], ['chick', 'bird'], ['duck', 'bird'], ['duck', 'chick'], ['ghost', 'octopus'], ['lollipop', 'balloon'], ['balloon', 'raindrop'], ['tent', 'mountain'], ['mountain', 'volcano'], ['snake', 'caterpillar']];
const twin = (a, b) => TWINS.some(([x, y]) => (wordOf(a)[0] === x && wordOf(b)[0] === y) || (wordOf(a)[0] === y && wordOf(b)[0] === x));

/** The pictures a child chooses from: the right one, and others to suit their level. */
export function choicesFor(word, level, seed) {
  const r = dice(`${seed}/pick`), out = [word], pool = mix(ALL.filter((n) => n !== word), r);
  const take = (n, ok) => { for (const w of pool) { if (out.length >= n) break; if (!out.includes(w) && ok(w)) out.push(w); } };
  if (level === 1) take(3, (w) => hard(w) === 1 && !out.some((o) => fam(o) === fam(w) || twin(o, w)));
  else if (level === 3) { take(6, (w) => fam(w) === fam(word) || twin(w, word)); take(8, () => true); }
  else { take(2, (w) => fam(w) === fam(word) && hard(w) < 3 && !twin(word, w)); take(4, (w) => hard(w) < 3 && !out.some((o) => twin(o, w))); }
  return mix(out, r);
}
/** Three things for the child who draws: easy ones, or (tricky) harder ones. Never one that has been drawn in this game. */
export function offerFor(level, seed, used = []) {
  const r = dice(`${seed}/offer`), ok = level === 1 ? [1] : level === 3 ? [2, 3] : [1, 2], out = [];
  for (const w of mix(ALL.filter((n) => ok.includes(hard(n)) && !used.includes(n)), r)) if (out.length < 3 && !out.some((o) => fam(o) === fam(w))) out.push(w);
  return out;
}

/* ---------- everybody draws ---------- */
// (the extra bit is for the children on middle and tricky)
const EXTRAS = ['wearing a silly hat', 'in the rain', 'on top of a mountain', 'at a birthday party', 'with very long legs', 'in space', 'under a rainbow', 'with a big moustache', 'having a picnic', 'at the beach', 'with wings', 'in the snow', 'with a tiny friend', 'covered in spots', 'under the sea', 'wearing big boots', 'with a super cape', 'eating ice cream'];
const EVERYBODY = ALL.filter((n) => hard(n) < 3 && ['animal', 'sea', 'bird', 'bug', 'dino', 'go', 'pretend', 'outside', 'treat'].includes(fam(n)) && !['bone', 'ear', 'nose', 'hand', 'foot', 'eye', 'tooth', 'bridge', 'mountain', 'island', 'egg'].includes(wordOf(n)[0]));
export function promptFor(seed, used = []) {
  const r = dice(`${seed}/all`), left = EVERYBODY.filter((n) => !used.includes(n));
  return { word: mix(left.length ? left : EVERYBODY, r)[0], extra: Math.floor(r() * EXTRAS.length) };
}
export const extraOf = (i) => EXTRAS[i] || EXTRAS[0];

/* ---------- a clue, half way through Say it out loud ---------- */
const CLUES = { animal: 'It’s an animal.', sea: 'It lives in the sea.', bird: 'It can have wings.', bug: 'It’s a creepy-crawly.', dino: 'Think of dinosaurs!', go: 'It takes you places.', fruit: 'It’s a fruit or a vegetable.', treat: 'You can eat it.', sky: 'Look outside, and up!', outside: 'You see it outside.', wear: 'You can wear it or carry it.', thing: 'Look around the house.', play: 'You can play with it.', pretend: 'It’s a bit special.' };
const BODY = ['tooth', 'ear', 'eye', 'nose', 'hand', 'foot'], MAGIC = ['ghost', 'robot', 'fairy', 'alien', 'wizard', 'clown'], OWN = { seashell: 'You find it on the beach.', egg: 'Something may hatch from it.', fire: 'It’s hot!', 'smiley face': 'It’s happy!', heart: 'It means love.', dragon: 'It’s from a story.', mermaid: 'It’s from a story.', unicorn: 'It’s from a story.' };
export const clueOf = (n) => { const [w, , f] = wordOf(n); return OWN[w] || (BODY.includes(w) ? 'It’s a part of you.' : MAGIC.includes(w) ? 'It’s somebody from a story.' : CLUES[f] || CLUES.pretend); };

/* ---------- the silly creatures' names ---------- */
const A = ['Wobble', 'Zig', 'Bumble', 'Snorkel', 'Fluffa', 'Giggle', 'Tumble', 'Sprinkle', 'Boing', 'Waffle', 'Noodle', 'Jelly', 'Hiccup', 'Pickle', 'Twinkle', 'Mumble'];
const B = ['saurus', 'pus', 'doodle', 'foot', 'bug', 'snout', 'wiggle', 'pants', 'whiskers', 'bottom', 'beast', 'tron', 'fish', 'toes', 'puff', 'bird'];
export const creatureName = (seed) => { const r = dice(`${seed}/name`); return `The ${A[Math.floor(r() * A.length)]}${B[Math.floor(r() * B.length)]}`; };
