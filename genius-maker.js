/*
 * genius-maker.js — ✏️ make your own worm puzzle (part of 🧠 Worm Genius, genius.js).
 *
 *   drag over empty squares    draws a worm (its head is where the finger ends up); its hole comes with it
 *   drag a worm                it crawls, just as in the game
 *   drag a hole, swirl, gate   moves it
 *   tap a hole                 puts a lid on, one higher each tap; tap a worm: turn it round or take it away
 *   🗺️ Shape, 🧱 Squares       another board, or tap squares on and off
 *   🪄 Magic                    keeps changing little things as long as the puzzle gets harder (or makes a whole new one)
 *
 * After every change worms-rate.js works out in the background whether it can be solved and how hard it is, with the
 * same yardstick the levels were chosen with: a puzzle that says Expert is as hard as the ones in Expert.
 */
import { boardPicture, pictureOf, pointOn, squareAt, liveBoard, LOOKS } from './worms-board.js';
import { fromText, toText, around, LONGEST } from './worms-rules.js';
import { solveSoon } from './worms-solve.js';
import { rateSoon, heat } from './worms-rate.js';
import { boardMaker, freeSquares } from './worms-make.js';
import { SHAPES, STARTERS } from './worms-shapes.js';

const MOST_WORMS = 8;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const FIRST = ['Wiggly', 'Tricky', 'Sneaky', 'Super', 'Twisty', 'Giggly', 'Mega', 'Secret', 'Silly', 'Rainbow', 'Magic', 'Dizzy'];
const LAST = ['Maze', 'Tangle', 'Garden', 'Puzzle', 'Castle', 'Party', 'Jungle', 'Knot', 'Tunnel', 'Noodle', 'Jam', 'Mountain'];
const newName = () => `${pick(FIRST)} ${pick(LAST)}`;
const ground = (name) => fromText(`${SHAPES[name]}~~~~`);
/** How hot a puzzle is (heat, 0 to 6) in words and in peppers. */
export const HOT = ['Too easy', 'Easy', 'Hard', 'Harder', 'Expert', 'Genius!', 'Impossible?!'];
export const peppers = (n) => (n > 5 ? '🔥🔥🔥' : '🌶️'.repeat(n) || '🥱');

/** Fills main with the maker. done(puzzle) gets { name, code, par }, or nothing when it's closed. Returns a stop function. */
export function makerScreen(k, main, { lv: old = null, done }) {
  const { say, chime, esc } = k, look = LOOKS.mint;
  let lv = old ? fromText(old.code) : ground('Big Box'), name = old?.name || newName();
  let mode = 'draw', on = -1, past = [], answer = null, stopCheck = null, wait = 0, busy = false, board = null, stopped = false;

  main.innerHTML = `<div class="wg-play">
      <div class="wm-board" data-board></div>
      <aside class="wg-side wk">
        <div class="wk-name"><input data-name maxlength="24" value="${esc(name)}" aria-label="The puzzle’s name" autocomplete="off"><button class="icon-btn small" data-dice aria-label="Another name">🎲</button></div>
        <div class="wk-meter" data-meter role="status"></div>
        <div class="wk-tools" data-tools></div>
        <div class="wg-btns"><button class="btn go" data-try>▶️ Try it</button><button class="btn" data-save>💾 Save</button><button class="btn ghost" data-close>✖️ Close</button></div>
      </aside>
    </div>`;
  const $ = (q) => main.querySelector(q), box = $('[data-board]');

  /* ---------- drawing ---------- */
  let sketch = null; // the squares of a worm being drawn
  function paint() {
    const color = lv.worms.length < 10 ? nextColor() : 0;
    box.innerHTML = boardPicture(sketch?.length ? { ...lv, worms: [...lv.worms, { color, cells: sketch.slice().reverse() }] } : lv, look, { on });
    const none = !lv.worms.length;
    $('[data-tools]').innerHTML =
      on >= 0
        ? `<button class="btn ghost small" data-turn>🔄 Turn it round</button><button class="btn ghost small" data-bin>🗑️ Take it away</button><button class="btn ghost small" data-off>👌 OK</button>`
        : `<button class="btn ghost small" data-shape>🗺️ Shape</button><button class="btn ghost small${mode === 'squares' ? ' on' : ''}" data-squares>🧱 Squares</button><button class="btn ghost small${lv.tunnels.length ? ' on' : ''}" data-tunnel>🌀 Tunnel</button><button class="btn ghost small${lv.gate ? ' on' : ''}" data-gate>🚧 Gate</button><button class="btn ghost small" data-magic>${none ? '🪄 Surprise me' : '🪄 Harder!'}</button><button class="btn ghost small" data-undo ${past.length ? '' : 'disabled'}>↩️ Undo</button>`;
  }
  function meter() {
    const m = $('[data-meter]');
    if (busy) m.innerHTML = '<b>🪄</b><span>Abracadabra…</span>';
    else if (mode === 'squares') m.innerHTML = '<b>🧱</b><span>Tap squares to take them away or put them back.</span>';
    else if (!lv.worms.length) m.innerHTML = '<b>👆</b><span>Draw a worm with your finger!</span>';
    else if (answer === 'wait') m.innerHTML = '<b>🤔</b><span>Can it be solved?</span>';
    else if (!answer) m.innerHTML = '<b>🤯</b><span>Too much of a tangle for me. Take something away.</span>';
    else if (answer.stuck) m.innerHTML = '<b>🙈</b><span>Nobody can solve this yet. Move something!</span>';
    else {
      const n = heat(answer);
      m.innerHTML = `<b>${peppers(n)}</b><span>${HOT[n]}${n ? '' : ': they can all go straight home'}<small>${answer.moves} moves at least</small></span>`;
    }
    $('[data-try]').disabled = $('[data-save]').disabled = busy || !answer?.plan;
  }

  /* ---------- changing ---------- */
  const nextColor = () => [0, 1, 3, 2, 5, 4, 6, 7, 8, 9].find((c) => !lv.worms.some((v) => v.color === c));
  const remember = () => past.push(toText(lv)) > 60 && past.shift();
  function check(soon = 200) {
    stopCheck?.();
    clearTimeout(wait);
    answer = 'wait';
    meter();
    if (!lv.worms.length || busy) return;
    wait = setTimeout(() => {
      const got = (s) => {
        answer = s;
        if (!stopped) meter();
      };
      stopCheck = rateSoon(lv, { cap: 6000, ms: 2500 }, (s) => (s ? got(s) : (stopCheck = solveSoon(lv, { cap: 40000, ms: 5000 }, got))));
    }, soon);
  }
  function changed() {
    paint();
    check();
  }
  // Something has to give when the ground under it goes: worms with no square or no hole left are taken away.
  function tidy() {
    const ok = (c) => lv.floor[c];
    lv.tunnels = lv.tunnels.filter((t) => t.every(ok));
    if (lv.gate && !(ok(lv.gate.button) && ok(lv.gate.door))) lv.gate = null;
    lv.worms = lv.worms.filter((v) => v.cells.every(ok) && lv.holes.some((o) => o.color === v.color && ok(o.cell)));
    lv.holes = lv.holes.filter((o) => lv.worms.some((v) => v.color === o.color));
    for (const o of lv.holes) o.lid = Math.min(o.lid, Math.max(0, lv.worms.length - 1));
  }
  function addWorm(cells) {
    if (lv.worms.length >= MOST_WORMS) return say('That’s enough worms!');
    const color = nextColor(), free = freeSquares(lv).filter((c) => !cells.includes(c));
    if (!free.length) return say('There’s no room left for its hole!');
    remember();
    lv.worms.push({ color, cells });
    // Its hole starts somewhere far from its head.
    const far = (c) => Math.abs((c % lv.w) - (cells[0] % lv.w)) + Math.abs(Math.floor(c / lv.w) - Math.floor(cells[0] / lv.w)) + Math.random() * 2;
    lv.holes.push({ color, cell: free.map((c) => [far(c), c]).sort((a, b) => b[0] - a[0])[0][1], lid: 0 });
    chime([523.25, 659.25]);
  }

  /* ---------- the finger ---------- */
  let drag = null; // { what: 'worm' | 'thing' | 'new' | 'squares', … }
  const things = () => [
    ...lv.holes.map((o) => ({ cell: o.cell, hole: o, put: (c) => (o.cell = c) })),
    ...lv.tunnels.flatMap((t) => [0, 1].map((s) => ({ cell: t[s], put: (c) => (t[s] = c) }))),
    ...(lv.gate ? ['button', 'door'].map((s) => ({ cell: lv.gate[s], put: (c) => (lv.gate[s] = c) })) : []),
  ];
  const at = (e) => squareAt(pointOn(box.firstElementChild, lv, e), lv);
  box.onpointerdown = (e) => {
    if (busy || drag || board) return;
    const c = at(e);
    if (c < 0) return;
    e.preventDefault();
    try {
      box.setPointerCapture(e.pointerId);
    } catch {}
    const base = { id: e.pointerId, from: c, at: c, was: toText(lv), moved: false };
    if (mode === 'squares') {
      if (lv.floor[c] && lv.floor.filter(Boolean).length <= 4) return;
      drag = { ...base, what: 'squares', put: !lv.floor[c] };
      return squares(c);
    }
    const i = lv.worms.findIndex((v) => v.cells.includes(c)), thing = things().find((t) => t.cell === c);
    if (i >= 0) drag = { ...base, what: 'worm', i };
    else if (thing) drag = { ...base, what: 'thing', thing };
    else if (lv.floor[c]) {
      on = -1;
      sketch = [c];
      drag = { ...base, what: 'new' };
      paint();
    }
  };
  function squares(c) {
    if (lv.floor[c] === drag.put) return;
    lv.floor[c] = drag.put;
    drag.moved = true;
    paint();
  }
  box.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const c = at(e);
    if (c < 0 || c === drag.at) return;
    const free = freeSquares(lv);
    if (drag.what === 'squares') squares(c);
    else if (drag.what === 'thing') {
      if (free.includes(c)) drag.thing.put(c), (drag.moved = true), paint();
    } else if (drag.what === 'new') {
      if (sketch.at(-2) === c) sketch.pop();
      else if (sketch.length < LONGEST && !sketch.includes(c) && free.includes(c) && around(sketch.at(-1), lv.w, lv.h).includes(c)) sketch.push(c);
      else return;
      paint();
    } else {
      const v = lv.worms[drag.i];
      if (!around(v.cells[0], lv.w, lv.h).includes(c) || (!free.includes(c) && c !== v.cells.at(-1))) return (drag.at = c);
      v.cells = [c, ...v.cells.slice(0, -1)];
      drag.moved = true;
      paint();
    }
    drag.at = c;
  };
  box.onpointerup = box.onpointercancel = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.what === 'new') {
      const cells = sketch.slice().reverse();
      sketch = null;
      if (cells.length > 1) addWorm(cells);
      else if (!lv.worms.length) say('Hold your finger down and draw a worm!');
      return changed();
    }
    if (d.moved) past.push(d.was);
    if (d.what === 'squares') tidy();
    else if (!d.moved && d.what === 'worm') {
      on = on === d.i ? -1 : d.i;
      return paint();
    } else if (!d.moved && d.thing?.hole) {
      if (lv.worms.length < 2) return say('A lid needs at least two worms.');
      past.push(d.was);
      d.thing.hole.lid = (d.thing.hole.lid + 1) % lv.worms.length;
      if (d.thing.hole.lid) say(`This lid opens when ${d.thing.hole.lid === 1 ? 'one worm is' : `${d.thing.hole.lid} worms are`} home.`);
    } else if (!d.moved) return;
    changed();
  };

  /* ---------- magic: keep any little change that takes more detours ---------- */
  function magic() {
    const empty = !lv.worms.length;
    remember();
    busy = true;
    on = -1;
    stopCheck?.();
    // A gate makes for many more positions to look at, so a new board with one starts out smaller.
    const gate = !!lv.gate, make = boardMaker(Math.random, { ...(empty && gate ? { count: 3, len: [3, 4] } : { len: [3, 6] }), lid: lv.holes.some((o) => o.lid), tunnel: !!lv.tunnels.length, gate });
    const t0 = Date.now(), base = answer?.plan ? answer.parks : -1, goal = Math.max(3, base + 3), count = lv.worms.length;
    // at: the board being changed. lv only follows when it's really harder.
    let at = empty ? null : lv, score = base, feel = answer?.feel ?? 0, since = t0;
    const finish = () => {
      busy = false;
      if (stopped) return;
      if (score <= base) say(empty ? 'Oh no, the magic didn’t work. Try again!' : 'This one is as tricky as I can make it!');
      else {
        chime([659.25, 783.99, 1046.5]);
        if (count && lv.worms.length > count) say(lv.worms.length === count + 1 ? 'One more worm!' : 'More worms!');
      }
      changed();
    };
    const next = () => {
      if (stopped) return;
      const now = Date.now();
      if (score >= goal || now - t0 > (at ? 7000 : 15000)) return finish();
      // Not getting anywhere? Another worm makes for more tangles, if there's room.
      const more = at && now - since > 1500 ? make.grow(at) : null, c = more || (at ? make.change(at) : make.start(lv));
      if (!c) return void (wait = setTimeout(next, 0));
      stopCheck = solveSoon(c, { cap: gate ? 6000 : 2500, ms: 500 }, (s) => {
        if (!s?.plan || s.parks < score) return next();
        if (more) since = Date.now();
        if (s.parks === score) return (at = c), next();
        // More detours. Does it feel harder too? (With too many positions to tell, it probably does.)
        stopCheck = rateSoon(c, { cap: 4000, tries: 60, ms: 700 }, (f) => {
          const felt = f?.feel ?? feel;
          if (felt >= feel - 0.2) {
            at = lv = c;
            score = s.parks;
            feel = felt;
            since = Date.now();
            paint();
          }
          next();
        });
      });
    };
    paint();
    meter();
    say(empty ? 'Abracadabra! A new puzzle!' : 'Abracadabra! Harder!');
    next();
  }

  /* ---------- the buttons ---------- */
  function shapes() {
    const pop = document.createElement('div');
    pop.className = 'wg-win';
    pop.innerHTML = `<div class="wg-card wide"><h2>Pick a shape</h2><div class="wg-grid">${STARTERS.map((n) => `<button class="wg-lv named" data-pick="${n}"><span class="wg-lv-pic">${pictureOf(ground(n), look)}</span><span class="wg-lv-no">${n}</span></button>`).join('')}</div><button class="btn ghost" data-no>✖️ Close</button></div>`;
    $('.wg-play').append(pop);
    pop.onclick = (e) => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.pick) {
        remember();
        lv = ground(b.dataset.pick);
        on = -1;
        mode = 'draw';
        changed();
      }
      pop.remove();
    };
  }
  function tryIt() {
    const code = toText(lv);
    stopCheck?.();
    main.querySelector('.wg-side').hidden = true;
    const bar = document.createElement('aside');
    bar.className = 'wg-side';
    bar.innerHTML = `<div class="wg-title"><b>▶️ Trying it</b><span>${esc(name)}</span></div><div class="wg-btns"><button class="btn big" data-tundo>↩️ Undo</button><button class="btn ghost" data-tagain>🔄 Start over</button><button class="btn ghost" data-tback>✏️ Back to making</button></div>`;
    $('.wg-play').append(bar);
    const begin = () => {
      board?.stop();
      board = liveBoard(k, box, fromText(code), { look, done: () => (k.celebrate('🪱', 14), say('It works! Save it, or make it harder.'), back()) });
    };
    const back = () => {
      board?.stop();
      board = null;
      bar.remove();
      main.querySelector('.wg-side').hidden = false;
      changed();
    };
    bar.onclick = (e) => {
      e.stopPropagation();
      const d = e.target.closest('button')?.dataset || {};
      if ('tundo' in d) board.undo();
      else if ('tagain' in d) board.restart();
      else if ('tback' in d) back();
    };
    begin();
  }
  $('[data-name]').oninput = (e) => (name = e.target.value);
  main.onclick = (e) => {
    const d = e.target.closest('button')?.dataset;
    if (!d || busy) return;
    if ('dice' in d) $('[data-name]').value = name = newName();
    else if ('shape' in d) shapes();
    else if ('squares' in d) (mode = mode === 'squares' ? 'draw' : 'squares'), paint(), meter();
    else if ('tunnel' in d || 'gate' in d) {
      const what = 'tunnel' in d ? 'tunnels' : 'gate', has = what === 'tunnels' ? lv.tunnels.length : lv.gate, free = freeSquares(lv).sort(() => Math.random() - 0.5);
      if (!has && free.length < 2) return say('There’s no room left!');
      remember();
      if (what === 'tunnels') lv.tunnels = has ? [] : [[free[0], free[1]]];
      else lv.gate = has ? null : { button: free[0], door: free[1] };
      if (!has) say(what === 'tunnels' ? 'Drag the swirls where you want them. Worms go in one and come out of the other.' : 'The gate is only open while a worm lies on the yellow button. Drag them where you want them.');
      changed();
    } else if ('undo' in d && past.length) (lv = fromText(past.pop())), (on = -1), changed();
    else if ('turn' in d) remember(), lv.worms[on].cells.reverse(), changed();
    else if ('bin' in d) {
      remember();
      const [v] = lv.worms.splice(on, 1);
      lv.holes = lv.holes.filter((o) => o.color !== v.color);
      on = -1;
      tidy();
      changed();
    } else if ('off' in d) (on = -1), paint();
    else if ('magic' in d) magic();
    else if ('try' in d) tryIt();
    else if ('close' in d) done();
    else if ('save' in d && answer?.plan) done({ name: name.trim() || newName(), code: toText(lv), par: answer.moves, hot: heat(answer) });
  };

  paint();
  check(0);
  say(old ? 'Change anything you like!' : 'Make a puzzle! Draw a worm with your finger.');
  return () => {
    stopped = true;
    clearTimeout(wait);
    stopCheck?.();
    board?.stop();
  };
}
