/*
 * wobble3-levels.js — the 40 bridges of Get everybody across: five in each of eight places, all open from the start.
 * Every place has one new idea; the last bridge of a place is a hard one. What the words mean: wobble3-sim.js.
 *
 *   l, r    who waits on the left and on the right          bears   how much difference it bears before it creaks
 *   star    where the star hangs over the bridge            hang, lift, sleep, ice, wind, gull, post
 *   say     what the friend says at the start               tip     what it says when somebody has fallen in
 */
export const PLACES = [
  { id: 'garden', name: 'Duck pond', em: '🌻', idea: 'Who goes together?' },
  { id: 'beach', name: 'Beach', em: '🏖️', idea: 'Weights on hooks' },
  { id: 'sweets', name: 'Sweet land', em: '🍭', idea: 'Fast and slow' },
  { id: 'toy', name: 'Toy room', em: '🧸', idea: 'Let it roll' },
  { id: 'dino', name: 'Dino valley', em: '🦕', idea: 'Big ones' },
  { id: 'snow', name: 'Snow', em: '⛄', idea: 'Slippery' },
  { id: 'mill', name: 'Windy hill', em: '🌬️', idea: 'Here comes the wind' },
  { id: 'space', name: 'Space', em: '🚀', idea: 'Up, up, up' },
];
const L = (place, list) => list.map((q, i) => ({ place, no: i + 1, id: `${place}${i + 1}`, ...q }));

export const LEVELS = [
  ...L('garden', [
    { name: 'Hello, bridge', l: 'lamb', r: 'lamb', bears: 12, star: 1.8, say: 'Tap a lamb, and it walks across. Then slide yourself along the bridge to keep it level!', tip: 'Send one lamb from each side at the same time!' },
    { name: 'Dots', l: 'calf mouse', r: 'mouse calf', bears: 10, star: -2.6, say: 'The dots show how heavy they are. Who goes together?', tip: 'Three dots and three dots go well together.' },
    { name: 'One left over', l: 'hippo lamb', r: 'hippo', bears: 9, star: 3.4, say: 'Two hippos and one lamb. When somebody walks alone, you go to the other side!', tip: 'Walk the other way round: when they are on the left, you are on the right.' },
    { name: 'Muddle', l: 'lamb hippo calf', r: 'calf lamb hippo', bears: 8, star: -4, say: 'Find the pairs!', tip: 'Look for the same dots on both sides.' },
    { name: 'Farm parade', l: 'hippo calf mouse calf', r: 'lamb hippo hippo mouse', bears: 7.5, star: 4.6, say: 'A big parade! Not everybody has a partner.', tip: 'Four on this side is as heavy as three and one on that side.' },
  ]),
  ...L('beach', [
    { name: 'Sleepy seal', l: 'crab', r: 'crab', sleep: [['seal', -2]], hang: [3], bears: 9.5, star: -3.4, say: 'Somebody is asleep on the bridge. Hang the weight on the other side!', tip: 'Hang the weight on the other side, as far out as the seal.' },
    { name: 'Out and in', l: 'puppy seal', r: 'seal puppy', sleep: [['puppy', 4]], hang: [2, 1], bears: 11.5, star: 4.4, say: 'The further out a weight hangs, the more it pulls!', tip: 'Two dots far out are as strong as the puppy far out.' },
    { name: 'Elephant alone', l: 'elephant', r: 'crab crab', hang: [3, 2], bears: 9, star: -3, say: 'Nobody is as heavy as the elephant. Weights help! You can move them while it walks.', tip: 'Hang weights on the right first. When the elephant is in the middle, take them off.' },
    { name: 'Shoo!', l: 'seal crab puppy', r: 'puppy seal', gull: { first: 8, every: 15 }, hang: [2], bears: 8.5, star: 3.8, say: 'Watch out for the seagull! Tap it to shoo it away.', tip: 'Tap the seagull, then it flies away.' },
    { name: 'Beach day', l: 'elephant puppy crab', r: 'seal seal puppy', sleep: [['seal', 2]], hang: [2, 2, 1], gull: { first: 14, every: 21 }, bears: 8.5, star: 4.8, say: 'A sleepy seal, a seagull, and an elephant!', tip: 'First make it level with weights. Then the elephant goes with a seal and a puppy.' },
  ]),
  ...L('sweets', [
    { name: 'Hop, hop', l: 'bunny', r: 'bunny piglet', bears: 10, star: 2.4, say: 'Bunnies are fast! Who is just as fast?', tip: 'Bunny and bunny are just as fast.' },
    { name: 'Slow turtle', l: 'turtle bunny', r: 'turtle bunny', bears: 9, star: -3, say: 'Turtles take their time. Fast ones go with fast ones!', tip: 'Turtle with turtle, bunny with bunny.' },
    { name: 'Hurry and wait', l: 'sloth piglet', r: 'sloth bunny bunny', bears: 8.5, star: 3.6, say: 'The sloths are heavy and slow.', tip: 'Tap somebody on the bridge, and they wait for you.' },
    { name: 'Meet in the middle', l: 'turtle turtle', r: 'bunny bunny squirrel', bears: 7.5, star: -4.2, say: 'One turtle takes as long as three bunnies. Send the bunnies one after the other!', tip: 'Let the turtle get to the middle. Then the bunny.' },
    { name: 'Sugar rush', l: 'sloth bunny turtle squirrel', r: 'calf turtle bunny squirrel', hang: [2], bears: 7, star: 4.6, say: 'Fast ones, slow ones, and one weight.', tip: 'First everybody who has a partner.' },
  ]),
  ...L('toy', [
    { name: 'Roll over', l: 'ball', r: 'ball', bears: 11, star: 3, say: 'Balls only roll downhill. Lean the bridge a little, then tap the ball!', tip: 'Stand on the far side first. Then tap the ball.' },
    { name: 'Ball and puppy', l: 'ball puppy', r: 'puppy ball', bears: 10, star: -3.4, say: 'Balls roll. Puppies walk. Both have to get across!', tip: 'First the puppies together. Then the balls, one by one.' },
    { name: 'Melon time', l: 'melon melon', r: 'mouse', hang: [2], bears: 10, star: 4, say: 'Melons are heavy. A weight on the other side helps you lean!', tip: 'Hang the weight where the melon should go.' },
    { name: 'Not too steep', l: 'melon calf ball', r: 'calf melon', hang: [2, 1], bears: 8, star: -4.4, say: 'Lean it, but not until it creaks!', tip: 'Go back to the middle when the melon rolls.' },
    { name: 'Toy box', l: 'melon ball hippo puppy', r: 'ball hippo melon puppy', sleep: [['puppy', -2]], hang: [2, 1], bears: 8, star: 4.4, say: 'Somebody is asleep, and everything rolls!', tip: 'Hang the two far enough out on the right, then it is as if nobody slept there.' },
  ]),
  ...L('dino', [
    { name: 'Two for one', l: 'threehorn', r: 'raptor raptor', bears: 9.5, star: -2.4, say: 'One big one is as heavy as two little ones!', tip: 'Send the big one and both little ones at the same time.' },
    { name: 'Three and three', l: 'trex', r: 'clubtail clubtail egg', bears: 9.5, star: 3.4, say: 'Six dots! How can you make six on the other side?', tip: 'Three and three make six.' },
    { name: 'Long neck', l: 'longneck egg', r: 'threehorn raptor egg', bears: 8.5, star: -4, say: 'Who is as heavy as the long neck?', tip: 'Four and two make six.' },
    { name: 'T. rex and friends', l: 'trex raptor', r: 'raptor raptor plateback raptor', hang: [2], bears: 8.5, star: 4.4, say: 'Five and one, four and two, three and three …', tip: 'The spiky one goes with two raptors and the T. rex.' },
    { name: 'Everybody big', l: 'trex plateback egg clubtail', r: 'longneck threehorn raptor clubtail', sleep: [['raptor', 3]], hang: [2, 1], bears: 8, star: -4.8, say: 'The biggest of them all! Be careful.', tip: 'First make it level with the weights.' },
  ]),
  ...L('snow', [
    { name: 'Slide', l: 'penguin', r: 'penguin', ice: 0.5, bears: 12, star: 2.6, say: 'Ice! When it leans, everybody slides. Keep it level!', tip: 'Both penguins at the same time, then it stays level.' },
    { name: 'Polar bears', l: 'polarbear hamster', r: 'polarbear hamster', ice: 0.55, bears: 10.5, star: -3.6, say: 'Two polar bears, and two hamsters.', tip: 'Bear with bear, hamster with hamster.' },
    { name: 'Reindeer rush', l: 'reindeer penguin', r: 'seal penguin hamster', ice: 0.65, bears: 9.5, star: 4, say: 'A bit of leaning makes them faster, too!', tip: 'Three dots and three dots.' },
    { name: 'Snoring bear', l: 'penguin seal penguin', r: 'polarbear', sleep: [['polarbear', 1]], hang: [2, 1], ice: 0.75, bears: 9, star: -4.4, say: 'A bear is asleep. Shhh!', tip: 'Two dots, two hooks out, are as strong as the bear.' },
    { name: 'Ice festival', l: 'polarbear reindeer penguin hamster', r: 'seal polarbear hamster penguin', hang: [1], gull: { first: 12, every: 19, spots: [3, -4] }, ice: 0.85, bears: 8.5, star: 4.6, say: 'Everybody wants to go, and it is so slippery!', tip: 'Find the pairs, and one pair after the other.' },
  ]),
  ...L('mill', [
    { name: 'A little breeze', l: 'fox', r: 'fox', wind: { first: 8, every: 13, push: 5 }, bears: 10, star: -2.4, say: 'The cloud takes a deep breath, then it blows that end down! Go to the other end.', tip: 'When the cloud is on one side, you go to the other!' },
    { name: 'Goats in the wind', l: 'goat hedgehog', r: 'goat hedgehog', wind: { first: 6, every: 12, push: 7 }, bears: 9.5, star: 3.6, say: 'Wait until the wind is over, or hold against it!', tip: 'Nobody has to go while the wind blows.' },
    { name: 'Windbreak', l: 'goat fox', r: 'fox hippo', wind: { first: 7, every: 12, push: 8 }, hang: [2], bears: 9, star: -4, say: 'The wind is getting stronger.', tip: 'The hippo goes with the goat, and you help.' },
    { name: 'Gusts', l: 'elephant fox hedgehog', r: 'goat fox fox', wind: { first: 5, every: 10, push: 9, dur: 4, way: 'rlr' }, hang: [2, 1], bears: 8.5, star: 4.2, say: 'Quick, between two gusts!', tip: 'Five is as heavy as three and two.' },
    { name: 'Storm on the hill', l: 'hippo goat fox hedgehog', r: 'elephant goat hedgehog hedgehog', sleep: [['fox', -2]], wind: { first: 6, every: 11, push: 9, dur: 4.5, way: 'lrrl' }, hang: [2, 1], bears: 8, star: -4.6, say: 'A storm! Hold on tight.', tip: 'Make it level first. Then send them right after a gust.' },
  ]),
  ...L('space', [
    { name: 'Balloons', l: 'alien', r: 'alien', sleep: [['robot', -2]], lift: [2, 2], bears: 11, star: -3.4, say: 'Balloons pull up! Hang them where it is too heavy.', tip: 'Both balloons on the side where the robot is.' },
    { name: 'Crooked bridge', l: 'threeeye alien', r: 'alien threeeye', post: -1, hang: [2], bears: 9, star: 4, say: 'The post is not in the middle! One side is longer.', tip: 'The long side is heavier. Hang the weight on the short side.' },
    { name: 'On wheels', l: 'alien moonmouse', r: 'moonmouse alien', post: [1.1, 15], bears: 8.5, star: -3.8, say: 'Look, the post is rolling! Follow it.', tip: 'Stand above the post, and go where it goes.' },
    { name: 'Lift-off', l: 'robot threeeye', r: 'moonmouse robot', post: 0.8, lift: [2, 1], hang: [1], bears: 8, star: 4.6, say: 'Weights pull down, balloons pull up.', tip: 'A balloon on one side is like a weight on the other side.' },
    { name: 'The last bridge', l: 'robot threeeye alien moonmouse', r: 'threeeye robot moonmouse alien', sleep: [['alien', 2]], post: [0.9, 16], lift: [2], hang: [2, 1], bears: 8, star: -4.8, say: 'The hardest bridge of all. You can do it!', tip: 'First make it level where the post is in the middle.' },
  ]),
];
LEVELS.forEach((q, n) => { q.n = n; });
export const levelById = Object.fromEntries(LEVELS.map((q) => [q.id, q]));
/** Who and what there is to know about a bridge, for the menu: the ideas in it as small pictures. */
export const bitsOf = (q) => [q.hang && '🪝', q.lift && '🎈', q.sleep && '💤', q.ice && '❄️', q.wind && '💨', q.gull && '🐦', q.post && '📐'].filter(Boolean);
