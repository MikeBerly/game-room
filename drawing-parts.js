/*
 * drawing-parts.js — what is drawn in pieces in 🖍️ Draw & guess (drawing.js).
 *
 *   KINDS      🧩 Build it together: a creature, rocket, house, ice cream or robot in three parts, top to bottom, each on paper 1000 by 500.
 *              joins: [where part 0 meets part 1, where part 1 meets part 2] (x, left and right); parts: [{ what, em, say }];
 *              shapes: for each part a few outlines { line: [[x, y, …]], pour: [x, y], stamps: [[stamp, size, x, y]] }: dots to trace
 *              for a child on easy, and what the robot draws for somebody who had to go
 *   SCENES     🌆 One big picture: everybody draws a piece, 1000 by 750, side by side. backdrop() paints the pale world behind it, which runs
 *              on from one piece to the next, so the pieces always join up
 */
import { creatureName, dice, mix, DG_WORDS } from './drawing-words.js';

export const PART_H = 500;
const arc = (cx, cy, rx, ry, from, to, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry)]; }).flat();
const ring = (x, y, r) => arc(x, y, r, r, 0, 360);
const flip = (p) => p.map((v, i) => (i % 2 ? v : 1000 - v));
const both = (p) => { const out = [...p]; for (let i = p.length - 2; i >= 0; i -= 2) out.push(1000 - p[i], p[i + 1]); return out; }; // the same again, mirrored
const two = (p) => [p, flip(p)];
const box = (x, y, w, h) => [x, y, x, y, x + w, y, x + w, y, x + w, y + h, x + w, y + h, x, y + h, x, y + h, x, y, x, y]; // (each corner twice, or it's drawn round)
const X = (line, pour, stamps = []) => ({ line, pour, stamps });
const E2 = (y, x = 75) => [['eye', 32, 500 - x, y], ['eye', 32, 500 + x, y]];

export const KINDS = {
  creature: {
    em: '👾', name: 'Silly creature', one: 'creature', joins: [[430, 570], [360, 640]],
    parts: [['a silly head', '🙃', 'Draw a silly head!'], ['a middle, with arms', '💪', 'Now draw a middle with arms, for somebody else’s head!'], ['legs and feet', '🦶', 'Last one! Draw legs and feet.']],
    shapes: [
      [X([[430, 500, ...arc(500, 250, 200, 180, 112, 428), 570, 500], ...two([420, 85, 380, 20])], [500, 250], [...E2(220), ['smile', 32, 500, 335]]),
        X([both([430, 500, 430, 420, 290, 420, 290, 100, 500, 100]), [500, 100, 500, 35]], [500, 380], [...E2(210, 90), ['teeth', 32, 500, 330], ['nose', 8, 500, 32]]),
        X([both([430, 500, 430, 425, 320, 370, 285, 250, 290, 50, 400, 135, 500, 125])], [500, 420], [['eye', 32, 500, 200], ['nose', 16, 500, 290], ['moustache', 32, 500, 350]])],
      [X([both([360, 500, 300, 400, 270, 250, 330, 110, 430, 50, 430, 0]), ...two([285, 200, 190, 130, 110, 60])], [500, 250], [['spots', 32, 500, 200], ['spots', 32, 500, 360]]),
        X([both([360, 500, 360, 450, 290, 450, 290, 60, 430, 60, 430, 0]), ...two([290, 150, 190, 210, 230, 290, 120, 350])], [500, 300], [['bow', 32, 500, 120], ['star', 32, 500, 290]]),
        X([both([360, 500, 210, 390, 190, 220, 320, 80, 430, 50, 430, 0]), ...two([200, 260, 60, 190, 90, 330, 215, 370])], [500, 300], [['heart', 32, 500, 250]])],
      [X([both([360, 0, 360, 380, 260, 400, 260, 460, 440, 460, 440, 160, 500, 150])], [500, 80], [['spots', 16, 400, 260], ['spots', 16, 600, 260]]),
        X([both([360, 0, 320, 200, 230, 400, 290, 450, 370, 400, 420, 240, 450, 420, 500, 450])], [500, 120], [['flower', 16, 500, 130]]),
        X([both([360, 0, 250, 330, 500, 330]), ring(350, 400, 62), ring(650, 400, 62)], [500, 180], [['star', 32, 500, 170], ['spots', 8, 350, 400], ['spots', 8, 650, 400]])],
    ],
  },
  rocket: {
    em: '🚀', name: 'Rocket', one: 'rocket', joins: [[340, 660], [340, 660]],
    parts: [['the nose of a rocket', '🔺', 'Draw the top of a rocket!'], ['the cabin. Who is inside?', '🧑‍🚀', 'Now draw the cabin, with windows. Who is inside?'], ['the engine and the fire', '🔥', 'Last one! Draw the engine, and lots of fire!']],
    shapes: [
      [X([both([340, 500, 350, 380, 410, 200, 500, 60])], [500, 420], [['star', 32, 500, 300]]), X([both([340, 500, 340, 330, 390, 210, 500, 170]), [500, 170, 500, 60]], [500, 440], [['nose', 16, 500, 55], ['heart', 32, 500, 340]])],
      [X([...two([340, 0, 340, 500]), ring(500, 230, 105)], [400, 440], [...E2(205, 42), ['smile', 16, 500, 275]]), X([...two([340, 0, 290, 130, 290, 370, 340, 500]), ring(500, 140, 75), ring(500, 360, 75)], [350, 250], [['eye', 32, 500, 140], ['teeth', 32, 500, 360]])],
      [X([both([340, 0, 340, 260, 500, 260]), ...two([340, 90, 190, 330, 340, 250]), both([370, 270, 390, 450, 440, 350, 500, 480])], [500, 130], [['star', 32, 500, 130]]), X([both([340, 0, 270, 250, 500, 250]), ...two([340, 260, 320, 420, 390, 460, 440, 340, 440, 260])], [500, 130], [['spots', 32, 500, 130]])],
    ],
  },
  house: {
    em: '🏠', name: 'House', one: 'house', joins: [[220, 780], [220, 780]],
    parts: [['a roof', '🔺', 'Draw the roof of a house! What is on top?'], ['the upstairs', '🪟', 'Now draw the upstairs, with windows. Who is looking out?'], ['the front door', '🚪', 'Last one! Draw the front door, and what is in the garden.']],
    shapes: [
      [X([both([220, 500, 220, 440, 130, 440, 500, 90]), [690, 250, 690, 110, 770, 110, 770, 330]], [500, 350], [['heart', 32, 500, 320]]), X([both([220, 500, 220, 180, 300, 180, 300, 260, 400, 260, 400, 180, 500, 180]), [500, 180, 500, 40, 620, 80, 500, 120]], [500, 400], [['eye', 32, 500, 350]])],
      [X([...two([220, 0, 220, 500]), box(290, 130, 150, 200), box(560, 130, 150, 200)], [500, 430], [['eye', 32, 365, 230], ['moustache', 32, 635, 230]]), X([...two([220, 0, 220, 500]), ring(500, 200, 115), [280, 400, 720, 400]], [300, 100], [...E2(175, 45), ['smile', 16, 500, 250]])],
      [X([both([220, 0, 220, 460, 500, 460]), [420, 460, 420, 190, 580, 190, 580, 460], box(270, 130, 100, 110), box(630, 130, 100, 110)], [500, 90], [['nose', 8, 550, 330], ['flower', 32, 130, 420], ['flower', 32, 870, 420]]), X([both([220, 0, 220, 460, 500, 460]), [410, 460, 410, 280, ...arc(500, 280, 90, 110, 180, 360, 12), 590, 460]], [300, 100], [['star', 32, 500, 330], ['flower', 32, 140, 420], ['heart', 32, 860, 420]])],
    ],
  },
  ice: {
    em: '🍦', name: 'Giant ice cream', one: 'ice cream', joins: [[300, 700], [300, 700]],
    parts: [['the very top, with toppings', '🍒', 'Draw the top of a giant ice cream! What goes on it?'], ['the middle scoops', '🍨', 'Now draw the middle scoops. Which flavours?'], ['the cone', '🧇', 'Last one! Draw what it all sits in.']],
    shapes: [
      [X([both([300, 500, 250, 390, 300, 230, 500, 130])], [500, 400], [['nose', 32, 500, 100], ['spots', 32, 500, 290]]), X([both([300, 500, 260, 410, 350, 330, 320, 260, 430, 200, 430, 120, 500, 50])], [500, 400], [['star', 32, 500, 330], ['heart', 16, 420, 430]])],
      [X([...two([300, 0, 210, 130, 220, 360, 300, 500])], [500, 250], [...E2(200), ['smile', 32, 500, 320]]), X([...two([300, 0, 220, 110, 300, 250, 210, 380, 300, 500]), [300, 250, 420, 290, 580, 220, 700, 250]], [500, 120], [['spots', 32, 500, 120], ['bow', 32, 500, 390]])],
      [X([both([300, 0, 500, 480]), ...two([360, 145, 560, 0]), ...two([430, 310, 690, 20])], [500, 60], []), X([both([300, 0, 340, 430, 500, 430]), [320, 180, 680, 180]], [500, 300], [['heart', 32, 500, 300], ['smile', 32, 500, 110]])],
    ],
  },
  robot: {
    em: '🤖', name: 'Robot', one: 'robot', joins: [[420, 580], [330, 670]],
    parts: [['a robot’s head', '📺', 'Draw a robot’s head! What does it see with?'], ['a robot’s body, with arms', '🦾', 'Now draw the robot’s body, with buttons and arms. What can it do?'], ['how the robot moves', '🛞', 'Last one! How does the robot move? Legs, wheels, or a spring?']],
    shapes: [
      [X([both([420, 500, 420, 420, 280, 420, 280, 120, 500, 120]), ...two([380, 120, 340, 30])], [500, 390], [...E2(230, 95), ['teeth', 32, 500, 340], ['nose', 8, 340, 28], ['nose', 8, 660, 28]]), X([[420, 500, ...arc(500, 260, 220, 190, 111, 429), 580, 500], [500, 70, 500, 20]], [500, 420], [['eye', 32, 500, 210], ['smile', 32, 500, 320]])],
      [X([both([330, 500, 250, 500, 250, 60, 420, 60, 420, 0]), ...two([250, 150, 130, 150, 130, 300, 80, 360]), box(360, 130, 280, 130)], [500, 400], [['spots', 32, 500, 195], ['heart', 32, 500, 370]]), X([both([330, 500, 300, 280, 330, 60, 420, 60, 420, 0]), ...two([310, 180, 190, 120, 130, 30]), ring(500, 260, 90)], [500, 440], [['star', 32, 500, 260]])],
      [X([both([330, 0, 330, 120, 200, 160, 200, 400, 280, 450, 500, 450]), ring(320, 320, 65), ring(500, 320, 65), ring(680, 320, 65)], [500, 80], [['star', 16, 500, 80]]), X([both([330, 0, 330, 330, 230, 360, 230, 460, 450, 460, 450, 130, 500, 130])], [500, 70], [['spots', 16, 390, 230], ['spots', 16, 610, 230]])],
    ],
  },
};
const NAMES = { rocket: [' Zoomer', ' Star Jumper', ' Comet', ' Moon Mobile', ' Whizzer', ' Blaster'], house: [' House', ' Palace', ' Cottage', ' Castle', ' Hotel', ' Tower'], ice: [' Sundae', ' Supreme', ' Cone', ' Surprise', ' Mountain', ' Delight'], robot: ['bot', 'tron', ' 3000', 'matic', ' Helper', '-o-Bot'] };
/** "The Bumblesnout", "The Pickle Palace" */
export const nameOf = (kind, seed) => (kind === 'creature' || !NAMES[kind] ? creatureName(seed) : creatureName(seed).replace(/^(The [A-Z][a-z]*?)(saurus|pus|doodle|foot|bug|snout|wiggle|pants|whiskers|bottom|beast|tron|fish|toes|puff|bird)$/, '$1') + NAMES[kind][Math.floor(dice(`${seed}/n`)() * NAMES[kind].length)]);
export const surprise = (seed) => mix(Object.keys(KINDS), dice(`${seed}/kind`))[0];
export const sayPart = (kind, part) => `${KINDS[kind].parts[part][2]} ${part ? 'Join up the purple marks.' : 'Start at the purple marks. Shh, don’t show anyone!'}`;

const shapeOf = (kind, part, seed) => { const l = KINDS[kind].shapes[part]; return l[Math.floor(dice(`${seed}/shape${part}`)() * l.length)]; };
/** The edges (y) of this part's paper where another part goes on. */
export const edgesOf = (part) => [[PART_H], [0, PART_H], [0]][part];
/** Where this part has to join on (for everyone), and with `whole` a shape to trace. dotted(g, points) comes from the board. */
export function partDots(canvas, kind, part, seed, whole, dotted) {
  Object.assign(canvas, { width: 1000, height: PART_H });
  const g = canvas.getContext('2d'), J = KINDS[kind].joins;
  Object.assign(g, { strokeStyle: '#7c3aed', lineWidth: 12, lineCap: 'round', globalAlpha: 0.75 });
  for (const [ends, y] of [[J[part], PART_H], [J[part - 1], 0]]) ends?.forEach((x) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y ? y - 34 : 34); g.stroke(); });
  if (whole) for (const l of shapeOf(kind, part, seed).line) dotted(g, l);
}
/** A part drawn by the iPad, for somebody who had to go or whose paper stayed empty. */
export function robotPart(kind, part, seed) {
  const sh = shapeOf(kind, part, seed), c = mix(['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'], dice(`${seed}/c${part}`))[0];
  return [...sh.line.map((p) => ({ c: '#1f2937', w: 16, p })), { f: 1, c, p: sh.pour }, ...sh.stamps.map(([s, w, x, y]) => ({ s, w, p: [x, y] }))];
}

/* ---------- one big picture ---------- */
export const SCENES = {
  street: { em: '🏘️', name: 'our street', rider: ['🚌', 0.83], ideas: ['house', 'car', 'tree', 'bike', 'dog', 'bus', 'cat', 'ice cream'] },
  sea: { em: '🌊', name: 'under the sea', rider: ['🐠', 0.45], ideas: ['whale', 'octopus', 'fish', 'turtle', 'crab', 'shark', 'mermaid', 'dolphin'] },
  jungle: { em: '🌴', name: 'the jungle', rider: ['🦜', 0.25], ideas: ['monkey', 'snake', 'tiger', 'elephant', 'palm tree', 'frog', 'giraffe', 'butterfly'] },
  space: { em: '🪐', name: 'space', rider: ['🛸', 0.22], ideas: ['rocket', 'alien', 'planet', 'flying saucer', 'robot', 'star', 'moon', 'Earth'] },
  farm: { em: '🚜', name: 'the farm', rider: ['🚜', 0.8], ideas: ['cow', 'pig', 'sheep', 'horse', 'house', 'rooster', 'duck', 'flower'] },
  dinos: { em: '🦕', name: 'dinosaur land', rider: ['🦋', 0.3], ideas: ['T. rex', 'Brachiosaurus', 'volcano', 'Triceratops', 'palm tree', 'egg', 'Stegosaurus', 'Pteranodon'] },
};
export const sceneFor = (seed, not = []) => { const l = mix(Object.keys(SCENES), dice(`${seed}/scene`)); return l.find((s) => !not.includes(s)) || l[0]; };
/** What the artist of piece i could put in: the number of a word. */
export const ideaFor = (scene, seed, i) => { const l = mix(SCENES[scene].ideas, dice(`${seed}/idea`)); return DG_WORDS.findIndex((w) => w[0] === l[i % l.length]); };
/** The pale world behind piece i. The paper on top of it is see-through. */
export function backdrop(canvas, scene, i) {
  Object.assign(canvas, { width: 1000, height: 750 });
  const g = canvas.getContext('2d'), at = (x) => x + i * 1000;
  const sky = (a, b) => { const l = g.createLinearGradient(0, 0, 0, 750); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, 0, 1000, 750); };
  const land = (c, y, h, k, o = 0) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 750); for (let x = 0; x <= 1000; x += 20) g.lineTo(x, y + Math.sin(at(x) / k + o) * h); g.lineTo(1000, 750); g.fill(); };
  const r = dice(`${scene}/${i}`), blobs = (c, n, f) => { g.fillStyle = c; for (let q = 0; q < n; q++) { g.beginPath(); f(80 + r() * 840, r()); g.fill(); } };
  const cloud = (x, t) => { const y = 60 + t * 110; for (const [dx, dy, s] of [[-50, 12, 30], [0, 0, 44], [52, 12, 32]]) g.moveTo(x + dx + s, y + dy), g.arc(x + dx, y + dy, s, 0, 7); };
  if (scene === 'street') { sky('#dbeefe', '#f4fbff'); blobs('#ffffff', 2, cloud); land('#dff3d3', 500, 0, 1); g.fillStyle = '#e3e5ea'; g.fillRect(0, 560, 1000, 150); g.fillStyle = '#ffffff'; for (let x = 20; x < 1000; x += 125) g.fillRect(x, 628, 70, 12); }
  else if (scene === 'sea') { sky('#d4f1fb', '#b9def5'); land('#fbeccb', 640, 16, 210); blobs('#e9fbff', 9, (x, t) => { const y = 120 + t * 430; g.arc(x, y, 8 + t * 14, 0, 7); }); g.fillStyle = '#f3fdff'; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= 1000; x += 10) g.lineTo(x, 34 + Math.sin((at(x) / 1000) * Math.PI * 16) * 10); g.lineTo(1000, 0); g.fill(); }
  else if (scene === 'jungle') { sky('#e6f8dc', '#d6f0c4'); land('#c9eab2', 420, 50, 190); land('#f2e4c6', 620, 14, 230, 1); g.fillStyle = '#bfe3a6'; for (let x = -40; x < 1040; x += 80) { g.beginPath(); g.ellipse(x, 0, 60, 46 + ((at(x) * 7) % 30), 0, 0, 7); g.fill(); } }
  else if (scene === 'space') { sky('#dcd6fb', '#efe3fb'); blobs('#fff8d6', 26, (x, t) => g.arc(x, 30 + t * 480, 3 + t * 5, 0, 7)); land('#e4e1ea', 610, 20, 240); blobs('#d5d1de', 4, (x, t) => g.ellipse(x, 670 + t * 40, 46, 14, 0, 0, 7)); }
  else if (scene === 'farm') { sky('#dbeefe', '#fdf9e6'); blobs('#ffffff', 2, cloud); land('#d7efc2', 430, 46, 260); land('#e6f3bd', 540, 22, 200, 2); g.fillStyle = '#f0dfbe'; g.fillRect(0, 590, 1000, 70); }
  else { sky('#ffe9d6', '#fff8e4'); land('#e8d9ee', 400, 90, 150); land('#d9edbf', 520, 26, 230, 1); g.fillStyle = '#cfeaf5'; g.fillRect(0, 660, 1000, 50); }
}
