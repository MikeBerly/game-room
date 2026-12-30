/*
 * wobble3-expert.js — the 40 expert bridges: the same eight places, harder, and all open from the start.
 *
 * What is different (the rules: wobble3-sim.js): nobody shows their dots until they have been on the bridge (`packs`: some carry a
 * parcel, and nobody can see how heavy that is), it holds only `hold` seconds once it creaks, and every trip needs a ticket. There is
 * one ticket more than needed (`best`: as few trips as the third star asks for), two more where something round might roll back.
 *
 * Every line-up was found by trying thousands: whoever knows the dots and thinks (as many on both sides, and nobody left over) gets
 * across; whoever taps anybody or everybody at once mostly doesn't; and there are only one to four ways with so few trips. `trips`
 * is one of them, for the light bulb: who goes together, by their number in l and then r. (Proof: tests/wobble3-expert.test.mjs.)
 */
const X = (place, list) => list.map((q, i) => ({ place, no: i + 1, id: `${place}${i + 1}x`, tickets: q.best + 1, ...q }));

export const EXPERT = [
  ...X('garden', [
    { name: 'Who is heavy?', l: 'hippo calf', r: 'piglet mouse hippo piglet', bears: 7.5, hold: 2.4, best: 2, trips: [[0, 3, 4], [1, 2, 5]] },
    { name: 'Farm secret', l: 'hippo calf', r: 'lamb piglet hippo chick', bears: 7, hold: 2.2, best: 2, trips: [[0, 2, 3, 5], [1, 4]] },
    { name: 'Parcel post', l: 'mouse mouse piglet mouse', r: 'calf lamb', packs: [null, null, 2, null, null, 0], bears: 7, hold: 2, best: 2, trips: [[0, 1, 3, 5], [2, 4]] },
    { name: 'Market day', l: 'piglet chick mouse calf', r: 'hippo lamb calf', packs: [2, null, null, null, 0, null, 2], bears: 7, hold: 2, best: 2, trips: [[2, 3, 6], [0, 1, 4, 5]] },
    { name: 'The whole farm', l: 'mouse chick lamb hippo', r: 'mouse hippo hippo piglet', packs: [2, 0, null, 0, null, null, null, 1], bears: 7, hold: 2, best: 2, trips: [[0, 1, 4, 5], [2, 3, 6, 7]] },
  ]),
  ...X('beach', [
    { name: 'One big wave', l: 'monkey crab elephant monkey', r: 'elephant seal', bears: 8, hold: 2.4, hang: [2], best: 2, trips: [[0, 3, 5], [1, 2, 4]] },
    { name: 'Seals everywhere', l: 'monkey elephant', r: 'monkey seal elephant', bears: 9, hold: 2.2, sleep: [['puppy', 3]], hang: [3], best: 2, trips: [[0, 1, 3, 4], [2]] },
    { name: 'Beach bags', l: 'puppy crab monkey puppy', r: 'monkey elephant', packs: [2, null, null, null, 0, null], bears: 9, hold: 2, hang: [3, 1], best: 2, trips: [[0, 2, 5], [1, 3, 4]] },
    { name: 'Sandcastle day', l: 'crab monkey puppy monkey', r: 'elephant seal', packs: [0, null, 3, 0, null, null], bears: 9, hold: 2, sleep: [['puppy', 3]], hang: [2, 1], best: 2, trips: [[0, 2, 4], [1, 3, 5]] },
    { name: 'Low tide', l: 'puppy seal elephant', r: 'puppy elephant puppy elephant', packs: [2, null, 0, null, null, 0, 0], bears: 8.5, hold: 2, sleep: [['seal', 2]], hang: [3, 2, 1], gull: { first: 16, every: 24 }, best: 2, trips: [[0, 2, 4, 6], [1, 3, 5]] },
  ]),
  ...X('sweets', [
    { name: 'Sticky feet', l: 'sloth calf turtle', r: 'calf piglet', bears: 6.5, hold: 2.4, best: 2, trips: [[0, 1, 3, 4], [2]] },
    { name: 'Slow and sweet', l: 'sloth sloth', r: 'calf squirrel piglet bunny', bears: 7.5, hold: 2.2, best: 2, trips: [[0, 2, 3], [1, 4, 5]] },
    { name: 'Sugar parcels', l: 'sloth turtle bunny', r: 'turtle calf piglet', packs: [2, 0, null, null, null, null], bears: 7.5, hold: 2, best: 2, trips: [[0, 3, 5], [1, 2, 4]] },
    { name: 'Candy rush', l: 'squirrel piglet turtle squirrel', r: 'sloth piglet sloth', packs: [null, null, 3, 0, null, null, 3], bears: 7.5, hold: 2, best: 2, trips: [[1, 2, 5, 6], [0, 3, 4]] },
    { name: 'The big feast', l: 'calf sloth squirrel bunny', r: 'bunny bunny squirrel turtle', packs: [0, 2, 0, null, null, null, null, 2], bears: 7.5, hold: 2, hang: [2], best: 2, trips: [[0, 3, 4, 5], [1, 2, 6, 7]] },
  ]),
  ...X('toy', [
    { name: 'Ball in the way', l: 'hippo ball hippo koala', r: 'hippo calf', bears: 8.5, hold: 2.4, best: 3, trips: [[3], [1], [0, 2, 4, 5]] },
    { name: 'Marble trick', l: 'puppy hippo', r: 'koala ball calf hippo', bears: 8, hold: 2.4, best: 3, trips: [[0, 1, 4, 5], [2], [3]] },
    { name: 'Toy parcels', l: 'hippo ball koala calf', r: 'calf puppy', packs: [0, null, null, null, null, 3], bears: 8.5, hold: 2, hang: [2], best: 3, trips: [[2, 3, 5], [1], [0, 4]] },
    { name: 'Roll, roll, roll', l: 'hippo ball puppy mouse', r: 'ball hippo koala', packs: [null, null, null, 3, null, 0, 2], bears: 8, hold: 2, hang: [2, 1], best: 4, trips: [[4], [2], [1], [0, 3, 5, 6]] },
    { name: 'Tidy-up time', l: 'koala ball hippo calf', r: 'hippo ball mouse', packs: [null, null, 0, 2, 2, null, 1], bears: 8, hold: 2, hang: [3, 1], tickets: 6, best: 4, trips: [[5], [2, 3, 4, 6], [1], [0]] },
  ]),
  ...X('dino', [
    { name: 'Big feet', l: 'raptor plateback', r: 'egg raptor raptor threehorn', bears: 7.5, hold: 2.4, best: 2, trips: [[0, 2, 3], [1, 4, 5]] },
    { name: 'Dino secret', l: 'clubtail egg clubtail raptor', r: 'clubtail threehorn', bears: 7.5, hold: 2.2, best: 2, trips: [[0, 1, 4], [2, 3, 5]] },
    { name: 'Dino parcels', l: 'clubtail raptor threehorn egg', r: 'raptor threehorn', packs: [0, null, null, null, 2, null], bears: 8.5, hold: 2, best: 2, trips: [[0, 1, 4], [2, 3, 5]] },
    { name: 'Heavy herd', l: 'threehorn egg raptor egg', r: 'threehorn trex', packs: [2, null, null, 2, null, 0], bears: 9, hold: 2, hang: [2], best: 2, trips: [[0, 1, 5], [2, 3, 4]] },
    { name: 'Stampede', l: 'threehorn egg egg plateback', r: 'egg raptor plateback', packs: [null, null, 2, 0, 3, null, 0], bears: 9.5, hold: 2, hang: [3, 1], best: 2, trips: [[2, 3, 5, 6], [0, 1, 4]] },
  ]),
  ...X('snow', [
    { name: 'Polar path', l: 'penguin polarbear penguin', r: 'penguin reindeer', bears: 8, hold: 2.4, ice: 0.3, best: 2, trips: [[1, 2, 3, 4], [0]] },
    { name: 'Snow friends', l: 'hamster seal polarbear', r: 'hamster penguin reindeer', bears: 9, hold: 2.2, ice: 0.35, best: 2, trips: [[2, 5], [0, 1, 3, 4]] },
    { name: 'Snowy parcels', l: 'hamster polarbear reindeer', r: 'penguin penguin polarbear', packs: [null, 2, 0, null, null, null], bears: 10, hold: 2, ice: 0.35, best: 2, trips: [[0, 1, 3, 5], [2, 4]] },
    { name: 'Ice day', l: 'polarbear reindeer penguin', r: 'polarbear polarbear hamster reindeer', packs: [null, null, 3, 2, null, null, 0], bears: 11, hold: 2, ice: 0.25, hang: [2], best: 2, trips: [[1, 2, 3, 6], [0, 4, 5]] },
    { name: 'Winter party', l: 'hamster penguin hamster seal', r: 'reindeer penguin penguin reindeer', packs: [null, 3, 3, 0, null, 1, null, null], bears: 11, hold: 2, ice: 0.28, hang: [2, 1], best: 2, trips: [[0, 1, 4, 6], [2, 3, 5, 7]] },
  ]),
  ...X('mill', [
    { name: 'Breezy', l: 'hippo hippo', r: 'goat hedgehog elephant hedgehog', bears: 8.5, hold: 2.4, wind: { first: 8, every: 13, push: 4, way: 'rl' }, best: 2, trips: [[1, 2, 3, 5], [0, 4]] },
    { name: 'Gusty', l: 'goat elephant', r: 'hippo hedgehog hedgehog hippo', bears: 9.5, hold: 2.2, wind: { first: 8, every: 13, push: 5, way: 'rl' }, best: 2, trips: [[1, 3, 4, 5], [0, 2]] },
    { name: 'Windy parcels', l: 'fox hedgehog goat fox', r: 'elephant goat', packs: [null, null, 2, 0, null, null], bears: 9.5, hold: 2, wind: { first: 8, every: 13, push: 5, way: 'rrl' }, best: 2, trips: [[0, 3, 5], [1, 2, 4]] },
    { name: 'Hold on tight', l: 'hippo fox goat', r: 'hedgehog hippo fox goat', packs: [null, null, 1, null, 0, null, 2], bears: 8, hold: 2, wind: { first: 8, every: 13, push: 6, way: 'rl' }, hang: [2], best: 2, trips: [[1, 2, 5, 6], [0, 3, 4]] },
    { name: 'The big storm', l: 'hedgehog goat elephant fox', r: 'goat hedgehog goat hedgehog', packs: [null, 2, 0, null, null, null, 2, 2], bears: 8, hold: 2, wind: { first: 8, every: 13, push: 6, way: 'lrr' }, hang: [2, 1], best: 2, trips: [[0, 1, 5, 6], [2, 3, 4, 7]] },
  ]),
  ...X('space', [
    { name: 'Crooked moon', l: 'moonmouse robot moonmouse moonmouse', r: 'threeeye alien', bears: 7, hold: 2.4, post: -0.6, best: 2, trips: [[0, 2, 3, 5], [1, 4]] },
    { name: 'Moon walk', l: 'robot moonmouse threeeye', r: 'moonmouse moonmouse robot', bears: 9, hold: 2.2, post: -0.9, hang: [2], best: 2, trips: [[0, 1, 5], [2, 3, 4]] },
    { name: 'Star parcels', l: 'moonmouse moonmouse moonmouse threeeye', r: 'alien robot', packs: [0, null, null, 2, null, null], bears: 8.5, hold: 2, post: [0.8, 18], best: 2, trips: [[3, 5], [0, 1, 2, 4]] },
    { name: 'Space station', l: 'threeeye threeeye moonmouse', r: 'alien moonmouse alien robot', packs: [2, null, null, null, 0, null, 2], bears: 8.5, hold: 2, post: 0.7, lift: [2], hang: [1], best: 2, trips: [[1, 3, 5], [0, 2, 4, 6]] },
    { name: 'The last secret', l: 'moonmouse alien alien robot', r: 'robot threeeye threeeye', packs: [2, 2, null, 0, null, null, 2], bears: 7.5, hold: 2, sleep: [['alien', 2]], lift: [2], hang: [2, 1], best: 2, trips: [[1, 3, 5, 6], [0, 2, 4]] },
  ]),
];
EXPERT.forEach((q, n) => { q.n = n; });
export const expertById = Object.fromEntries(EXPERT.map((q) => [q.id, q]));
