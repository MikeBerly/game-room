/*
 * rescue3-places.js — the places of Rescue Team: their sky, roads, ground and what stands there. Like the themes of Roll
 * Along (roll3-themes.js), with ground of their own (rescue3-land.js, which says what `land` can hold).
 *
 * row: houses along the street; kerb: lamps and such right beside it; near, mid, big: what stands close to the road, a bit
 * further, and far off; wetThings: on the water; shore: at its edge; sky3: in the air; back: the mountains all round.
 */
import { scene } from './rescue3-land.js';

const make = (q) => ({ look: { railH: 0.36, ...q.look }, g: 1, fog: 0.0088, sunPower: 1.12, scene, pillars: null, far: 170, ...q });
const PAL = { hot: '#ff5a4a', trim: '#ffd23f', post: '#5b6b95', wall: '#fff2d9', steel: '#9aa5bd', wood: '#c08a50', lift: '#35c27a', rail: '#ffffff', rock: '#b3a48e', crack: '#ffb56b', crack2: '#ffd08a', boost: '#ff7a1a', tube: '#8fe3ff', dirt: '#e0bd80' };

export const PLACES = {
  town: make({
    dust: '#e9e6df', sky: { top: '#3f9bff', mid: '#dcf2ff', low: '#a8dcff' },
    road: { style: 7, a: '#8a92a8', b: '#ffffff', side: '#c9cedd', under: '#8a92a8', rail: '#f1f3f9', railtop: '#ffffff', edge: '#dfe3ee' },
    pal: { ...PAL, wall: '#fff2d9', rock: '#c4c9d8', post: '#5b6b95' },
    land: { top: '#86d862', top2: '#a4e272', rock: '#b9b2a4', sand: '#e8dcb8', water: '#3fa4ea', hills: 2.2, deep: 1.9 },
    row: ['home', 'home', 'shop', 'flats', 'home', 'shop'], kerb: ['lamppost', 'lamppost', 'hydrant', 'postbox', 'bench'], near: ['flower', 'bush', 'flower', 'flower'], mid: ['tree', 'appletree', 'tree', 'bush', 'fountain', 'swingset', 'car', 'tree'], big: ['tree', 'home', 'tree', 'flats', 'appletree'],
    wetThings: ['boat', 'boat', 'buoy'], wetMany: 10, shore: ['seagrass', 'bush'], sky3: ['cloud3', 'balloon', 'cloud3'], back: ['peakgreen'],
  }),
  farm: make({
    dust: '#e3cda0', sky: { top: '#4fa8ff', mid: '#fff3d6', low: '#bfe6ff' },
    road: { style: 8, a: '#dcb67c', b: '#c4965c', side: '#a87c4a', under: '#8a6238', rail: '#fff8e8', railtop: '#ffffff', edge: '#86cc5a' },
    pal: { ...PAL, hot: '#e0564a', post: '#b9793f', wall: '#fff3dc', rock: '#c9a878', dirt: '#b98a5a' },
    land: { top: '#94d85a', top2: '#c4e06a', rock: '#c49a68', sand: '#dcc088', water: '#4fb0e4', hills: 3, deep: 1.8 },
    kerb: ['sunflower', 'sunflower', 'haybale'], near: ['flower', 'flower', 'bush', 'sunflower'], mid: ['cow', 'sheep', 'appletree', 'haybale', 'sheep', 'veg', 'tree', 'scarecrow', 'tractor', 'cow'], big: ['barn', 'tree', 'windmill', 'silo', 'paddock', 'appletree', 'tree', 'paddock'], bigEach: 105,
    wetThings: ['seagrass'], wetMany: 8, shore: ['seagrass', 'seagrass', 'bush'], sky3: ['cloud3'], back: ['peakgreen'],
  }),
  pond: make({
    dust: '#e6dcc0', sky: { top: '#49b0e8', mid: '#eafbe6', low: '#a8e4dc' },
    road: { style: 0, a: '#dcab6c', b: '#c08a4c', side: '#a06f3c', under: '#7d5230', rail: '#8fd46a', railtop: '#b4ea8a', edge: '#f2d8a8' },
    pal: { ...PAL, hot: '#ff7a4a', post: '#a5713f', rock: '#b8ac8c' },
    land: { top: '#7fd070', top2: '#a8dc6a', rock: '#a89c80', sand: '#d8cc94', water: '#46b8c4', hills: 2.4, deep: 1.5 },
    kerb: ['mushroom', 'flower', 'bush'], near: ['flower', 'mushroom', 'bush', 'fern'], mid: ['tree', 'tree', 'bush', 'mushroom', 'bloom', 'tree'], big: ['tree', 'bigtree', 'tree'], bigEach: 60,
    wetThings: ['seagrass', 'boat'], wetMany: 12, shore: ['seagrass', 'seagrass', 'bigleaf'], sky3: ['cloud3', 'gull'], back: ['peakgreen'],
  }),
  sea: make({
    dust: '#fff6da', sky: { top: '#2f9cf0', mid: '#e4f8ff', low: '#8fdcf0' }, fog: 0.0078,
    road: { style: 0, a: '#ecc48a', b: '#d4a262', side: '#b47c44', under: '#8f5f33', rail: '#ffffff', railtop: '#ffffff', edge: '#fff2d6' },
    pal: { ...PAL, hot: '#ff5a5a', post: '#a5713f', rock: '#e0cc98', dirt: '#f0dc9c' }, water: -1.9,
    land: { top: '#8ad468', top2: '#b4e070', rock: '#d0b88a', sand: '#f6e4ae', water: '#22a8dc', sea: -1.9 },
    kerb: null, near: ['shell', 'starfish', 'flower', 'shell'], nearStep: 2, mid: ['palm', 'umbrella', 'palm', 'sandcastle', 'hut', 'palm'], midStep: 2.4, big: ['palm', 'palm', 'hut', 'lighthouse', 'palm'], bigEach: 45,
    wetThings: ['boat', 'dolphin', 'buoy', 'boat', 'searock', 'ship', 'dolphin', 'searock'], wetMany: 34, shore: ['shell', 'seagrass', 'starfish'], sky3: ['gull', 'cloud3', 'gull'], back: null, sunColor: '#fff4d0',
  }),
  jungle: make({
    dust: '#d8e0b0', sky: { top: '#3fb0c8', mid: '#e8fbd8', low: '#8fdcb8' }, fog: 0.0098,
    road: { style: 9, a: '#d8c890', b: '#bca970', side: '#9a8450', under: '#7a6438', rail: '#4fae52', railtop: '#78cc64', edge: '#a8b868' },
    pal: { ...PAL, hot: '#ff7a3a', post: '#8f6a44', wall: '#e0cc94', rock: '#a89a78', dirt: '#b08a58', wood: '#a5713f' },
    land: { top: '#4fb452', top2: '#7cc850', rock: '#a08a62', sand: '#d0c084', water: '#2fb0a8', hills: 3.6, deep: 2.2 },
    kerb: ['bigleaf', 'bloom', 'fern'], near: ['fern', 'bigleaf', 'bloom', 'fern', 'mushroom'], nearStep: 1.9, mid: ['bigtree', 'bananas', 'palm', 'bigtree', 'bigleaf', 'bananas', 'bigtree'], midStep: 2.7, big: ['bigtree', 'bigtree', 'treehouse', 'bigtree', 'ruin'], bigEach: 48,
    wetThings: ['searock', 'seagrass'], wetMany: 12, shore: ['bigleaf', 'fern', 'seagrass'], sky3: ['parrot', 'parrot', 'cloud3'], back: ['peakgreen'], sunColor: '#fff4c8',
  }),
  dino: make({
    dust: '#f3dfae', sky: { top: '#4aa8ec', mid: '#fff0d0', low: '#b8e0d0' },
    road: { style: 6, a: '#ecd8b4', b: '#d6b88c', side: '#b98a54', under: '#8a6238', rail: '#c98f5a', railtop: '#e0ac74', edge: '#fff3cf' },
    pal: { ...PAL, hot: '#ff7a3d', post: '#a5713f', wall: '#e8c898', rock: '#b99470', dirt: '#dcb478', trim: '#ffd23f' },
    land: { top: '#8fd05c', top2: '#bcd864', rock: '#c08a5c', sand: '#ecd498', water: '#3fb0d0', hills: 3.8, deep: 2.2 },
    kerb: ['fern', 'egg', 'bone'], near: ['fern', 'fern', 'egg', 'flower', 'mushroom'], mid: ['palm', 'threehorn', 'plateback', 'nest', 'palm', 'fern', 'bananas', 'threehorn'], midStep: 3.6, big: ['longneck', 'palm', 'bigvolcano', 'palm', 'longneck', 'ribs', 'palm'], bigEach: 80,
    wetThings: ['searock'], wetMany: 6, shore: ['fern', 'seagrass', 'bigleaf'], sky3: ['flyer', 'cloud3', 'flyer'], back: ['peakred'], sunColor: '#fff4dc', up: '#f4f6ea', down: '#c9a27a',
  }),
  lava: make({
    dust: '#d8a890', sky: { top: '#5a4a9c', mid: '#ffc08a', low: '#e08a70' }, fog: 0.0092,
    road: { style: 6, a: '#c8a08c', b: '#a87c6c', side: '#7a5448', under: '#5a3c34', rail: '#6a4a44', railtop: '#8a645c', edge: '#e8c4a8' },
    pal: { ...PAL, hot: '#ffb43f', post: '#7a5448', wall: '#c89c84', rock: '#7a5a50', dirt: '#a87c6c', trim: '#ffd23f' },
    land: { top: '#8a6a5c', top2: '#a8846a', rock: '#6a4a44', sand: '#ffb45a', water: '#ff6a1f', wet: 1, hills: 4.4, deep: 2.1 },
    kerb: ['bone', 'egg'], near: ['fern', 'bone', 'egg'], nearStep: 4, mid: ['geyser', 'threehorn', 'palm', 'nest', 'plateback', 'geyser'], midStep: 4.6, big: ['bigvolcano', 'longneck', 'ribs', 'bigvolcano'], bigEach: 120,
    sky3: ['flyer', 'cloud3'], back: ['peakred'], sunColor: '#ffd0a0', up: '#ffe0d0', down: '#a86a5a',
  }),
  snow: make({
    dust: '#ffffff', sky: { top: '#4f8fe0', mid: '#eaf6ff', low: '#c8e4f6' }, fall: 'snow', fog: 0.0098,
    road: { style: 2, a: '#d0e4f6', b: '#aeccea', side: '#7fa9cf', under: '#5f86ad', rail: '#5fb7f0', railtop: '#9fdcff', edge: '#8fd0f7' },
    pal: { ...PAL, hot: '#ff5a5a', post: '#3f7fd0', wall: '#e6f5ff', rock: '#a4b8d0', wood: '#a8713f', dirt: '#f4faff', cap: '#ffffff' },
    land: { top: '#f6fbff', top2: '#e2f0fc', rock: '#8fa6c4', sand: '#e8f6ff', water: '#5cc0ee', kind: 2, hills: 4, deep: 2 },
    kerb: ['snowman', 'sledge'], near: ['pine', 'iceberg'], nearStep: 5, mid: ['bigpine', 'pine', 'snowman', 'bigpine', 'penguin', 'igloo', 'bigpine'], midStep: 3.2, big: ['bigpine', 'bigpine', 'lodge', 'bigpine', 'igloo'], bigEach: 62,
    wetThings: ['floe', 'floe', 'penguin'], wetMany: 14, shore: ['iceberg'], sky3: ['cloud3'], back: ['peaksnow'], backMany: 19, sunColor: '#fff2dc', sunPower: 0.98, up: '#e6f4ff', down: '#a9bfe0',
  }),
  dusk: make({ // the snowy mountains in the evening
    dust: '#ffffff', sky: { top: '#2c3a8c', mid: '#ffb9a8', low: '#b8a0dc' }, fall: 'snow', fog: 0.0094,
    road: { style: 2, a: '#c4d0f0', b: '#a0b0e0', side: '#7484c0', under: '#5a68a4', rail: '#ffb43f', railtop: '#ffd47a', edge: '#9ab0f0' },
    pal: { ...PAL, hot: '#ff6a5a', post: '#4a5aa8', wall: '#dfe4ff', rock: '#8a94c4', wood: '#a8713f', dirt: '#eef0ff', cap: '#ffffff' },
    land: { top: '#e2e6ff', top2: '#c8d0f8', rock: '#7a82b4', sand: '#dce4ff', water: '#5a90e0', kind: 2, hills: 5, deep: 2.2 },
    kerb: ['lamppost', 'snowman'], near: ['pine'], nearStep: 5, mid: ['bigpine', 'pine', 'bigpine', 'lodge', 'bigpine'], midStep: 3.4, big: ['bigpine', 'lodge', 'bigpine', 'bigpine'], bigEach: 60,
    wetThings: ['floe'], wetMany: 8, sky3: ['cloud3'], back: ['peaksnow'], backMany: 21, sunColor: '#ffd0b0', sunPower: 0.85, up: '#c8ccff', down: '#8a7ac0', upPower: 0.72, downPower: 0.5,
  }),
  moon: make({
    dust: '#d8d0f0', sky: { top: '#0a0a2c', mid: '#33206a', low: '#160c3c', stars: true }, fog: 0.0072, g: 0.8,
    road: { style: 3, a: '#aab4d4', b: '#949ec4', side: '#6a74a0', under: '#4a5480', rail: '#38e8ff', railtop: '#a8f6ff', edge: '#ffd23f' },
    pal: { ...PAL, hot: '#ff5fd2', trim: '#ffd84a', post: '#6a74b0', wall: '#c9d2ff', rock: '#9a90c0', wood: '#8a7ad0', dirt: '#b0a6d4', cap: '#c9c0ea' },
    land: { top: '#aaa0d0', top2: '#9088bc', rock: '#7468a4', sand: '#8dffc4', water: '#3fe8a0', wet: 2, kind: 3, hills: 3.4, deep: 1.8 },
    kerb: ['flag', 'crystal'], near: ['moonrock', 'crystal', 'moonrock'], nearStep: 4, mid: ['moondome', 'rover', 'crystal', 'dish', 'moonrock', 'crystal'], midStep: 4.6, big: ['moondome', 'rocket', 'crystal', 'dish', 'moonrock'], bigEach: 100,
    sky3: ['hover', 'planet', 'star', 'planet'], skyStep: 11, back: ['peakmoon'], sun: [0.35, -0.4, 0.8], sunColor: '#efe6ff', sunPower: 1, up: '#b9b0ff', down: '#5a3f9a', upPower: 0.75,
  }),
  station: make({ // no ground at all
    dust: '#9fd8ff', sky: { top: '#0b0b2e', mid: '#3a1f6e', low: '#120a34', stars: true }, fog: 0.007, g: 0.8, water: undefined,
    road: { style: 4, a: '#2b2a63', b: '#38367c', side: '#1b1a48', under: '#141338', rail: '#ff5fd2', railtop: '#ff9be6', edge: '#38e8ff' },
    pal: { ...PAL, hot: '#ff4fb0', trim: '#ffd84a', post: '#5b6bff', wall: '#c9d2ff', rock: '#6a62a8', wood: '#7a6ad8', dirt: '#8a80c0' },
    land: null, float: ['planet', 'moonlet', 'asteroid', 'star', 'saucer', 'planet', 'crystal', 'moonlet', 'star'], sky3: ['hover', 'star'], skyStep: 13,
    sun: [0.35, -0.4, 0.8], sunColor: '#e6dcff', sunPower: 1, up: '#b9b0ff', down: '#5a3f9a', upPower: 0.7,
  }),
  numbers: make({
    dust: '#ffffff', sky: { top: '#6f9bff', mid: '#ffeefc', low: '#c8d8ff' },
    road: { style: 5, a: '#ffffff', b: '#b9aef0', side: '#9a8be0', under: '#7567c0', rail: '#ff8fd0', railtop: '#ffb8e2', edge: '#ffd84a' },
    pal: { ...PAL, hot: '#ff5f9e', trim: '#ffd84a', post: '#7a6bff', wall: '#fff6ff', rock: '#c0b4e8', wood: '#e0b070', dirt: '#ffe0b0' },
    land: { top: '#a4e4a8', top2: '#c4ec9c', rock: '#b8a4e4', sand: '#fff0c0', water: '#6fc0ff', hills: 2.4, deep: 1.8 },
    kerb: ['ladybird', 'pencil', 'flower'], near: ['flower', 'flower', 'ladybird'], mid: ['numblock', 'dice', 'candytree', 'ladybird', 'abacus', 'numblock', 'pencil', 'candytree'], midStep: 3.8, big: ['candytree', 'numblock', 'candytree', 'dice', 'pencil'], bigEach: 70,
    wetThings: ['boat'], wetMany: 6, shore: ['seagrass'], sky3: ['numball', 'numball', 'cloud3'], skyStep: 9, back: ['peakpastel'], sunColor: '#fff2f0', up: '#fff0fc', down: '#c4a8d8',
  }),
};
for (const [id, p] of Object.entries(PLACES)) p.id = id;
