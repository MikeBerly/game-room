/*
 * roll3-themes.js — how each 3D world of Roll Along looks: its sky, road, colours and scenery. A level can ask for
 * another time of day (mood: 'dusk' | 'night' | 'dawn').
 *
 * road.style is painted in roll3-draw.js: 0 planks, 1 icing, 2 snow, 3 metal plates, 4 glowing lines, 5 xylophone bars, 6 sand.
 * big and small are the scenery (roll3-props.js) standing on the islands beside the road; g is how strong gravity is.
 */
export const THEMES = {
  toy: {
    sky: { top: '#3f9bff', mid: '#d4f0ff', low: '#8fd0ff' }, cloud: '#ffffff', fog: 0.0095,
    road: { style: 0, a: '#f0c078', b: '#d99a52', side: '#b8763a', under: '#8f5a2e', rail: '#ff5b5b', railtop: '#ff7d72', edge: '#fff2d6' },
    pal: { hot: '#ff4d4d', trim: '#ffc93c', post: '#3f8cff', wall: '#fff2d9', steel: '#9aa5bd', wood: '#b9793f', lift: '#35c27a', rail: '#ffffff', rock: '#b08a6a', crack: '#ffb56b', crack2: '#ffd08a', boost: '#ff7a1a', tube: '#8fe3ff' },
    land: { top: '#8be06a', rock: '#c98f5a' }, pillars: 'post', pillarColors: ['#ff5b5b', '#3fa7ff', '#ffc93c', '#35c27a'],
    big: ['blocks', 'house', 'bear', 'castle', 'tree', 'robot', 'tree', 'ferris'], small: ['crayon', 'drum', 'flower', 'bush', 'blocks', 'top'], air: ['balloon', 'kite'],
  },
  sweet: {
    sky: { top: '#ff9ed0', mid: '#fff0f6', low: '#ffd0e6' }, cloud: '#fff4fa', fog: 0.0095,
    road: { style: 1, a: '#ffc2dd', b: '#ffa3cb', side: '#a86a44', under: '#7d4a30', rail: '#8a5638', railtop: '#a86a44', edge: '#ffffff' },
    pal: { hot: '#ff4d8d', trim: '#ffd84a', post: '#a06bff', wall: '#fff6e4', steel: '#c9b6d9', wood: '#d99a5b', lift: '#5fd0c0', rail: '#ffffff', rock: '#d99a5b', crack: '#f0c078', crack2: '#ffdba0', boost: '#ff5fa2', tube: '#ffc6e6', sticky: '#8a5230' },
    land: { top: '#fff1f7', rock: '#c98a5e' }, pillars: 'cane', pillarColors: ['#ff4d6d', '#57c8ff', '#8dd94a'],
    big: ['lollipop', 'icecream', 'cupcake', 'cane', 'donut', 'cake', 'lollipop'], small: ['gumdrop', 'cookie', 'gumdrop', 'cane', 'cupcake'], air: ['balloon'],
    sunColor: '#fff0e0', up: '#fff0fa', down: '#e8b8d8',
  },
  snow: {
    sky: { top: '#4f8fd9', mid: '#e8f6ff', low: '#bfe0f5' }, cloud: '#ffffff', fog: 0.0115,
    road: { style: 2, a: '#dcebf8', b: '#b4d2ec', side: '#7fa9cf', under: '#5f86ad', rail: '#5fb7f0', railtop: '#9fdcff', edge: '#8fd0f7' },
    pal: { hot: '#ff5a5a', trim: '#ffd23f', post: '#3f7fd0', wall: '#e6f5ff', steel: '#9db4cc', wood: '#a8713f', lift: '#4fc0ee', rail: '#ffffff', rock: '#9fb4c9', crack: '#a9def7', crack2: '#c9ecfb', boost: '#ff6a3d', tube: '#bfeaff' },
    land: { top: '#ffffff', rock: '#8aa4c4' }, pillars: 'rock', pillarColors: ['#a9c8e4', '#8fb3d6'],
    big: ['pine', 'pine', 'iceberg', 'igloo', 'snowman', 'pine', 'cabin'], small: ['penguin', 'pine', 'snowman', 'iceberg', 'penguin'], fall: 'snow',
    sunColor: '#fff6e8', sunPower: 1.02, up: '#e6f4ff', down: '#a9bfe0',
  },
  bots: {
    sky: { top: '#40559c', mid: '#ffd9b0', low: '#b79ac0' }, cloud: '#ffe9d8', fog: 0.0105,
    road: { style: 3, a: '#8f9bb8', b: '#7c89a8', side: '#4a5474', under: '#363f5c', rail: '#ffb43f', railtop: '#ffd07a', edge: '#ffc93c', railMat: 9 },
    pal: { hot: '#ff6a3d', trim: '#ffc93c', post: '#4a5474', wall: '#dfe5f2', steel: '#aab6cf', wood: '#8a93a8', lift: '#2fb5b0', rail: '#ffc93c', rock: '#7d88a3', crack: '#ff9a5a', crack2: '#ffb98a', boost: '#ff4d6a', tube: '#7fe8e0' },
    land: { top: '#8f9ab3', rock: '#565f7d' }, pillars: 'truss', pillarColors: ['#5b678a', '#e0803a'],
    big: ['gear', 'chimney', 'robot', 'tank', 'arm', 'gear', 'robot'], small: ['crate', 'lamp', 'gear', 'crate', 'tank'],
    sunColor: '#ffdcb0', sunPower: 1.05, up: '#e8dcff', down: '#8a7aa8',
  },
  space: {
    sky: { top: '#0b0b2e', mid: '#3a1f6e', low: '#120a34', stars: true }, cloud: null, fog: 0.007,
    road: { style: 4, a: '#2b2a63', b: '#38367c', side: '#1b1a48', under: '#141338', rail: '#ff5fd2', railtop: '#ff9be6', edge: '#38e8ff' },
    pal: { hot: '#ff4fb0', trim: '#ffd84a', post: '#5b6bff', wall: '#c9d2ff', steel: '#aab6e8', wood: '#6a5fc0', lift: '#27d3a8', rail: '#38e8ff', rock: '#8d84a8', crack: '#a06bff', crack2: '#c08bff', boost: '#ff8a1f', tube: '#7fd8ff' },
    land: { top: '#6a5fb0', rock: '#4a4180' }, pillars: null, pillarColors: ['#5b6bff'],
    big: ['rocket', 'crystal', 'crystal', 'dome'], small: ['crystal', 'asteroid', 'crystal'], float: ['planet', 'moonlet', 'asteroid', 'star', 'saucer', 'planet', 'crystal'],
    sun: [0.35, -0.4, 0.8], sunColor: '#e6dcff', sunPower: 1.0, up: '#b9b0ff', down: '#5a3f9a', upPower: 0.7, g: 0.55, far: 190,
  },
  dino: {
    sky: { top: '#3fa4ee', mid: '#e6f9ea', low: '#a4ded6' }, cloud: '#ffffff', fog: 0.0095,
    road: { style: 6, a: '#f2d79a', b: '#e3bd78', side: '#a5713f', under: '#7d5230', rail: '#6fc24a', railtop: '#97dd6a', edge: '#fff3cf' },
    pal: { hot: '#ff7a3d', trim: '#ffd23f', post: '#a5713f', wall: '#fff3dc', steel: '#b8b0a0', wood: '#a8713f', lift: '#57c26a', rail: '#fff3cf', rock: '#a08a70', crack: '#e0a868', crack2: '#f0c48a', boost: '#ff6a2a', tube: '#a8f0c8', tile: '#ffffff' },
    land: { top: '#8fd45a', rock: '#b8794a' }, pillars: 'rock', pillarColors: ['#c98f5a', '#b8794a'],
    big: ['palm', 'longneck', 'volcano', 'threehorn', 'palm', 'palm', 'plateback'], small: ['fern', 'egg', 'fern', 'bone', 'mushroom', 'flower'], air: ['flyer'],
    sunColor: '#fff0c8', up: '#fff6e0', down: '#c9a27a',
  },
  dream: {
    sky: { top: '#6f8bff', mid: '#ffe6fb', low: '#c9b8ff' }, cloud: '#ffffff', fog: 0.0095,
    road: { style: 5, a: '#ffffff', b: '#b9aef0', side: '#9a8be0', under: '#7567c0', rail: '#ff8fd0', railtop: '#ffb8e2', edge: '#ffd84a' },
    pal: { hot: '#ff5f9e', trim: '#ffd84a', post: '#7a6bff', wall: '#fff6ff', steel: '#b8b4dc', wood: '#c99ad0', lift: '#4fd0b0', rail: '#ffffff', rock: '#b8a8d8', crack: '#ffc98a', crack2: '#ffe0b0', boost: '#ff7a3d', tube: '#c8e8ff' },
    land: { top: '#c8f0b8', rock: '#a894d8' }, pillars: 'post', pillarColors: ['#ff8fd0', '#7fb8ff', '#ffd84a', '#8fe0b8'],
    big: ['mushroom', 'rainbow', 'castle', 'tree', 'crystal', 'balloon'], small: ['flower', 'mushroom', 'crystal', 'bush'], air: ['balloon', 'star'],
  },
  dragon: { // (sea: lava far below, all around)
    sky: { top: '#3b2a78', mid: '#ffb27a', low: '#ff7a4a' }, cloud: null, fog: 0.0098, sea: '#ff6a1f',
    road: { style: 9, a: '#8478a8', b: '#685c8c', side: '#4a3f66', under: '#33294d', rail: '#ff8a3d', railtop: '#ffb35c', edge: '#ffd27a' },
    pal: { hot: '#ff4d3d', trim: '#ffc93c', post: '#4a3f66', wall: '#d8cfee', steel: '#a9a2c4', wood: '#9a6238', lift: '#2fc2a0', rail: '#ffe2a8', rock: '#8a7a9c', crack: '#b09ad0', crack2: '#c8b6e4', boost: '#ff8a1f', tube: '#ffd0a0' },
    land: { top: '#7a6a9c', rock: '#4f4370', wet: 1 }, pillars: 'rock', pillarColors: ['#5d5080', '#4f4370'],
    big: ['spire', 'volcano', 'crystal', 'dragon', 'spire', 'castle', 'crystal'], small: ['crystal', 'torch', 'egg', 'spire', 'torch'], air: ['drake'], fall: 'embers',
    sunColor: '#ffd0a0', sunPower: 1.08, up: '#d8ccff', down: '#c87a6a',
  },
};

const MOODS = {
  dawn: { sky: { top: '#7aa4ee', mid: '#ffeedd', low: '#f0cfe0' }, sunColor: '#ffe2c4', down: '#d8a8c0', cloud: '#fff0ea' },
  dusk: { sky: { top: '#5a55b8', mid: '#ffcfa0', low: '#c793c4' }, sunColor: '#ffc890', sunPower: 1.1, up: '#ffd8d0', down: '#8a6ab0', cloud: '#ffdccf' },
  night: { sky: { top: '#0d1440', mid: '#3f4fa0', low: '#1c2460', stars: true }, sunColor: '#c8d4ff', sunPower: 0.85, up: '#a8b8ff', down: '#5a5fa8', upPower: 0.72, downPower: 0.5, cloud: '#5f6bb0' },
};
const made = new Map();
export function themeOf(def) {
  if (def.place) return def.place; // (Rescue Team has its own: rescue3-places.js)
  const key = `${def.theme}|${def.mood || ''}`;
  if (!made.has(key)) made.set(key, { ...THEMES[def.theme], ...(MOODS[def.mood] || {}) });
  return made.get(key);
}
