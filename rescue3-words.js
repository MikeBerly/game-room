/*
 * rescue3-words.js — what Rescue Team says: for every machine a short name for its button, and what to do when the ball is
 * waiting for it. (What happens when it is pressed is said by the machine itself: rescue3-machines.js, rescue3-looks.js.)
 */
export const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const word = (n) => NUMBERS[n] || String(n);
const MANY = { duck: 'ducks', apple: 'apples', star: 'stars', bird: 'birds', crab: 'crabs', egg: 'eggs', penguin: 'penguins', slime: 'little blobs', balloon: 'balloons' };

// [the button's word, what to say]
const BRIDGE = {
  draw: ['Bridge', 'The bridge is up! Press to bring it down.'],
  rise: ['Bridge', 'The bridge is under the water! Press to lift it up.'],
  light: ['Lights', 'Press to switch on the light bridge!'],
  plank: ['Build', "Let's build a bridge! Press and count the planks."],
  tile: ['Numbers', "Let's make a number bridge! Press and count."],
  turtle: ['Turtles', 'Call the turtles! Press and count them.'],
  ice: ['Ice', "Let's make an ice bridge! Press and count."],
  log: ['Tree', 'Press to put the tree down!'],
  swing: ['Turn', 'Press to turn the bridge round!'],
  whale: ['Whale', 'Call the whale! It can be our bridge.'],
  longneck: ['Longneck', 'Call the longneck! It can be our bridge.'],
  elephant: ['Elephant', 'Call the elephant! It can be our bridge.'],
  croc: ['Crocodile', 'Call the crocodile! It can be our bridge.'],
};
const RIDE = {
  raft: ['Raft', 'We are on the raft! Press to go.'],
  boat: ['Boat', 'We are on the boat! Press to go.'],
  whale: ['Whale', 'We are on the whale! Press to swim.'],
  lift: ['Lift', 'We are on the lift! Press to go up.'],
  cable: ['Cable car', 'We are in the cable car! Press to go.'],
  crane: ['Crane', 'The crane can lift us! Press the button.'],
  heli: ['Helicopter', 'We are on the helicopter! Press to fly.'],
  flyer: ['Flyer', 'We are on the flying dinosaur! Press to fly.'],
  balloon: ['Balloon', 'We are in the balloon! Press to fly.'],
  ufo: ['U.F.O.', 'We are on the U.F.O.! Press to go.'],
  rocket: ['Rocket', 'We are on the rocket! Press and count down.'],
  cart: ['Train', 'We are on the train! Press to go.'],
};
const GATE = {
  castle: ['Gate', 'The gate is shut! Press to open it.'],
  barn: ['Barn', 'The barn doors are shut! Press to open them.'],
  roller: ['Door', 'The door is shut! Press to open it.'],
  laser: ['Beams', 'The beams are in the way! Press to switch them off.'],
  vines: ['Leaves', 'The leaves are in the way! Press to open them.'],
  ice: ['Ice', 'The ice is in the way! Press to melt it.'],
  bone: ['Bones', 'The bones are in the way! Press to lift them.'],
};
const CLEAR = {
  fire: ['Water', 'Fire! Fire! Press to spray the water.'],
  rock: ['Digger', 'The rocks are in the way! Press for the digger.'],
  snow: ['Plough', 'The snow is in the way! Press for the snow plough.'],
  hay: ['Tractor', 'The hay is in the way! Press for the tractor.'],
  duck: ['Honk', 'The ducks are in the way! Honk the horn.'],
  crab: ['Honk', 'The crabs are in the way! Honk the horn.'],
  penguin: ['Honk', 'The penguins are in the way! Honk the horn.'],
  slime: ['Blow', 'The goo is in the way! Press to blow it off.'],
  balloon: ['Pop', 'The balloons are in the way! Press to pop them.'],
};
const FETCH = {
  ladder: ['Ladder', 'Look up! Press to make the ladder longer.'],
  basket: ['Basket', 'Look up! Press to bring the basket down.'],
  slide: ['Slide', 'Look up! Press to build the slide.'],
  dig: ['Dig', 'Somebody is stuck in there! Press to dig.'],
  balloon: ['Pull', 'Look up! Press to pull the balloon down.'],
  heli: ['Helicopter', 'Look up! Press to send the helicopter.'],
  neck: ['Longneck', "Look up! Press for the longneck's help."],
};
const OF = { bridge: BRIDGE, ride: RIDE, gate: GATE, clear: CLEAR, fetch: FETCH };

/** The word on a machine's button. */
export const nameOf = (m) => (m.kind === 'floors' ? 'Lift' : m.kind === 'lock' ? 'How many?' : m.kind === 'boing' ? 'Jump' : OF[m.kind]?.[m.look]?.[0] || 'Press');
/**
 * What to say when the ball waits for this machine. key: what has to be pressed (Team.need); away: the ferry is on the other
 * side, or the bridge has to be turned back.
 */
export function askFor(m, key, { away = false } = {}) {
  if (m.kind === 'floors') return away ? `Call the lift! Press number ${word(key + 1)}.` : `Which floor? Press number ${word(key + 1)}!`;
  if (m.kind === 'lock') return `How many ${MANY[m.look] || 'are there'}? Count them, and press the number.`;
  if (m.kind === 'boing') return `Press ${word(m.count)} times, and up we go!`;
  if (m.kind === 'ride' && away) return `${m.look === 'whale' ? 'Call the whale' : `Call the ${(RIDE[m.look]?.[0] || 'boat').toLowerCase()}`} back! Press the button.`;
  return OF[m.kind]?.[m.look]?.[1] || 'Press the button!';
}
/** The robot asks for the same thing, in short. */
export const pleaseFor = (m, key) => (m.kind === 'floors' ? `Number ${key + 1}, please!` : m.kind === 'lock' ? 'How many?' : `${nameOf(m)}, please!`);
