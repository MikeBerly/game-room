/*
 * dressup.js — Dress up (Games menu): build a cartoon person by picking face, ears, hair, clothes,
 * accessories and a background. Start from "Me!" (each kid's own saved look) or a new friend;
 * 🎲 makes a surprise look; 📸 saves it to the kid's wardrobe on this iPad.
 * Everything is drawn here (no existing characters).
 */

const SKIN = ['#fde4cf', '#f6cfa8', '#e9b48a', '#c98e62', '#9c6644', '#6b4430'];
const EYE_COLORS = { brown: '#6b3f1d', blue: '#2563eb', green: '#16a34a', hazel: '#a16207', grey: '#64748b' };
const HAIR_COLORS = {
  black: '#1f1b18', 'dark brown': '#3f2414', brown: '#6b3f1d', 'light brown': '#a0672e', blonde: '#f2c94c', golden: '#e0a526', ginger: '#c2410c', red: '#b91c1c',
  silver: '#cbd5e1', white: '#f1f5f9', pink: '#f472b6', purple: '#8b5cf6', lavender: '#c4b5fd', blue: '#3b82f6', teal: '#14b8a6', green: '#22c55e', orange: '#f97316', rainbow: 'url(#rainbow)',
};
const CLOTH = { red: '#ef4444', orange: '#f97316', yellow: '#facc15', green: '#22c55e', blue: '#3b82f6', purple: '#a855f7', pink: '#f472b6', lavender: '#c4b5fd', 'light blue': '#7dd3fc', teal: '#14b8a6', brown: '#92400e', grey: '#9ca3af', white: '#f8fafc', black: '#1f2937', denim: '#4f6d9a' };

// Each option: [id, emoji, spoken name]
const OPTIONS = {
  face: [['round', '🙂', 'Round face'], ['oval', '🥚', 'Oval face'], ['heart', '💗', 'Heart face']],
  eyes: [['round', '👀', 'Round eyes'], ['sparkly', '✨', 'Sparkly eyes'], ['lashes', '🦋', 'Long lashes'], ['happy', '😊', 'Happy eyes'], ['sleepy', '😴', 'Sleepy eyes'], ['wink', '😉', 'Wink']],
  brows: [['normal', '〰️', 'Eyebrows'], ['thick', '➖', 'Thick eyebrows'], ['raised', '🤨', 'Surprised eyebrows'], ['none', '🚫', 'No eyebrows']],
  nose: [['dot', '•', 'Dot nose'], ['button', '🔘', 'Button nose'], ['pointy', '🔺', 'Pointy nose']],
  mouth: [['smile', '🙂', 'Smile'], ['grin', '😁', 'Big grin'], ['laugh', '😆', 'Laughing'], ['tongue', '😛', 'Silly tongue'], ['oh', '😮', 'Oh!'], ['smirk', '😏', 'Smirk']],
  cheeks: [['none', '⚪', 'No blush'], ['blush', '🌸', 'Rosy cheeks'], ['freckles', '🟤', 'Freckles'], ['both', '💕', 'Rosy and freckly']],
  ears: [['regular', '👂', 'Regular ears'], ['cat', '🐱', 'Cat ears'], ['bunny', '🐰', 'Bunny ears'], ['bear', '🐻', 'Bear ears'], ['elf', '🧝', 'Elf ears'], ['fox', '🦊', 'Fox ears']],
  hair: [['short', '💇', 'Short hair'], ['wavy', '🌊', 'Wavy hair'], ['long', '👱', 'Long hair'], ['curly', '🌀', 'Curly hair'], ['ponytail', '🎀', 'Ponytail'], ['pigtails', '👧', 'Pigtails'], ['braids', '🪢', 'Braids'], ['bun', '🍩', 'Bun'], ['bob', '💁', 'Bob'], ['spiky', '⚡', 'Spiky hair'], ['mohawk', '🦔', 'Mohawk'],
    ['spacebuns', '🐭', 'Space buns'], ['highpony', '🦄', 'High ponytail'], ['sidebraid', '🌾', 'Side braid'], ['crownbraid', '👸', 'Crown braid'], ['mermaid', '🧜', 'Mermaid hair'],
    ['bangs', '💇‍♀️', 'Long hair with bangs'], ['halfup', '💝', 'Half up with a bow'], ['afro', '☁️', 'Afro'], ['pixie', '🧚', 'Pixie cut'], ['quiff', '🕺', 'Quiff'], ['buzz', '✂️', 'Buzz cut'],
    ['none', '🥚', 'No hair']],
  top: [
    ['tshirt', '👕', 'T-shirt'], ['stripes', '🦓', 'Striped shirt'], ['tank', '🎽', 'Tank top'], ['crop', '✂️', 'Crop top'], ['polo', '⛳', 'Polo shirt'], ['buttonup', '👔', 'Button-up shirt'],
    ['sweater', '🧶', 'Sweater'], ['cardigan', '🧸', 'Cardigan'], ['hoodie', '🧥', 'Hoodie'], ['jacket', '🧥', 'Jacket'], ['jersey', '⚽', 'Sports jersey'], ['overalls', '👩‍🌾', 'Overalls'],
    ['dress', '👗', 'Dress'], ['sundress', '🌻', 'Sundress'], ['princess', '👸', 'Princess gown'], ['superhero', '🦸', 'Superhero suit'], ['astronaut', '🧑‍🚀', 'Astronaut suit'],
  ],
  bottom: [
    ['pants', '👖', 'Pants'], ['jeans', '👖', 'Jeans'], ['sweatpants', '🏃', 'Sweatpants'], ['pajamas', '🌙', 'Pyjama pants'], ['flares', '🔔', 'Flared pants'], ['leggings', '🦵', 'Leggings'],
    ['shorts', '🩳', 'Shorts'], ['cargo', '🎒', 'Cargo shorts'], ['skirt', '💃', 'Skirt'], ['longskirt', '🌷', 'Long skirt'], ['tutu', '🩰', 'Tutu'],
  ],
  shoes: [['sneakers', '👟', 'Sneakers'], ['boots', '🥾', 'Boots'], ['sandals', '🩴', 'Sandals'], ['rainboots', '🌧️', 'Rain boots']],
  acc: [
    ['bracelet', '📿', 'Bead bracelet'], ['goldbracelet', '🟡', 'Gold bracelet'], ['necklace', '📿', 'Pearl necklace'], ['heartnecklace', '💖', 'Heart necklace'],
    ['earrings', '💎', 'Earrings'], ['hoops', '⭕', 'Hoop earrings'], ['pearls', '🤍', 'Pearl earrings'], ['heartearrings', '💗', 'Heart earrings'], ['starearrings', '🌟', 'Star earrings'], ['dangles', '💧', 'Dangly earrings'],
    ['ring', '💍', 'Ring'], ['watch', '⌚', 'Watch'], ['bow', '🎀', 'Bow'], ['clips', '✨', 'Hair clips'], ['headband', '🌈', 'Headband'],
    ['crown', '👑', 'Crown'], ['tiara', '💠', 'Tiara'], ['flowers', '🌼', 'Flower crown'], ['cap', '🧢', 'Cap'], ['sunhat', '👒', 'Sun hat'], ['wizard', '🧙', 'Wizard hat'],
    ['glasses', '👓', 'Glasses'], ['sunglasses', '🕶️', 'Sunglasses'], ['heartshades', '😍', 'Heart sunglasses'], ['starshades', '🤩', 'Star sunglasses'], ['catshades', '😼', 'Cat-eye sunglasses'], ['pinkshades', '🩷', 'Pink sunglasses'],
    ['scarf', '🧣', 'Scarf'], ['wand', '🪄', 'Magic wand'], ['bag', '👜', 'Bag'], ['cape', '🦸', 'Cape'],
  ],
  bg: [['bedroom', '🛏️', 'Bedroom'], ['beach', '🏖️', 'Beach'], ['castle', '🏰', 'Castle'], ['space', '🚀', 'Space'], ['park', '🌳', 'Park']],
};
const TABS = [
  ['😀', 'Face', [['skin', 'Skin'], ['face', 'Face'], ['eyes', 'Eyes'], ['eyeColor', 'Eye colour'], ['brows', 'Eyebrows'], ['nose', 'Nose'], ['mouth', 'Mouth'], ['cheeks', 'Cheeks']]],
  ['👂', 'Ears', [['ears', 'Ears']]],
  ['💇', 'Hair', [['hairColor', 'Hair colour'], ['hair', 'Style']]],
  ['👕', 'Clothes', [['top', 'Top'], ['topColor', 'Colour'], ['bottom', 'Bottom'], ['bottomColor', 'Colour'], ['shoes', 'Shoes'], ['shoeColor', 'Colour']]],
  ['💍', 'Extras', [['acc', 'Pick as many as you like']]],
  ['🏞️', 'Place', [['bg', 'Background']]],
];
const DEFAULT = { skin: 1, face: 'round', eyes: 'round', eyeColor: 'brown', brows: 'normal', nose: 'button', mouth: 'smile', cheeks: 'blush', ears: 'regular', hair: 'short', hairColor: 'brown', top: 'tshirt', topColor: 'blue', bottom: 'pants', bottomColor: 'denim', shoes: 'sneakers', shoeColor: 'white', acc: [], bg: 'park' };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const keys = (o) => Object.keys(o);
function surprise() {
  const o = {};
  for (const [k, list] of Object.entries(OPTIONS)) if (k !== 'acc') o[k] = pick(list)[0];
  Object.assign(o, { skin: Math.floor(Math.random() * SKIN.length), eyeColor: pick(keys(EYE_COLORS)), hairColor: pick(keys(HAIR_COLORS)), topColor: pick(keys(CLOTH)), bottomColor: pick(keys(CLOTH)), shoeColor: pick(keys(CLOTH)) });
  o.acc = OPTIONS.acc.filter(() => Math.random() < 0.18).map(([id]) => id).slice(0, 4);
  return o;
}

/* ---------- drawing (viewBox 0 0 300 400) ---------- */
function background(bg) {
  if (bg === 'none') return ''; // just the person (Wobble Bridge puts them in its own scene)
  const ground = (c) => `<rect y="300" width="300" height="100" fill="${c}"/>`;
  if (bg === 'beach') return `<rect width="300" height="400" fill="#bae6fd"/><circle cx="250" cy="60" r="28" fill="#fde047"/><rect y="250" width="300" height="60" fill="#38bdf8"/>${ground('#fde68a')}`;
  if (bg === 'castle') return `<rect width="300" height="400" fill="#e9d5ff"/><g fill="#c4b5fd"><rect x="20" y="120" width="70" height="190"/><rect x="210" y="120" width="70" height="190"/><path d="M20,120 l35,-50 l35,50 Z M210,120 l35,-50 l35,50 Z" fill="#a78bfa"/></g>${ground('#86efac')}`;
  if (bg === 'space') return `<rect width="300" height="400" fill="#1e1b4b"/>${Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 73) % 300}" cy="${(i * 47) % 380}" r="${1 + (i % 3) * 0.6}" fill="#fff" opacity=".8"/>`).join('')}<circle cx="250" cy="70" r="26" fill="#f59e0b"/><ellipse cx="250" cy="70" rx="40" ry="8" fill="none" stroke="#fde68a" stroke-width="3"/>${ground('#4c1d95')}`;
  if (bg === 'bedroom') return `<rect width="300" height="400" fill="#fde2e4"/><rect x="200" y="60" width="70" height="60" rx="6" fill="#bae6fd" stroke="#fff" stroke-width="6"/><rect x="10" y="250" width="70" height="60" rx="8" fill="#f9a8d4"/>${ground('#d6a36a')}`;
  return `<rect width="300" height="400" fill="#dbeafe"/><circle cx="50" cy="60" r="24" fill="#fde047"/><circle cx="250" cy="250" r="40" fill="#22c55e"/><rect x="244" y="280" width="12" height="30" fill="#92400e"/>${ground('#86efac')}`;
}
function hairShapes(style, c) {
  // [behind the head, in front of the head]. Most styles share a full cap over the top and sides of the head.
  const cap = (hairline = 90) =>
    `<path d="M82,136 C70,26 230,26 218,136 C214,116 206,104 196,98 Q150,${hairline - 8} 104,98 C94,104 86,116 82,136 Z" fill="${c}"/>`;
  const fringe = `<path d="M100,100 Q112,74 132,96 Q144,72 162,94 Q178,72 200,100 Q190,80 150,78 Q110,80 100,100 Z" fill="${c}"/>`;
  const sideLocks = (to) => `<path d="M82,110 C78,${to - 30} 84,${to} 96,${to} C94,${to - 40} 96,140 100,112 Z M218,110 C222,${to - 30} 216,${to} 204,${to} C206,${to - 40} 204,140 200,112 Z" fill="${c}"/>`;
  const wave = (x, dir, n = 4) => `M${x},100` + Array.from({ length: n }, (_, i) => ` q${(i % 2 ? -12 : 12) * dir},20 0,40`).join('');
  const longBack = (to = 266) => `<path d="M84,108 C76,${to - 66} 90,${to - 10} 110,${to} L190,${to} C210,${to - 10} 224,${to - 66} 216,108 Z" fill="${c}"/>`;
  const texture = (d) => `<path d="${d}" stroke="#00000022" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  const bow = (x, y, col = '#f472b6') =>
    `<path d="M${x},${y} L${x - 18},${y - 11} L${x - 18},${y + 11} Z M${x},${y} L${x + 18},${y - 11} L${x + 18},${y + 11} Z" fill="${col}"/><circle cx="${x}" cy="${y}" r="5" fill="${col}" stroke="#00000022" stroke-width="2"/>`;
  // A plait: overlapping beads along a list of points
  const plait = (pts, r = 11) => `<g fill="${c}" stroke="#00000022" stroke-width="2">${pts.map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r + 2}"/>`).join('')}</g>`;
  const back = {
    long: `<path d="M84,108 C76,200 90,256 110,266 L190,266 C210,256 224,200 216,108 Z" fill="${c}"/>`,
    wavy: `<path d="M86,104 q-16,24 0,48 q-16,24 0,48 q-14,24 4,52 L196,252 q18,-28 4,-52 q16,-24 0,-48 q16,-24 0,-48 Z" fill="${c}"/>`,
    ponytail: `<path d="M206,90 C246,110 246,200 222,226 C232,180 222,130 200,112 Z" fill="${c}"/>`,
    pigtails: `<path d="M86,110 C52,130 56,200 74,212 C80,170 84,140 96,126 Z" fill="${c}"/><path d="M214,110 C248,130 244,200 226,212 C220,170 216,140 204,126 Z" fill="${c}"/>`,
    braids: `<g fill="${c}">${[0, 1, 2, 3, 4].map((i) => `<ellipse cx="90" cy="${152 + i * 22}" rx="12" ry="13"/><ellipse cx="210" cy="${152 + i * 22}" rx="12" ry="13"/>`).join('')}</g>`,
    bob: `<path d="M80,124 C76,172 90,200 112,200 L188,200 C210,200 224,172 220,124 Z" fill="${c}"/>`,
    curly: `<g fill="${c}">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<circle cx="${84 + (i % 2) * 6}" cy="${96 + i * 15}" r="17"/><circle cx="${216 - (i % 2) * 6}" cy="${96 + i * 15}" r="17"/>`).join('')}</g>`,
    bun: '',
    mermaid: `<path d="M86,104 q-18,26 0,52 q-18,26 0,52 q-18,26 0,52 q-14,26 6,50 L194,310 q20,-24 6,-50 q18,-26 0,-52 q18,-26 0,-52 q18,-26 0,-52 Z" fill="${c}"/>`,
    bangs: longBack(270),
    halfup: longBack(262),
    sidebraid: `<path d="M84,110 C82,150 90,160 98,160 L202,160 C210,160 218,150 216,110 Z" fill="${c}"/>`,
    highpony: `<path d="M138,40 C130,4 206,6 214,62 C232,112 228,170 212,198 C212,142 200,96 162,56 Z" fill="${c}"/>` + texture('M176,40 C204,60 214,110 212,160'),
    afro: `<circle cx="150" cy="98" r="90" fill="${c}"/>` + `<g fill="#00000014">${[[90, 50], [200, 46], [72, 110], [228, 112], [112, 24], [180, 18], [86, 150], [214, 150]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join('')}</g>`,
    short: `<path d="M84,110 C82,150 90,160 98,160 L202,160 C210,160 218,150 216,110 Z" fill="${c}"/>`,
  }[style] || '';
  const front = {
    short: cap(92) + fringe,
    curly: cap(88) + `<g fill="${c}">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<circle cx="${92 + i * 16.5}" cy="${74 + Math.abs(i - 3.5) * 5}" r="18"/>`).join('')}${[0, 1, 2].map((i) => `<circle cx="84" cy="${112 + i * 16}" r="13"/><circle cx="216" cy="${112 + i * 16}" r="13"/>`).join('')}</g>`,
    ponytail: cap(90) + `<path d="M104,98 Q150,74 200,98 Q170,84 150,86 Q120,86 104,98 Z" fill="${c}"/>`,
    pigtails: cap(90) + fringe + `<circle cx="74" cy="106" r="9" fill="#f472b6"/><circle cx="226" cy="106" r="9" fill="#f472b6"/>`,
    braids: cap(90) + `<path d="M150,62 V96" stroke="#00000022" stroke-width="3"/>`,
    bun: `<circle cx="150" cy="44" r="25" fill="${c}"/>` + cap(92),
    long: cap(90) + sideLocks(190) + `<path d="M104,98 Q128,80 150,94 Q172,80 196,98 Q150,84 104,98 Z" fill="${c}"/>`,
    wavy: cap(90) + `<path d="${wave(88, -1)}" stroke="${c}" stroke-width="16" fill="none" stroke-linecap="round"/><path d="${wave(212, 1)}" stroke="${c}" stroke-width="16" fill="none" stroke-linecap="round"/>` + fringe,
    bob: cap(88) + sideLocks(176) + fringe,
    spiky: cap(96) + `<path d="M86,104 L82,66 L104,80 L108,44 L130,72 L150,36 L170,72 L192,44 L196,80 L218,66 L214,104 C196,88 104,88 86,104 Z" fill="${c}"/>`,
    mohawk: `<path d="M136,98 L132,32 L150,48 L156,22 L168,50 L172,98 Z" fill="${c}"/>`,
    spacebuns:
      `<circle cx="96" cy="50" r="24" fill="${c}"/><circle cx="204" cy="50" r="24" fill="${c}"/>` +
      texture('M84,46 q12,-14 24,0 q-8,12 -16,4 M192,46 q12,-14 24,0 q-8,12 -16,4') +
      cap(90) + fringe,
    highpony: cap(92) + texture('M112,70 Q150,52 188,70 M120,84 Q150,68 180,84') + `<ellipse cx="148" cy="38" rx="15" ry="9" fill="#f472b6" stroke="#00000022" stroke-width="2"/>`,
    sidebraid:
      cap(90) +
      `<path d="M100,104 Q120,70 200,98 Q176,78 146,80 Q114,84 100,104 Z" fill="${c}"/>` +
      plait([[90, 126], [92, 148], [96, 170], [100, 192], [104, 214], [108, 236]]) +
      `<path d="M108,248 l-8,18 h16 Z" fill="${c}"/>` + bow(108, 250, '#a855f7'),
    crownbraid: cap(94) + plait(Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (1.08 + i * 0.084); return [150 + 70 * Math.cos(a), 108 + 62 * Math.sin(a)]; }), 10),
    mermaid:
      cap(90) +
      `<path d="${wave(88, -1, 6)}" stroke="${c}" stroke-width="20" fill="none" stroke-linecap="round"/><path d="${wave(212, 1, 6)}" stroke="${c}" stroke-width="20" fill="none" stroke-linecap="round"/>` +
      fringe + `<text x="186" y="96" font-size="20">🐚</text>`,
    bangs: cap(90) + sideLocks(214) + `<path d="M96,100 C94,52 206,52 204,100 Z" fill="${c}"/>` + texture('M122,74 V98 M150,68 V98 M178,74 V98'),
    halfup: cap(90) + sideLocks(204) + `<path d="M104,98 Q128,80 150,94 Q172,80 196,98 Q150,84 104,98 Z" fill="${c}"/>` + bow(150, 44),
    afro: `<path d="M82,136 C70,26 230,26 218,136 C214,112 206,96 192,88 Q150,70 108,88 C94,96 86,112 82,136 Z" fill="${c}"/>`,
    pixie:
      cap(96) +
      `<path d="M98,108 Q112,66 204,96 Q190,72 150,72 Q108,76 98,108 Z" fill="${c}"/>` +
      `<path d="M84,112 l-6,22 l14,-10 Z M216,112 l6,22 l-14,-10 Z" fill="${c}"/>`,
    quiff: cap(96) + `<path d="M104,98 C96,50 146,18 198,44 C214,54 206,78 198,96 C182,66 130,70 104,98 Z" fill="${c}"/>` + texture('M130,64 C150,44 176,40 196,50'),
    buzz: `<path d="M86,128 C76,36 224,36 214,128 C210,112 204,104 196,100 Q150,88 104,100 C96,104 90,112 86,128 Z" fill="${c}"/>` + `<g fill="#ffffff22">${[[112, 70], [132, 60], [150, 56], [168, 60], [188, 70], [122, 82], [178, 82]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2"/>`).join('')}</g>`,
  }[style] || '';
  return [back, front];
}
function ears(kind, skin, hair) {
  const reg = `<ellipse cx="86" cy="128" rx="12" ry="16" fill="${skin}"/><ellipse cx="214" cy="128" rx="12" ry="16" fill="${skin}"/>`;
  const top = {
    cat: `<path d="M96,80 L104,34 L132,66 Z M204,80 L196,34 L168,66 Z" fill="${hair}"/><path d="M104,70 L107,46 L122,64 Z M196,70 L193,46 L178,64 Z" fill="#f9a8d4"/>`,
    bunny: `<ellipse cx="122" cy="34" rx="13" ry="40" fill="#fff" stroke="#e5e7eb" stroke-width="2"/><ellipse cx="178" cy="34" rx="13" ry="40" fill="#fff" stroke="#e5e7eb" stroke-width="2"/><ellipse cx="122" cy="36" rx="6" ry="28" fill="#f9a8d4"/><ellipse cx="178" cy="36" rx="6" ry="28" fill="#f9a8d4"/>`,
    bear: `<circle cx="100" cy="68" r="20" fill="#92400e"/><circle cx="200" cy="68" r="20" fill="#92400e"/><circle cx="100" cy="68" r="10" fill="#d6a36a"/><circle cx="200" cy="68" r="10" fill="#d6a36a"/>`,
    fox: `<path d="M94,84 L98,30 L134,64 Z M206,84 L202,30 L166,64 Z" fill="#f97316"/><path d="M100,72 L102,44 L120,62 Z M200,72 L198,44 L180,62 Z" fill="#fff"/>`,
  }[kind];
  if (kind === 'elf') return { side: `<path d="M90,120 L58,104 L88,140 Z M210,120 L242,104 L212,140 Z" fill="${skin}"/>`, top: '' };
  return { side: top ? '' : reg, top: top || '' }; // animal ears replace the side ears
}
function eyesSVG(kind, color) {
  const pair = (fn) => fn(125) + fn(175);
  const c = EYE_COLORS[color] || EYE_COLORS.brown;
  if (kind === 'happy') return pair((x) => `<path d="M${x - 10},122 q10,-12 20,0" stroke="#1f2937" stroke-width="4" fill="none" stroke-linecap="round"/>`);
  if (kind === 'sleepy') return pair((x) => `<path d="M${x - 10},120 q10,8 20,0" stroke="#1f2937" stroke-width="4" fill="none" stroke-linecap="round"/>`);
  if (kind === 'wink') return `<circle cx="125" cy="118" r="9" fill="${c}"/><circle cx="127" cy="115" r="3" fill="#fff"/><path d="M165,120 q10,-10 20,0" stroke="#1f2937" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  const base = (x) => `<ellipse cx="${x}" cy="118" rx="11" ry="12" fill="#fff"/><circle cx="${x}" cy="119" r="7.5" fill="${c}"/><circle cx="${x}" cy="119" r="3.5" fill="#111827"/><circle cx="${x + 2.5}" cy="116" r="2.2" fill="#fff"/>`;
  if (kind === 'sparkly') return pair((x) => base(x) + `<path d="M${x - 4},${122} l2,-3 l2,3 l-2,3 Z" fill="#fff"/>`);
  if (kind === 'lashes') return pair((x) => base(x) + `<path d="M${x - 12},108 l-5,-5 M${x - 5},105 l-2,-6 M${x + 4},105 l2,-6 M${x + 12},108 l5,-5" stroke="#1f2937" stroke-width="2.5" stroke-linecap="round"/>`);
  return pair(base);
}
function mouthSVG(kind) {
  return {
    smile: `<path d="M134,160 q16,16 32,0" stroke="#9f1239" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    grin: `<path d="M128,156 q22,28 44,0 Z" fill="#9f1239"/><path d="M132,158 q18,8 36,0 l0,4 q-18,6 -36,0 Z" fill="#fff"/>`,
    laugh: `<path d="M128,154 q22,34 44,0 Z" fill="#9f1239"/><ellipse cx="150" cy="168" rx="10" ry="5" fill="#fb7185"/>`,
    tongue: `<path d="M132,158 q18,12 36,0" stroke="#9f1239" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M144,163 q6,14 12,0 Z" fill="#fb7185"/>`,
    oh: `<ellipse cx="150" cy="162" rx="8" ry="10" fill="#9f1239"/>`,
    smirk: `<path d="M136,162 q14,6 28,-6" stroke="#9f1239" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  }[kind] || '';
}
function faceShape(kind, skin) {
  if (kind === 'oval') return `<ellipse cx="150" cy="124" rx="58" ry="70" fill="${skin}"/>`;
  if (kind === 'heart') return `<path d="M92,108 C92,62 208,62 208,108 C208,150 180,184 150,196 C120,184 92,150 92,108 Z" fill="${skin}"/>`;
  return `<circle cx="150" cy="124" r="64" fill="${skin}"/>`;
}
function topSVG(kind, c, skin) {
  const sleeves = (len) => `<path d="M96,206 L66,${226 + len} L84,${236 + len} L104,226 Z M204,206 L234,${226 + len} L216,${236 + len} L196,226 Z" fill="${c}"/>`;
  const arms = `<path d="M70,226 L60,300 L76,302 L88,236 Z M230,226 L240,300 L224,302 L212,236 Z" fill="${skin}"/><circle cx="68" cy="304" r="10" fill="${skin}"/><circle cx="232" cy="304" r="10" fill="${skin}"/>`;
  const torso = (h = 300) => `<path d="M100,200 Q150,190 200,200 L206,${h} L94,${h} Z" fill="${c}"/>`;
  if (kind === 'dress') return arms + `<path d="M100,200 Q150,190 200,200 L230,310 L70,310 Z" fill="${c}"/>` + sleeves(-6);
  if (kind === 'princess') return arms + `<path d="M104,200 Q150,192 196,200 L250,330 Q150,350 50,330 Z" fill="${c}"/><path d="M60,320 Q150,340 240,320" stroke="#fff" stroke-width="4" fill="none" opacity=".7"/><circle cx="150" cy="222" r="6" fill="#fde047"/>` + sleeves(-10);
  if (kind === 'superhero') return arms + torso() + sleeves(20) + `<path d="M150,222 l12,10 l-5,14 h-14 l-5,-14 Z" fill="#fde047"/>`;
  if (kind === 'astronaut') return `<path d="M64,224 L54,302 L82,304 L92,236 Z M236,224 L246,302 L218,304 L208,236 Z" fill="#e5e7eb"/><circle cx="68" cy="306" r="12" fill="#cbd5e1"/><circle cx="232" cy="306" r="12" fill="#cbd5e1"/>` + `<path d="M96,198 Q150,186 204,198 L210,302 L90,302 Z" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="3"/><rect x="128" y="226" width="44" height="30" rx="6" fill="${c}"/>` + sleeves(24).replace(new RegExp(c, 'g'), '#e5e7eb');
  const shoulders = `<path d="M100,202 L70,226 L88,236 L106,216 Z M200,202 L230,226 L212,236 L194,216 Z" fill="${skin}"/>`;
  const shade = (o) => `fill="#000" opacity="${o}"`;
  if (kind === 'tank') return arms + shoulders + `<path d="M112,200 Q150,226 188,200 L200,206 L206,300 L94,300 L100,206 Z" fill="${c}"/>`;
  if (kind === 'crop') return arms + `<path d="M100,200 Q150,190 200,200 L204,262 L96,262 Z" fill="${c}"/>` + sleeves(4) + `<path d="M96,262 L204,262 L206,300 L94,300 Z" fill="${skin}"/><ellipse cx="150" cy="282" rx="3" ry="4" fill="#00000030"/>`;
  if (kind === 'stripes') return arms + torso() + sleeves(4) + [0, 1, 2, 3, 4].map((i) => `<path d="M98,${216 + i * 18} h104" stroke="#fff" stroke-width="7" opacity=".85"/>`).join('');
  if (kind === 'polo') return arms + torso() + sleeves(4) + `<path d="M126,198 L150,214 L174,198 L168,212 L150,222 L132,212 Z" fill="#fff" opacity=".9"/><path d="M150,214 v30" stroke="#00000030" stroke-width="3"/><circle cx="150" cy="228" r="2.5" fill="#fff"/><circle cx="150" cy="240" r="2.5" fill="#fff"/>`;
  if (kind === 'buttonup') return arms + torso() + sleeves(40) + `<path d="M128,198 L150,216 L172,198" fill="none" stroke="#fff" stroke-width="5"/><path d="M150,216 V300" stroke="#00000030" stroke-width="3"/>` + [0, 1, 2, 3].map((i) => `<circle cx="156" cy="${230 + i * 18}" r="3" fill="#fff"/>`).join('') + `<rect x="170" y="226" width="18" height="14" rx="2" ${shade('.12')}/>`;
  if (kind === 'cardigan') return arms + `<path d="M100,200 Q150,190 200,200 L206,300 L94,300 Z" fill="#fff"/><path d="M100,200 L136,198 L144,300 L94,300 Z M200,200 L164,198 L156,300 L206,300 Z" fill="${c}"/>` + sleeves(40) + [0, 1, 2, 3].map((i) => `<circle cx="140" cy="${226 + i * 20}" r="3.5" fill="#fde68a"/>`).join('');
  if (kind === 'jacket') return arms + torso() + sleeves(40) + `<path d="M150,200 V300" stroke="#00000040" stroke-width="4"/><path d="M118,198 L136,226 L150,206 L164,226 L182,198" fill="none" stroke="#00000035" stroke-width="5"/><rect x="108" y="262" width="26" height="6" rx="3" ${shade('.25')}/><rect x="166" y="262" width="26" height="6" rx="3" ${shade('.25')}/><rect x="146" y="200" width="8" height="10" fill="#d1d5db"/>`;
  if (kind === 'jersey') return arms + torso() + sleeves(4) + `<path d="M66,${226 + 4} L84,${236 + 4} M234,230 L216,240" stroke="#fff" stroke-width="5"/><text x="150" y="268" font-size="40" font-weight="900" text-anchor="middle" fill="#fff" font-family="Arial, sans-serif">8</text><path d="M128,198 Q150,214 172,198" fill="none" stroke="#fff" stroke-width="5"/>`;
  if (kind === 'overalls') return arms + `<path d="M100,200 Q150,190 200,200 L206,300 L94,300 Z" fill="#fff"/>` + sleeves(4).replace(new RegExp(c, 'g'), '#fff') + `<path d="M118,236 L182,236 L186,300 L114,300 Z" fill="${c}"/><path d="M112,200 L120,238 M188,200 L180,238" stroke="${c}" stroke-width="9"/><circle cx="122" cy="242" r="4" fill="#fde047"/><circle cx="178" cy="242" r="4" fill="#fde047"/><rect x="138" y="252" width="24" height="18" rx="3" ${shade('.15')}/>`;
  if (kind === 'sundress') return arms + shoulders + `<path d="M114,200 Q150,222 186,200 L198,212 L232,310 L68,310 L102,212 Z" fill="${c}"/>` + [0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${92 + i * 23}" cy="${292 - (i % 2) * 30}" r="5" fill="#fff" opacity=".8"/>`).join('');
  if (kind === 'hoodie') return arms + torso() + sleeves(40) + `<path d="M112,200 q38,26 76,0" stroke="#00000030" stroke-width="6" fill="none"/><rect x="126" y="256" width="48" height="22" rx="6" fill="#00000018"/>`;
  if (kind === 'sweater') return arms + torso() + sleeves(40) + [0, 1, 2].map((i) => `<path d="M100,${230 + i * 24} h100" stroke="#ffffff55" stroke-width="5"/>`).join('');
  return arms + torso() + sleeves(4);
}
function bottomSVG(kind, c, top, skin) {
  if (top === 'dress' || top === 'princess' || top === 'sundress') return `<path d="M128,${top === 'princess' ? 340 : 310} L124,372 L142,372 L144,${top === 'princess' ? 340 : 310} Z M156,${top === 'princess' ? 340 : 310} L158,372 L176,372 L172,${top === 'princess' ? 340 : 310} Z" fill="${skin}"/>`;
  if (kind === 'shorts') return `<path d="M94,296 L206,296 L208,334 L156,334 L150,316 L144,334 L92,334 Z" fill="${c}"/><path d="M110,334 L114,372 L136,372 L140,334 Z M160,334 L164,372 L186,372 L190,334 Z" fill="${skin}"/>`;
  const knees = (y) => `<path d="M114,${y} L116,372 L136,372 L138,${y} Z M162,${y} L164,372 L184,372 L186,${y} Z" fill="${skin}"/>`;
  if (kind === 'cargo') return `<path d="M94,296 L206,296 L210,340 L156,340 L150,318 L144,340 L90,340 Z" fill="${c}"/><rect x="94" y="312" width="18" height="16" rx="2" fill="#000" opacity=".15"/><rect x="188" y="312" width="18" height="16" rx="2" fill="#000" opacity=".15"/>` + knees(340);
  if (kind === 'tutu') return `<g fill="${c}">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<ellipse cx="${84 + i * 22}" cy="320" rx="20" ry="26"/>`).join('')}</g><path d="M94,298 h112" stroke="#fff" stroke-width="5" opacity=".7"/>` + knees(338);
  if (kind === 'longskirt') return `<path d="M96,296 L204,296 L230,372 L70,372 Z" fill="${c}"/><path d="M84,340 Q150,350 216,340" stroke="#fff" stroke-width="4" fill="none" opacity=".6"/>`;
  if (kind === 'flares') return `<path d="M94,296 L206,296 L198,340 L214,374 L160,374 L150,320 L140,374 L86,374 L102,340 Z" fill="${c}"/>`;
  if (kind === 'skirt') return `<path d="M94,296 L206,296 L224,340 L76,340 Z" fill="${c}"/><path d="M114,340 L116,372 L136,372 L138,340 Z M162,340 L164,372 L184,372 L186,340 Z" fill="${skin}"/>`;
  const legs = `<path d="M94,296 L206,296 L200,374 L160,374 L150,320 L140,374 L100,374 Z" fill="${c}"/>`;
  if (kind === 'leggings') return legs + `<path d="M104,330 h30 M166,330 h30" stroke="#ffffff55" stroke-width="4"/>`;
  if (kind === 'jeans') return legs + `<path d="M150,300 V320 M120,300 q8,14 22,12 M180,300 q-8,14 -22,12" stroke="#00000035" stroke-width="2.5" fill="none"/><path d="M100,366 h40 M160,366 h40" stroke="#fde68a" stroke-width="2.5" stroke-dasharray="4 3"/>`;
  if (kind === 'sweatpants') return legs + `<path d="M100,366 h40 M160,366 h40" stroke="#000" stroke-opacity=".2" stroke-width="8"/><path d="M94,302 h112" stroke="#000" stroke-opacity=".15" stroke-width="7"/><path d="M146,302 l-4,14 M154,302 l4,14" stroke="#fff" stroke-width="2.5"/>`;
  if (kind === 'pajamas') return legs + [[110, 314], [128, 334], [112, 356], [170, 314], [188, 334], [172, 356], [190, 300], [104, 300]].map(([x, y], i) => i % 2 ? `<circle cx="${x}" cy="${y}" r="4" fill="#fff" opacity=".85"/>` : `<text x="${x}" y="${y + 5}" font-size="12" text-anchor="middle" fill="#fde047">★</text>`).join('');
  return legs;
}
function shoesSVG(kind, c) {
  if (kind === 'boots' || kind === 'rainboots') return `<path d="M100,352 L138,352 L140,384 L92,384 Q90,374 100,370 Z M162,352 L200,352 L208,370 Q210,384 196,384 L160,384 Z" fill="${kind === 'rainboots' ? c : '#7c4a21'}"/>`;
  if (kind === 'sandals') return `<path d="M96,378 L140,378 L140,386 L94,386 Z M160,378 L204,378 L206,386 L160,386 Z" fill="${c}"/><path d="M110,372 l10,8 l10,-8 M170,372 l10,8 l10,-8" stroke="${c}" stroke-width="3" fill="none"/>`;
  return `<path d="M96,368 L140,368 L142,386 L88,386 Q86,374 96,368 Z M160,368 L204,368 Q214,374 212,386 L158,386 Z" fill="${c}"/><path d="M92,382 h50 M158,382 h54" stroke="#fff" stroke-width="3"/>`;
}
function accessory(id, back) {
  const A = {
    cape: back ? `<path d="M104,198 Q150,190 196,198 L236,352 Q150,370 64,352 Z" fill="#dc2626"/>` : '',
    bracelet: `<g fill="#f472b6"><circle cx="62" cy="292" r="3"/><circle cx="68" cy="294" r="3" fill="#60a5fa"/><circle cx="74" cy="292" r="3" fill="#facc15"/></g>`,
    goldbracelet: `<rect x="222" y="288" width="20" height="5" rx="2.5" fill="#eab308"/>`,
    necklace: `<path d="M120,200 Q150,232 180,200" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="1 7" stroke-linecap="round"/>`,
    heartnecklace: `<path d="M122,200 Q150,226 178,200" fill="none" stroke="#eab308" stroke-width="2"/><path d="M150,226 l-7,-7 a4,4 0 0 1 7,-5 a4,4 0 0 1 7,5 Z" fill="#ef4444"/>`,
    earrings: `<circle cx="86" cy="146" r="4" fill="#60a5fa"/><circle cx="214" cy="146" r="4" fill="#60a5fa"/>`,
    hoops: `<circle cx="86" cy="152" r="8" fill="none" stroke="#eab308" stroke-width="3"/><circle cx="214" cy="152" r="8" fill="none" stroke="#eab308" stroke-width="3"/>`,
    pearls: `<circle cx="86" cy="148" r="5" fill="#fffbeb" stroke="#e5e7eb"/><circle cx="214" cy="148" r="5" fill="#fffbeb" stroke="#e5e7eb"/>`,
    heartearrings: [86, 214].map((x) => `<path d="M${x},${158} l-7,-7 a4,4 0 0 1 7,-5 a4,4 0 0 1 7,5 Z" fill="#ec4899"/>`).join(''),
    starearrings: [86, 214].map((x) => `<text x="${x}" y="160" font-size="16" text-anchor="middle" fill="#facc15">★</text>`).join(''),
    dangles: [86, 214].map((x) => `<path d="M${x},144 v12" stroke="#eab308" stroke-width="2"/><path d="M${x},154 q-6,8 0,14 q6,-6 0,-14 Z" fill="#a855f7"/>`).join(''),
    watch: `<rect x="56" y="284" width="24" height="7" rx="3" fill="#1f2937"/><circle cx="68" cy="287" r="6" fill="#e5e7eb" stroke="#1f2937" stroke-width="2"/>`,
    clips: `<g><rect x="96" y="86" width="22" height="7" rx="3.5" fill="#f472b6" transform="rotate(-30 107 89)"/><rect x="182" y="86" width="22" height="7" rx="3.5" fill="#60a5fa" transform="rotate(30 193 89)"/><text x="116" y="80" font-size="14" fill="#facc15">★</text></g>`,
    sunhat: `<ellipse cx="150" cy="82" rx="96" ry="18" fill="#fde68a"/><path d="M98,82 C98,30 202,30 202,82 Z" fill="#fde68a"/><path d="M100,72 Q150,62 200,72 L200,80 Q150,70 100,80 Z" fill="#f472b6"/>`,
    heartshades: [125, 175].map((x) => `<path d="M${x},134 l-18,-17 a10,10 0 0 1 18,-11 a10,10 0 0 1 18,11 Z" fill="#e11d48"/>`).join('') + `<path d="M140,112 h20" stroke="#e11d48" stroke-width="4"/>`,
    starshades: [125, 175].map((x) => `<path d="M${x},98 l6,13 l14,1 l-11,9 l4,14 l-13,-8 l-13,8 l4,-14 l-11,-9 l14,-1 Z" fill="#facc15" stroke="#ca8a04" stroke-width="2"/>`).join('') + `<path d="M140,116 h20" stroke="#ca8a04" stroke-width="4"/>`,
    catshades: `<g fill="#111827"><path d="M102,104 L146,110 L142,128 Q122,134 108,124 Z"/><path d="M198,104 L154,110 L158,128 Q178,134 192,124 Z"/></g><path d="M144,114 h12" stroke="#111827" stroke-width="4"/>`,
    pinkshades: `<g fill="#f472b6" stroke="#db2777" stroke-width="3"><circle cx="125" cy="118" r="16"/><circle cx="175" cy="118" r="16"/></g><path d="M141,116 h18" stroke="#db2777" stroke-width="4"/><path d="M116,112 l6,-4" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M166,112 l6,-4" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
    scarf: `<path d="M114,194 Q150,214 186,194 L190,208 Q150,230 110,208 Z" fill="#ef4444"/><path d="M170,210 L176,250 L190,248 L184,206 Z" fill="#ef4444"/><path d="M114,200 Q150,220 186,200" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>`,
    ring: `<circle cx="232" cy="306" r="4" fill="none" stroke="#eab308" stroke-width="2.5"/><circle cx="232" cy="302" r="2" fill="#93c5fd"/>`,
    bow: `<path d="M176,64 l-16,-10 v20 Z M176,64 l16,-10 v20 Z" fill="#f472b6"/><circle cx="176" cy="64" r="5" fill="#ec4899"/>`,
    headband: `<path d="M88,96 Q150,50 212,96" fill="none" stroke="#a855f7" stroke-width="8" stroke-linecap="round"/>`,
    crown: `<path d="M110,66 L116,30 L132,52 L150,24 L168,52 L184,30 L190,66 Z" fill="#facc15" stroke="#eab308" stroke-width="2"/><circle cx="150" cy="44" r="5" fill="#ef4444"/>`,
    tiara: `<path d="M110,74 Q150,40 190,74" fill="none" stroke="#e5e7eb" stroke-width="5"/><path d="M150,46 l6,10 l-6,10 l-6,-10 Z" fill="#93c5fd"/><circle cx="128" cy="58" r="3" fill="#f9a8d4"/><circle cx="172" cy="58" r="3" fill="#f9a8d4"/>`,
    flowers: [0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${100 + i * 20}" cy="${76 - Math.sin((i / 5) * Math.PI) * 18}" r="8" fill="${['#f472b6', '#facc15', '#60a5fa'][i % 3]}"/>`).join(''),
    cap: `<path d="M92,96 C92,48 208,48 208,96 Z" fill="#ef4444"/><path d="M180,92 L246,98 L206,104 Z" fill="#b91c1c"/>`,
    wizard: `<path d="M90,90 L150,0 L210,90 Z" fill="#6d28d9"/><path d="M80,90 h140" stroke="#4c1d95" stroke-width="10" stroke-linecap="round"/><text x="140" y="60" font-size="18">⭐</text>`,
    glasses: `<g fill="none" stroke="#1f2937" stroke-width="3.5"><circle cx="125" cy="118" r="15"/><circle cx="175" cy="118" r="15"/><path d="M140,118 h20"/></g>`,
    sunglasses: `<g fill="#111827"><rect x="106" y="106" width="38" height="24" rx="10"/><rect x="156" y="106" width="38" height="24" rx="10"/></g><path d="M144,114 h12" stroke="#111827" stroke-width="4"/>`,
    wand: `<path d="M236,304 L270,240" stroke="#a16207" stroke-width="5" stroke-linecap="round"/><text x="258" y="248" font-size="26">⭐</text>`,
    bag: `<path d="M50,300 q18,-30 36,0" fill="none" stroke="#7c3aed" stroke-width="4"/><rect x="44" y="298" width="48" height="36" rx="8" fill="#a855f7"/>`,
  };
  if (back) return id === 'cape' ? A.cape : '';
  return id === 'cape' ? '' : A[id] || '';
}
export function personSVG(o, id = 'p') {
  o = { ...DEFAULT, ...o };
  const skin = SKIN[o.skin] || SKIN[1];
  const hair = HAIR_COLORS[o.hairColor] || HAIR_COLORS.brown;
  const [hairBack, hairFront] = hairShapes(o.hair, hair);
  const e = ears(o.ears, skin, hair === 'url(#rainbow)' ? '#a855f7' : hair);
  const acc = o.acc || [];
  const cheeks = (o.cheeks === 'blush' || o.cheeks === 'both' ? `<ellipse cx="112" cy="146" rx="10" ry="6" fill="#fb7185" opacity=".45"/><ellipse cx="188" cy="146" rx="10" ry="6" fill="#fb7185" opacity=".45"/>` : '') +
    (o.cheeks === 'freckles' || o.cheeks === 'both' ? [[108, 138], [116, 144], [104, 146], [192, 138], [184, 144], [196, 146]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#92400e" opacity=".7"/>`).join('') : '');
  const brows = { normal: 'M113,100 q12,-6 24,0 M163,100 q12,-6 24,0', thick: 'M112,100 h26 M162,100 h26', raised: 'M113,94 q12,-10 24,0 M163,94 q12,-10 24,0' }[o.brows];
  const nose = { dot: `<circle cx="150" cy="140" r="3" fill="#00000040"/>`, button: `<ellipse cx="150" cy="140" rx="6" ry="4.5" fill="#00000026"/>`, pointy: `<path d="M150,128 L142,146 L156,146" fill="none" stroke="#00000050" stroke-width="3" stroke-linejoin="round"/>` }[o.nose] || '';
  return `<svg viewBox="0 0 300 400" class="dress-svg" role="img" aria-label="Dress up picture">
    <defs><linearGradient id="rainbow" x1="0" x2="1"><stop offset="0" stop-color="#ef4444"/><stop offset=".25" stop-color="#facc15"/><stop offset=".5" stop-color="#22c55e"/><stop offset=".75" stop-color="#3b82f6"/><stop offset="1" stop-color="#a855f7"/></linearGradient></defs>
    ${background(o.bg)}
    ${acc.map((a) => accessory(a, true)).join('')}
    ${hairBack}
    <rect x="136" y="180" width="28" height="26" fill="${skin}"/>
    ${bottomSVG(o.bottom, CLOTH[o.bottomColor] || CLOTH.denim, o.top, skin)}
    ${topSVG(o.top, CLOTH[o.topColor] || CLOTH.blue, skin)}
    ${shoesSVG(o.shoes, CLOTH[o.shoeColor] || CLOTH.white)}
    ${e.side}
    ${faceShape(o.face, skin)}
    ${e.top}
    ${cheeks}
    ${eyesSVG(o.eyes, o.eyeColor)}
    ${brows ? `<path d="${brows}" stroke="${hair === 'url(#rainbow)' ? '#6b21a8' : hair}" stroke-width="${o.brows === 'thick' ? 6 : 3.5}" fill="none" stroke-linecap="round"/>` : ''}
    ${nose}
    ${mouthSVG(o.mouth)}
    ${hairFront}
    ${acc.map((a) => accessory(a, false)).join('')}
  </svg>`;
}

export function dressUpGame(k) {
  const { app, esc, say, chime, celebrate, listen } = k;
  return function dressUp(kid) {
    const KEY = `stickerBoard.dressup.${kid.id}`;
    const load = () => {
      try {
        return JSON.parse(localStorage.getItem(KEY) || '{}');
      } catch {
        return {};
      }
    };
    const store = (v) => {
      try {
        localStorage.setItem(KEY, JSON.stringify(v));
      } catch {}
    };
    let saved = load(); // { me, wardrobe: [] }
    let look = null;
    let who = null; // 'me' or 'friend'
    let tab = 0;

    const optionButtons = (field) => {
      if (field === 'skin') return SKIN.map((c, i) => `<button class="swatch-btn${look.skin === i ? ' on' : ''}" data-set="skin" data-val="${i}" style="background:${c}" aria-label="Skin ${i + 1}"></button>`).join('');
      const colors = { eyeColor: EYE_COLORS, hairColor: HAIR_COLORS, topColor: CLOTH, bottomColor: CLOTH, shoeColor: CLOTH }[field];
      if (colors)
        return Object.entries(colors)
          .map(([id, c]) => `<button class="swatch-btn${look[field] === id ? ' on' : ''}" data-set="${field}" data-val="${id}" data-say="${id}" style="background:${c === 'url(#rainbow)' ? 'linear-gradient(90deg,#ef4444,#facc15,#22c55e,#3b82f6,#a855f7)' : c}" aria-label="${id}"></button>`)
          .join('');
      return OPTIONS[field]
        .map(([id, emoji, name]) => {
          const on = field === 'acc' ? (look.acc || []).includes(id) : look[field] === id;
          return `<button class="opt-btn${on ? ' on' : ''}" data-set="${field}" data-val="${id}" data-say="${esc(name)}"><span>${emoji}</span><small>${esc(name)}</small></button>`;
        })
        .join('');
    };
    // Redraw, keeping the page and the options list scrolled where they were (except when changing tab).
    let drawnTab = null;
    function draw() {
      const pane = app.querySelector('.dress-options');
      const paneTop = drawnTab === tab ? pane?.scrollTop || 0 : 0;
      const pageY = window.scrollY;
      paint();
      drawnTab = look ? tab : null;
      const after = app.querySelector('.dress-options');
      if (after) after.scrollTop = paneTop;
      window.scrollTo(0, pageY);
    }
    function paint() {
      if (!look) {
        app.innerHTML = k.soloShell(kid, '👗 Dress up', `<div class="dress-start">
          <div class="fun-tiles big">
            <button class="fun-tile" data-start="me"><span class="fun-emoji">🙋</span><span>Me!</span></button>
            <button class="fun-tile" data-start="friend"><span class="fun-emoji">🧑‍🤝‍🧑</span><span>A new friend</span></button>
            <button class="fun-tile" data-start="surprise"><span class="fun-emoji">🎲</span><span>Surprise me</span></button>
          </div>
          ${saved.wardrobe?.length ? `<h2 class="fun-h">📸 My wardrobe</h2><div class="wardrobe">${saved.wardrobe.map((w, i) => `<button class="wardrobe-item" data-open="${i}">${personSVG(w)}</button>`).join('')}</div>` : ''}
        </div>`);
        return;
      }
      app.innerHTML = k.soloShell(kid, who === 'me' ? `👗 ${esc(kid.name)}` : '👗 Dress up', `<div class="dress-up">
        <div class="dress-preview">${personSVG(look)}</div>
        <div class="dress-panel">
          <div class="dress-tabs">${TABS.map(([e, label], i) => `<button class="btn small${i === tab ? '' : ' ghost'}" data-tab="${i}">${e} ${label}</button>`).join('')}</div>
          <div class="dress-options">${TABS[tab][2].map(([field, label]) => `<h3>${esc(label)}</h3><div class="opt-row">${optionButtons(field)}</div>`).join('')}</div>
          <div class="row">
            <button class="btn ghost" data-surprise>🎲 Surprise</button>
            <button class="btn go" data-save>📸 Save</button>
            <button class="btn ghost" data-back>🏠 Start</button>
          </div>
        </div>
      </div>`);
    }
    function remember() {
      if (who === 'me') {
        saved.me = look;
        store(saved);
      }
    }
    draw();
    later0(() => say('Dress up! Who are we dressing today?'));
    function later0(fn) {
      setTimeout(fn, 250);
    }
    listen((e) => {
      const st = e.target.closest('[data-start]');
      if (st) {
        who = st.dataset.start === 'me' ? 'me' : 'friend';
        look = st.dataset.start === 'me' ? { ...DEFAULT, ...(saved.me || {}) } : st.dataset.start === 'surprise' ? surprise() : { ...DEFAULT, skin: Math.floor(Math.random() * SKIN.length) };
        tab = 0;
        chime([660, 880]);
        say(who === 'me' ? `Let's make ${kid.name}!` : 'Let’s make a friend!');
        return draw();
      }
      const op = e.target.closest('[data-open]');
      if (op) {
        look = { ...saved.wardrobe[Number(op.dataset.open)] };
        who = 'friend';
        return draw();
      }
      const t = e.target.closest('[data-tab]');
      if (t) return ((tab = Number(t.dataset.tab)), draw());
      const set = e.target.closest('[data-set]');
      if (set) {
        const f = set.dataset.set;
        const v = set.dataset.val;
        if (f === 'acc') {
          const acc = new Set(look.acc || []);
          acc.has(v) ? acc.delete(v) : acc.add(v);
          look.acc = [...acc];
        } else look[f] = f === 'skin' ? Number(v) : v;
        if (set.dataset.say) say(set.dataset.say);
        chime([600 + Math.random() * 300]);
        remember();
        // Update just the picture and this row's highlight, so the list stays where it was scrolled.
        const preview = app.querySelector('.dress-preview');
        if (preview) preview.innerHTML = personSVG(look);
        set.closest('.opt-row')?.querySelectorAll('[data-set]').forEach((b) => {
          b.classList.toggle('on', f === 'acc' ? look.acc.includes(b.dataset.val) : String(look[f]) === b.dataset.val);
        });
        return;
      }
      if (e.target.closest('[data-surprise]')) {
        look = surprise();
        remember();
        say('Surprise!');
        chime([523, 784, 1046]);
        return draw();
      }
      if (e.target.closest('[data-save]')) {
        saved.wardrobe = [{ ...look }, ...(saved.wardrobe || [])].slice(0, 12);
        store(saved);
        celebrate('📸', 16);
        say('Saved to your wardrobe!');
        return;
      }
      if (e.target.closest('[data-back]')) {
        look = null;
        return draw();
      }
    });
  };
}
