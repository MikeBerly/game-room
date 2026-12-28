// Rescue Team: whatever small children do, nobody gets stuck and nobody falls: they let go, drift about, roll back, press late, press
// the wrong thing, or press all the time. In every mission and in some surprises. (The pretend children: rescue-kids.mjs.)
import { test } from 'node:test';
import { home } from './rescue-kids.mjs';
import { MISSIONS, levelOf, surprise } from '../rescue3-missions.js';

for (const [rolls, presses, seed] of [['toddler', 'helper', 1], ['wobbly', 'slow', 2], ['zoom', 'helper', 3], ['toddler', 'chaos', 4], ['robot', 'chaos', 5], ['ahead', 'chaos', 6]]) {
  test(`nobody gets stuck or falls: ${rolls} rolls, ${presses} presses`, () => {
    for (const d of MISSIONS.map(levelOf)) home(d, { rolls, presses, seed });
    for (let i = 0; i < 8; i++) home(surprise(1000 * seed + i, { up: 4 + (i % 7) }), { rolls, presses, seed: seed + i });
  });
}
