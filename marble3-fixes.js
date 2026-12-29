/*
 * marble3-fixes.js — the machines for "Fix it!" (marble3-fix.js), grown by a robot: ten marbles, one after the other, get
 * through every one of them. [place, the whole machine, then the pieces that can be missing: 'piece wrong wrong …']. The wrong
 * ones fit into the gap too, but the marble misses the bucket with them. (tests/marble3.test.mjs checks all that again.)
 */
export const MACHINES = [
  ['toy', 'start@1,0 tramp@1,4 belt@7,5 long@3,3 ramp@6,2< ramp@8,4< bell@5,2 cup@10,7',
    'tramp@1,4 ramp1 bell1 magnet', 'belt@7,5 bell1 fan1 magnet funnel', 'long@3,3 tramp3 magnet funnel'],
  ['garden', 'start@1,0 fan@0,0 long@8,5< slide@6,2 tramp@5,6^3 ramp@1,4 cup@4,7',
    'long@8,5< fan funnel', 'tramp@5,6^3 ramp1 fan', 'ramp@1,4 tramp3 fan1 magnet'],
  ['beach', 'start@11,0 lift@11,3< tramp@8,4^3 long@2,2 ramp@6,3< slide@4,5< curve@3,3 cup@2,7',
    'lift@11,3< bell1 fan1 magnet', 'tramp@8,4^3 ramp fan magnet', 'ramp@6,3< tramp3 bell1 fan1', 'slide@4,5< fan rocket3'],
  ['sweets', 'start@10,0 slide@9,6< funnel@8,3 lift@8,4< bell@7,5< curve@10,1< long@2,5< cup@0,7',
    'slide@9,6< bell1 fan1 magnet funnel', 'lift@8,4< fan1 magnet'],
  ['dino', 'start@2,0 domino:r@2,4 lift@6,3< ramp@1,2 curve@4,2 tramp@7,5< long@2,1< cup@10,7',
    'domino:r@2,4 ramp1 funnel', 'lift@6,3< fan1 magnet', 'ramp@1,2 bell1 fan1 magnet', 'curve@4,2 ramp1 fan1 magnet rocket3'],
  ['snow', 'start@0,0 lift@0,1 long@2,3 curve@8,5< fan@4,5 slide@7,3< bell@5,5 cup@6,7',
    'lift@0,1 bell1 magnet', 'long@2,3 magnet funnel', 'curve@8,5< tramp3 fan magnet rocket3'],
  ['space', 'start@9,0 curve@9,1< tramp@3,6^2 magnet@1,2 rocket@0,5 loop@3,1 slide@8,4< cup@5,7',
    'tramp@3,6^2 fan magnet', 'rocket@0,5 ramp1 curve1 tramp3 fan magnet', 'slide@8,4< fan1 magnet funnel'],
  ['factory', 'start@0,0 bell@0,4 lift@3,3 belt@4,5< magnet@4,3 domino:r@5,4 ramp@10,6< cup@8,7',
    'lift@3,3 bell1 fan1 magnet', 'belt@4,5< tramp3 magnet funnel', 'domino:r@5,4 ramp1 long1 fan1 magnet', 'ramp@10,6< tramp3 fan1 magnet'],
  ['toy', 'start@1,0 domino:r@0,1 slide@4,3 long@8,5< belt@7,6 bell@4,2 curve@7,2< cup@10,7',
    'domino:r@0,1 ramp1 tramp3 magnet funnel', 'slide@4,3 tramp3 magnet funnel', 'belt@7,6 bell1 fan1 magnet funnel'],
  ['garden', 'start@0,0 long@0,2 bell@6,5< fan@0,5 slide@2,4 tramp@6,6< cup@9,7',
    'long@0,2 magnet funnel', 'tramp@6,6< bell1 fan1 magnet'],
  ['beach', 'start@11,0 tramp@10,4^2 long@6,4< ramp@4,5< lift@3,3 door@4,3 exit@0,4 slide@5,2 cup@0,6 wall@0,7 wall@1,7',
    'tramp@10,4^2 ramp1 fan magnet', 'long@6,4< fan funnel', 'ramp@4,5< fan1 magnet', 'lift@3,3 fan1 magnet'],
  ['sweets', 'start@0,0 slide@0,3 tramp@3,5 long@6,6 ramp@7,4< funnel@0,2 lift@5,1 cup@10,7',
    'slide@0,3 magnet funnel', 'tramp@3,5 ramp1 magnet', 'long@6,6 bell1 fan1 magnet funnel'],
  ['dino', 'start@5,0 long@4,2< tramp@0,6< domino:r@2,4 slide@5,6 lift@8,4 ramp@4,1 cup@9,7',
    'tramp@0,6< ramp1 bell1 fan1 magnet', 'domino:r@2,4 tramp3 fan1 magnet funnel', 'slide@5,6 rocket3 funnel', 'lift@8,4 fan1 magnet'],
  ['snow', 'start@1,0 curve@0,2 tramp@5,5< lift@8,0 long@8,5< fan@4,3 cup@6,7',
    'curve@0,2 ramp1 magnet', 'tramp@5,5< ramp1 fan1 magnet', 'long@8,5< fan1 funnel'],
  ['space', 'start@11,0 rocket@10,4^3 magnet@8,1 tramp@7,5< loop@0,1 curve@3,5< cup@1,7',
    'rocket@10,4^3 ramp1 curve1 tramp3 fan magnet', 'tramp@7,5< ramp1 fan magnet', 'curve@3,5< tramp3 fan1 magnet'],
  ['factory', 'start@1,0 magnet@0,3 rocket@0,5 domino:r@6,5 lift@6,0 fan@11,4< belt@3,5 cup@10,7',
    'rocket@0,5 ramp1 curve1 bell1 fan1 magnet', 'domino:r@6,5 ramp1 tramp3 bell1 fan1 magnet funnel'],
];
