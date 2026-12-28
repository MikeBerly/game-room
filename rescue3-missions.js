/*
 * rescue3-missions.js — the 24 missions of Rescue Team, three in each of eight places, with three friends in each. (The
 * pieces they're made of: class Lay in rescue3-build.js; the places: rescue3-places.js; the friends: rescue3-friends.js.)
 *
 * The first one in every place is the shortest. Ids from the first Rescue Team are kept, so friends who were rescued then
 * are still rescued. A friend is [name in rescue3-friends.js, what they're called].
 */
import { PLACES } from './rescue3-places.js';
import { mission } from './rescue3-build.js';
import { seeded } from './roll3-road.js';

const M = (id, name, place, call, friends, lay) => ({ id: 'rt-' + id, name, place: PLACES[place], call, friends, lay });

export const WORLDS = [
  { id: 'town', name: 'Town', icon: '🚒', color: '#ff5a4a', missions: [
    M('kittens', 'Kitten Corner', 'town', 'Three little cats are lost in town!', [['kitten', 'a kitten'], ['cat', 'a cat'], ['tiger', 'a tiger cub']], (t) => t.bridge({ look: 'draw' }).turn(-45).fetch('ladder', { side: 1 }).turn(60).island({ side: -1, look: 'rise' }).gate({ look: 'roller' }).turn(-50).fetch('basket', { side: -1 }).bridge({ look: 'swing' })),
    M('puppies', 'Puppy Park', 'town', 'The puppies ran out of the park!', [['puppy', 'a puppy'], ['poodle', 'a poodle'], ['fox', 'a fox']], (t) => t.gate({ look: 'castle' }).turn(50).ledge({ side: 1 }).turn(-70, 15).swap({ look: 'rise' }).island({ side: -1, look: 'light', len: 5 }).turn(50).lock(3, 'bird').fetch('balloon', { side: 1 }).turn(-40).ride({ look: 'raft', len: 8 })),
    M('fire', 'Fire, Fire!', 'town', 'Nee-naw! There are fires to put out!', [['mouse', 'a mouse'], ['hamster', 'a hamster'], ['hedgehog', 'a hedgehog']], (t) => t.clear('fire', 3).turn(55).fetch('ladder', { side: -1 }).turn(-60).bridge({ look: 'draw' }).clear('fire', 5).floors({ n: 3, exit: 2, ledges: [[1, 1]] }).turn(40).gate({ look: 'roller' }).turn(-45).clear('fire', 6).fetch('ladder', { side: 1 })),
  ] },
  { id: 'farm', name: 'Farm', icon: '🚜', color: '#35a35a', missions: [
    M('chicks', 'Chick Hill', 'farm', 'The chicks are all over the farm!', [['chick', 'a chick'], ['hen', 'a hen'], ['duck', 'a duck']], (t) => t.clear('hay', 3).hill(1.6).turn(-50).island({ side: 1, look: 'plank', n: 3 }).gate({ look: 'barn' }).turn(60).fetch('basket', { side: -1 }).hill(-1.4).clear('duck', 4).turn(-45).ledge({ side: -1 }).bridge({ look: 'log' })),
    M('farm', 'Muddy Farm', 'farm', 'Some little animals are stuck in the mud!', [['piglet', 'a piglet'], ['calf', 'a calf'], ['lamb', 'a lamb']], (t) => t.gate({ look: 'barn' }).turn(45).fetch('dig', { side: 1 }).bridge({ look: 'plank', n: 4 }).turn(-65, 15).lock(4, 'egg').island({ side: 1, how: 'ride', look: 'raft', len: 5 }).clear('hay', 5).turn(50).fetch('dig', { side: -1 }).ride({ look: 'cart', len: 10 })),
    M('honk', 'Honk, Honk!', 'farm', 'Honk the horn, they are in the way!', [['goose', 'a goose'], ['foal', 'a little horse'], ['bunny2', 'a brown bunny']], (t) => t.clear('duck', 4).turn(-55).fetch('balloon', { side: 1 }).lock(5, 'apple').turn(60).clear('hay', 4).ride({ look: 'balloon', len: 12, arc: 4 }).island({ side: -1, look: 'log' }).turn(-50).clear('duck', 7).gate({ look: 'barn' }).turn(40).island({ side: 1, look: 'plank', n: 4 })),
  ] },
  { id: 'sea', name: 'Sea', icon: '⚓', color: '#1f9ede', missions: [
    M('pond', 'Froggy Pond', 'pond', 'Ribbit! Somebody is stuck at the pond!', [['frog', 'a frog'], ['turtle', 'a turtle'], ['fish', 'a fish']], (t) => t.bridge({ look: 'turtle', n: 3 }).turn(50).island({ side: 1, look: 'rise' }).ride({ look: 'raft', len: 7 }).turn(-60).island({ side: -1, look: 'turtle', n: 3, len: 5.4 }).clear('slime', 4).turn(45).fetch('basket', { side: 1 }).bridge({ look: 'log' })),
    M('whale', 'Whale Bay', 'sea', 'There is a big splash in the bay!', [['whale', 'a baby whale'], ['dolphin', 'a dolphin'], ['jellyfish', 'a jellyfish']], (t) => t.bridge({ look: 'whale', len: 6.5 }).turn(-50).island({ side: 1, how: 'ride', look: 'boat', len: 6 }).turn(40).lock(4, 'star').ride({ look: 'whale', len: 9 }).island({ side: -1, look: 'whale', len: 6.2 }).turn(-55).clear('crab', 5).fetch('slide', { side: 1 }).bridge({ look: 'draw' })),
    M('harbour', 'Busy Harbour', 'sea', 'The harbour needs a hand with the boats!', [['crab', 'a crab'], ['otter', 'an otter'], ['flamingo', 'a flamingo']], (t) => t.ride({ look: 'boat', len: 9 }).turn(55).fetch('dig', { side: -1 }).ride({ look: 'crane', len: 4, bow: 3.5, arc: 1.5 }).turn(-45).swap({ look: 'swing' }).island({ side: 1, how: 'ride', look: 'raft', len: 5 }).turn(-40).clear('crab', 6).lock(6, 'crab').turn(60).fetch('heli', { side: 1 }).ride({ look: 'boat', len: 10 })),
  ] },
  { id: 'jungle', name: 'Jungle', icon: '🌴', color: '#2f9e44', missions: [
    M('jungle', 'Jungle Jumble', 'jungle', 'Who is calling from the trees?', [['monkey', 'a monkey'], ['parrot', 'a parrot'], ['koala', 'a koala']], (t) => t.gate({ look: 'vines' }).turn(-50).fetch('basket', { side: 1 }).bridge({ look: 'log' }).turn(60).island({ side: -1, look: 'plank', n: 3 }).lock(5, 'bird').turn(-45).ledge({ side: 1 }).bridge({ look: 'croc', len: 6.5 })),
    M('treetops', 'Treetop Tower', 'jungle', 'They climbed too high in the trees!', [['sloth', 'a sloth'], ['owl', 'an owl'], ['squirrel', 'a squirrel']], (t) => t.bridge({ look: 'log' }).turn(45).floors({ n: 4, exit: 3, ledges: [[1, 1], [2, -1]] }).turn(-50).ride({ look: 'cable', len: 11, up: -2.2 }).gate({ look: 'vines' }).turn(60).fetch('ladder', { side: -1 }).ride({ look: 'cable', len: 9, up: -1.6 }).lock(6, 'apple').boing({ to: 11 })),
    M('river', 'River Crossing', 'jungle', 'The big river is in the way!', [['elephant', 'a baby elephant'], ['hippo', 'a hippo'], ['lion', 'a lion cub']], (t) => t.bridge({ look: 'elephant', len: 6.5 }).turn(-45).island({ side: -1, look: 'croc', len: 6.2 }).turn(50).ride({ look: 'raft', len: 8 }).bridge({ look: 'turtle', n: 4 }).turn(-55).fetch('dig', { side: 1 }).lock(7, 'crab').turn(50).bridge({ look: 'croc', len: 6.5 }).island({ side: 1, look: 'log' }).gate({ look: 'vines' })),
  ] },
  { id: 'dino', name: 'Dino Valley', icon: '🦕', color: '#c8763a', missions: [
    M('dig', 'Dino Dig', 'dino', 'Little dinosaurs are stuck in the sand!', [['trex', 'a baby T. rex'], ['threehorn', 'a baby three-horn'], ['clubtail', 'a baby club-tail']], (t) => t.fetch('dig', { side: 1 }).bridge({ look: 'longneck', len: 6.5 }).turn(50).gate({ look: 'bone' }).fetch('dig', { side: -1 }).turn(-60).clear('rock', 4).island({ side: 1, look: 'plank', n: 3 }).turn(45).ride({ look: 'flyer', len: 12, arc: 4 })),
    M('longneck', 'Longneck Lane', 'dino', 'Climb on! The longnecks will help!', [['longneck', 'a baby longneck'], ['plateback', 'a baby plate-back'], ['flyer', 'a baby flyer']], (t) => t.bridge({ look: 'longneck', len: 6.5 }).turn(-55).fetch('neck', { side: 1 }).lock(5, 'egg').turn(60).island({ side: -1, look: 'longneck', len: 6.2 }).clear('rock', 5).lift(2.7).turn(-50).ride({ look: 'flyer', len: 13, up: -1, arc: 4 }).fetch('neck', { side: -1 }).gate({ look: 'bone' })),
    M('volcano', 'Volcano Valley', 'lava', 'Rumble, rumble! Get everyone away from the volcano!', [['duckbill', 'a baby duck-bill'], ['raptor', 'a baby raptor'], ['egg', 'a dinosaur egg']], (t) => t.clear('rock', 3).bridge({ look: 'draw' }).turn(50).fetch('heli', { side: 1 }).turn(-45).clear('fire', 5).ride({ look: 'flyer', len: 13, arc: 4 }).island({ side: -1, look: 'longneck', len: 6.2 }).turn(55).floors({ n: 3, exit: 2, ledges: [[1, -1]] }).gate({ look: 'bone' }).turn(-45).bridge({ look: 'plank', n: 5 })),
  ] },
  { id: 'snow', name: 'Snow', icon: '⛄', color: '#4aa8ec', missions: [
    M('snow', 'Snowy Slope', 'snow', 'Brrr! Somebody is out in the snow!', [['penguin', 'a penguin'], ['seal', 'a seal'], ['bunny', 'a bunny']], (t) => t.clear('snow', 3).turn(-45).bridge({ look: 'ice', n: 4 }).hill(-1.2).fetch('dig', { side: 1 }).turn(60).clear('penguin', 4).island({ side: -1, how: 'ride', look: 'raft', len: 5 }).turn(-50).gate({ look: 'ice' }).fetch('slide', { side: 1 }).bridge({ look: 'rise' })),
    M('plough', 'Snowed In', 'snow', 'The road is full of snow. Bring the snow plough!', [['husky', 'a husky'], ['reindeer', 'a reindeer'], ['snowowl', 'a snowy owl']], (t) => t.clear('snow', 4).gate({ look: 'ice' }).turn(50).fetch('dig', { side: -1 }).clear('snow', 6).turn(-60).lock(6, 'penguin').island({ side: 1, look: 'ice', n: 3, len: 5.4 }).ride({ look: 'cable', len: 11, up: 1.6 }).turn(45).clear('penguin', 5).fetch('balloon', { side: -1 }).bridge({ look: 'tile', n: 5 })),
    M('peak', 'Mountain Rescue', 'dusk', 'They are stuck on the mountain. Get the helicopter!', [['polarbear', 'a polar bear cub'], ['goat', 'a mountain goat'], ['wolf', 'a wolf cub']], (t) => t.lift(2.7).turn(-50).fetch('heli', { side: 1 }).clear('rock', 4).turn(55).floors({ n: 4, exit: 3, ledges: [[2, 1]] }).ride({ look: 'cable', len: 11, up: -2.4 }).turn(-45).clear('snow', 5).ride({ look: 'heli', len: 14, arc: 4, up: -1 }).turn(40).island({ side: -1, look: 'ice', n: 4, len: 5.6 }).gate({ look: 'ice' })),
  ] },
  { id: 'space', name: 'Space', icon: '🚀', color: '#6a5cff', missions: [
    M('space', 'Space Station', 'station', 'Beep beep! A call from far away!', [['alien', 'an alien'], ['robot', 'a robot'], ['unicorn', 'a unicorn']], (t) => t.gate({ look: 'laser' }).turn(50).bridge({ look: 'light' }).fetch('balloon', { side: 1 }).turn(-60).ride({ look: 'ufo', len: 8, arc: 2 }).island({ side: 1, look: 'light' }).lock(4, 'star').turn(50).ledge({ side: -1 }).swap({ look: 'light' })),
    M('moon', 'Moon Base', 'moon', 'There is goo all over the moon!', [['moonmouse', 'a moon mouse'], ['threeeye', 'a three-eyed alien'], ['rover', 'a little rover']], (t) => t.clear('slime', 4).turn(-50).bridge({ look: 'light' }).fetch('dig', { side: 1 }).gate({ look: 'laser' }).turn(60).island({ side: -1, how: 'ride', look: 'ufo', len: 6, arc: 1.5 }).clear('slime', 6).ride({ look: 'ufo', len: 10, arc: 3 }).turn(-55).lock(7, 'slime').fetch('heli', { side: -1 }).boing({ to: 12 })),
    M('rocket', 'Countdown', 'moon', 'Five, four, three, two, one!', [['spacedog', 'a space dog'], ['spacemonkey', 'a space monkey'], ['star', 'a little star']], (t) => t.gate({ look: 'laser' }).ride({ look: 'rocket', len: 14, arc: 5, count: 5 }).turn(50).floors({ n: 5, exit: 3, ledges: [[4, 1], [1, -1]] }).turn(-55).lock(8, 'star').bridge({ look: 'tile', n: 5 }).turn(50).island({ side: 1, how: 'ride', look: 'ufo', len: 6, arc: 1.5 }).ride({ look: 'rocket', len: 15, up: -3, arc: 6, count: 10 })),
  ] },
  { id: 'numbers', name: 'Number Town', icon: '🔢', color: '#ff5f9e', missions: [
    M('spots', 'Ladybird Lane', 'numbers', 'Ladybirds with one, two and three spots are lost!', [['spots1', 'the ladybird with one spot'], ['spots2', 'the ladybird with two spots'], ['spots3', 'the ladybird with three spots']], (t) => t.bridge({ look: 'tile', n: 3 }).turn(50).island({ side: 1, look: 'tile', n: 3 }).lock(3, 'apple').turn(-55).fetch('balloon', { side: -1 }).clear('balloon', 3).floors({ n: 3, exit: 2, ledges: [[1, 1]] }).turn(45).lock(2, 'star').bridge({ look: 'tile', n: 4 })),
    M('legs', 'Count the Legs', 'numbers', 'How many legs do they have? Go and see!', [['starfish', 'a starfish with five arms'], ['ant', 'an ant with six legs'], ['octopus', 'an octopus with eight arms']], (t) => t.lock(5, 'duck').turn(-50).bridge({ look: 'tile', n: 5 }).fetch('balloon', { side: 1 }).turn(60).clear('balloon', 6).island({ side: -1, look: 'tile', n: 4, len: 5.6 }).lock(6, 'bird').turn(-45).floors({ n: 5, exit: 4, ledges: [[2, -1]] }).turn(45).lock(8, 'egg').ride({ look: 'balloon', len: 12, arc: 4, up: -3 })),
    M('ten', 'Up to Ten', 'numbers', 'Four, seven and ten spots. Can you find them?', [['spots4', 'the ladybird with four spots'], ['spots7', 'the ladybird with seven spots'], ['spots10', 'the ladybird with ten spots']], (t) => t.ride({ look: 'rocket', len: 14, arc: 5, count: 10 }).turn(50).lock(7, 'duck').fetch('balloon', { side: 1 }).bridge({ look: 'tile', n: 7, len: 7 }).turn(-60).clear('balloon', 9).floors({ n: 6, high: 2.2, exit: 5, ledges: [[3, 1]] }).turn(50).lock(10, 'star').island({ side: -1, look: 'tile', n: 5, len: 6 }).lock(9, 'apple').bridge({ look: 'light' })),
  ] },
];
export const MISSIONS = WORLDS.flatMap((w) => w.missions.map((m) => Object.assign(m, { world: w })));
export const missionById = (id) => MISSIONS.find((m) => m.id === id) || null;
const made = new Map();
/** The level of a mission, for buildLevel. */
export function levelOf(m) { if (!made.has(m.id)) made.set(m.id, mission(m)); return made.get(m.id); }

/* ---------- surprise rescues ---------- */
const KITS = { // what fits a place: bridges, rides, gates, things in the way, ways to fetch someone, things to count
  town: [['draw', 'rise', 'swing', 'light'], ['raft', 'boat', 'balloon'], ['roller', 'castle'], ['fire'], ['ladder', 'basket', 'balloon', 'slide'], ['bird', 'apple', 'star']],
  farm: [['plank', 'log', 'draw'], ['raft', 'cart', 'balloon'], ['barn'], ['hay', 'duck'], ['basket', 'dig', 'balloon'], ['egg', 'apple', 'duck']],
  sea: [['whale', 'draw', 'swing', 'turtle'], ['boat', 'whale', 'raft', 'crane'], ['castle', 'roller'], ['crab', 'duck'], ['slide', 'balloon', 'heli', 'dig'], ['crab', 'star', 'duck']],
  jungle: [['log', 'plank', 'croc', 'elephant', 'turtle'], ['raft', 'cable'], ['vines'], ['rock', 'crab'], ['basket', 'ladder', 'dig'], ['bird', 'apple', 'crab']],
  dino: [['longneck', 'log', 'plank'], ['flyer', 'raft'], ['bone', 'vines'], ['rock'], ['neck', 'dig', 'heli'], ['egg', 'apple']],
  snow: [['ice', 'rise', 'log'], ['cable', 'raft', 'heli'], ['ice'], ['snow', 'penguin'], ['dig', 'slide', 'heli', 'balloon'], ['penguin', 'star']],
  moon: [['light', 'tile', 'rise'], ['ufo', 'rocket'], ['laser'], ['slime', 'rock'], ['balloon', 'heli', 'dig'], ['star', 'slime']],
  numbers: [['tile', 'light'], ['balloon', 'rocket'], ['roller', 'castle'], ['balloon'], ['balloon', 'slide'], ['duck', 'apple', 'egg', 'star', 'bird', 'balloon']],
};
/**
 * A mission that's made up: the same number always gives the same one, so two iPads can play it. With friends from
 * everywhere. up: how high it counts (3 to 10).
 */
export function surprise(seed, { up = 6 } = {}) {
  const r = seeded(seed * 7919 + 13), pick = (l) => l[Math.floor(r() * l.length)], place = pick(Object.keys(KITS)), [decks, rides, gates, items, ways, count] = KITS[place], all = MISSIONS.flatMap((m) => m.friends), friends = [];
  while (friends.length < 3) { const f = pick(all); if (!friends.includes(f)) friends.push(f); }
  const n = (lo, hi) => lo + Math.floor(r() * (Math.min(hi, up) - lo + 1)), side = () => (r() < 0.5 ? -1 : 1), last = {};
  const other = (k, l) => { let v = pick(l); for (let i = 0; i < 5 && v === last[k]; i++) v = pick(l); return (last[k] = v); };
  const D = { whale: { len: 6.5 }, longneck: { len: 6.5 }, elephant: { len: 6.5 }, croc: { len: 6.5 }, plank: { n: 4 }, tile: { n: n(3, 5) }, turtle: { n: 4 }, ice: { n: 4 } }, V = { boat: { len: 8 }, whale: { len: 8 }, crane: { len: 4, bow: 3.5, arc: 1.5 }, cable: { len: 10, up: 1.4 }, flyer: { len: 12, arc: 4 }, heli: { len: 13, arc: 4 }, balloon: { len: 12, arc: 4 }, ufo: { len: 9, arc: 2 }, rocket: { len: 14, arc: 5, count: up > 6 ? 10 : 5 }, cart: { len: 10 } };
  const helped = [(t) => t.island({ side: side(), look: 'rise' }), (t) => t.ledge({ side: side() }), (t) => t.fetch(other('way', ways), { side: side() }), (t) => t.fetch(other('way', ways), { side: side() })], steps = [];
  const shuffle = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const work = shuffle([(t) => { const k = other('deck', decks); t.bridge({ look: k, ...D[k] }); }, (t) => { const k = other('ride', rides); t.ride({ look: k, len: 7, ...V[k] }); }, (t) => t.gate({ look: other('gate', gates) }), (t) => t.clear(other('item', items), n(3, 6)), (t) => t.lock(n(2, 10), other('count', count)), (t) => { const k = other('deck', decks); t.bridge({ look: k, ...D[k] }); }, (t) => t.clear(other('item', items), n(3, 6))]).slice(0, 5), who = shuffle(helped).slice(0, 3);
  for (let i = 0; i < 5; i++) { steps.push(work[i]); if (i < 3) steps.push(who[i]); }
  let way = side();
  const def = mission({ id: 'rt-surprise-' + seed, place: PLACES[place], friends, lay: (t) => steps.forEach((s, i) => { s(t); if (i % 2 === 0) { t.turn(way * (40 + Math.round(r() * 5) * 5)); way = -way; } }) });
  return Object.assign(def, { name: 'Surprise rescue', call: 'Somebody needs help! Let us go and see!', surprise: seed, up, world: WORLDS.find((w) => w.id === (place === 'moon' ? 'space' : place)) });
}
