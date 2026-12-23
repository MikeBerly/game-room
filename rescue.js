/*
 * rescue.js — 🚒 Rescue Team: a game for two. One player rolls the ball; the other is the helper, who presses big
 * coloured buttons to raise bridges, open gates and send lifts up. Neither can get through alone. Pick up the
 * friends along the way and bring them home, then swap jobs. Nothing is timed, and a bridge never drops while
 * the ball is on it.
 *
 *   On one iPad      (Play menu) the helper's buttons are along the edge of the same screen
 *   On two iPads     (Play together) each has their own screen; the helper watches the ball roll
 *
 * The track, the ball and the drawing are Roll Along's (roll.js, opts.rescue); tracks are in rescue-tracks.js.
 *
 * Shared record `rescueparty`: { driver: kidId, track: id, runId, startAt, helpers: { kidId: runId }, sw: { [button]: on },
 *   pos: { x, y, z, f, c: checkpoint, g: friends found, s }, over: friends brought home (once finished) }
 * Only the driver writes pos and over; only helpers write sw.
 * Saved (device, backed up by progress.js): rescue.{playerId} = { [trackId]: 1 + friends }
 */
import { RESCUES } from './rescue-tracks.js';
import { SWITCH_COLORS } from './roll-tracks.js';

const KIND = { bridge: ['🌉', 'Bridge'], gate: ['🚧', 'Gate'], lift: ['🛗', 'Lift'], ferry: ['🚡', 'Ferry'], swap: ['🔀', 'Swap'] };
const ON = { bridge: ['Bridge up!', 'Bridge down.'], gate: ['Gate open!', 'Gate shut.'], lift: ['Going up!', 'Going down.'], ferry: ['Off we go!', 'Coming back.'], swap: ['Swap!', 'Swap!'] };
const REC = 'rescueparty', SEND = 600, LAG = 850, OLD = 15 * 60000;
const color = (id) => SWITCH_COLORS[Number(id.slice(1)) % SWITCH_COLORS.length];

/** What the switches really are: what the helper wants, but a bridge stays up while the ball is on it. */
export function applySwitches(run, want) {
  const b = run.ball, next = { ...want };
  for (const p of run.track.movers) {
    const id = p.m.sw;
    if (!id || p.m.solid || !!run.sw[id] === !!want[id] || b.falling || p.u < 0.5) continue;
    if (b.x > p.box[0] - 0.7 && b.x < p.box[2] + 0.7 && b.y > p.box[1] - 0.7 && b.y < p.box[3] + 0.7) next[id] = !!run.sw[id];
  }
  run.sw = next;
}

export function rescueGame(k) {
  const { roll, live, device, esc, say, chime, celebrate, others, backHref } = k;

  return function rescue(kid, { party = false } = {}) {
    const KEY = `rescue.${kid.id}`;
    const got = () => device.get(KEY) || {};
    const team = party ? others(kid) : [];
    const person = (id) => [kid, ...team].find((p) => p.id === id);
    let api, root, ui, panel, bar;
    let rec = {}, runId = null, want = {}, phase = 'menu', def = null, seq = 0, sentAt = 0, toldAt = 0, sentKey = '', samples = [], path = [], shown = '', told = new Set();
    const driving = () => !party || rec.driver === kid.id;
    const helpersHere = () => Object.entries(rec.helpers || {}).filter(([id, r]) => r === runId && id !== kid.id && person(id)).map(([id]) => id);
    const send = (f) => live.update(REC, f).catch((e) => console.warn('Rescue Team', e));

    /* ---------- the screens ---------- */
    const friendsRow = (t) => t.friends.map(([em], i) => `<span class="${i < (got()[t.id] || 1) - 1 ? '' : 'off'}">${em}</span>`).join('');
    const upNext = () => RESCUES.find((t) => !got()[t.id]) || RESCUES[0];
    function menu() {
      phase = 'menu';
      api.setState('lobby');
      shown = '';
      bar.innerHTML = '';
      const up = upNext(), saved = Object.values(got()).reduce((n, v) => n + v - 1, 0), drv = person(rec.driver) || kid;
      const jobs = party
        ? `<p class="rs-ask">Who is rolling the ball?</p><div class="rs-jobs">${[kid, ...team].map((p) => `<button class="rs-job${p.id === drv.id ? ' on' : ''}" data-driver="${esc(p.id)}" style="--kid:${esc(p.color)}">
            <span>${esc(p.avatar)}</span><b>${esc(p.name)}</b><small>${p.id === drv.id ? '🟠 Rolls the ball' : '🎛️ Presses the buttons'}</small></button>`).join('')}</div>`
        : '<p class="rs-ask">🟠 One rolls the ball. 🎛️ One presses the buttons.</p>';
      panel.innerHTML = `<div class="roll-panel"><a class="roll-round roll-back" href="${backHref(kid, party)}" aria-label="Back">‹</a>
        <h2>🚒 Rescue Team</h2>${jobs}
        <button class="roll-go" data-track="${up.id}"><span>${up.em}</span><span><b>▶ Play</b><small>${esc(up.name)}</small></span></button>
        ${saved ? `<p class="rs-count">You have rescued <b>${saved}</b> of ${RESCUES.length * 3} friends</p>` : ''}
        <div class="roll-tracks">${RESCUES.map((t) => `<button class="roll-track" data-track="${t.id}"><span class="roll-em" style="background:${t.tint}">${t.em}</span>
          <span><b>${esc(t.name)}</b><small class="rs-friends">${friendsRow(t)}</small></span><span class="roll-best">${got()[t.id] ? '✅' : ''}</span></button>`).join('')}</div></div>`;
      panel.classList.remove('hidden');
    }
    function endScreen(n) {
      phase = 'end';
      bar.innerHTML = '';
      shown = '';
      const i = RESCUES.indexOf(def), next = RESCUES[(i + 1) % RESCUES.length], after = party ? person(helpersHere()[0]) || person([kid, ...team].find((p) => p.id !== rec.driver)?.id) : null;
      panel.innerHTML = `<div class="roll-panel"><h2>Home safe! 🎉</h2><div class="rs-home">${def.friends.map(([em], j) => `<span class="${n[j] ? '' : 'off'}">${em}</span>`).join('')}</div>
        <p class="rs-ask">${n.every(Boolean) ? 'You rescued everyone!' : 'Can you find the others next time?'}</p>
        <p class="rs-swap">🔁 Swap jobs!${after ? ` ${esc(after.avatar)} ${esc(after.name)} rolls next.` : ''}</p>
        <div class="roll-row"><button class="roll-big ghost" data-track="${def.id}" data-swap>↺ Again</button><button class="roll-big" data-track="${next.id}" data-swap>${next.em} Next ➜</button><button class="roll-big ghost" data-tracks>Tracks</button></div></div>`;
      setTimeout(() => phase === 'end' && panel.classList.remove('hidden'), 1200);
    }

    /* ---------- starting and finishing ---------- */
    function choose(id, swap) {
      api.audio();
      if (!party) return begin(id);
      const ids = [kid, ...team].map((p) => p.id), now = person(rec.driver)?.id || kid.id;
      const driver = swap && ids.length > 1 ? helpersHere()[0] || ids[(ids.indexOf(now) + 1) % ids.length] : now;
      live.reset(REC, { driver: rec.driver === kid.id && swap && driver === kid.id ? ids.find((x) => x !== kid.id) || kid.id : driver, track: id, runId: `${Date.now()}-${kid.id}`, startAt: Date.now() }).catch((e) => console.warn(e));
    }
    // the helper tells the driver they're here (again, if it got lost)
    function signIn() {
      toldAt = Date.now();
      send({ helpers: { [kid.id]: runId } });
    }
    function begin(id) {
      def = RESCUES.find((t) => t.id === id) || RESCUES[0];
      phase = 'play';
      want = {}; samples = []; path = []; seq = 0; sentKey = ''; shown = ''; told = new Set();
      panel.classList.add('hidden');
      api.begin(def, driving());
      if (party && !driving()) {
        signIn();
        say(`You are the helper! Press the buttons to help ${person(rec.driver)?.name || 'your friend'}.`);
      } else say(party ? 'You roll the ball! Your helper opens the way.' : 'One rolls, one presses the buttons. Rescue the friends!');
    }
    function finished(found) {
      const n = found.filter(Boolean).length;
      k.won?.();
      device.set(KEY, { ...got(), [def.id]: Math.max(got()[def.id] || 0, 1 + n) });
      celebrate(def.em, 30);
      say(n === 3 ? 'Home safe! You rescued everyone!' : 'Home safe! Great team!');
      endScreen(found);
    }

    /* ---------- the helper's buttons: the ones near the ball, in the colours of what they move ---------- */
    function paintBar(run) {
      const mine = !driving() || !helpersHere().length, b = run.ball;
      const list = phase === 'play' && mine ? def.ctl.filter((c) => c.y > b.y - 7 && c.y < b.y + 21).slice(0, 3) : [];
      const key = list.map((c) => c.id + (want[c.id] ? 1 : 0)).join() + mine + helpersHere().length;
      if (key === shown) return;
      shown = key;
      const waiting = party && driving() && mine && team.length ? '<small class="rs-wait">Waiting for your helper. You can press these!</small>' : '';
      bar.innerHTML = waiting + list.map((c) => `<button class="rs-btn${want[c.id] ? ' on' : ''}" data-sw="${c.id}" style="--c:${color(c.id)}"><span>${KIND[c.kind][0]}</span><b>${KIND[c.kind][1]}</b></button>`).join('');
    }
    function press(id) {
      const c = def.ctl.find((q) => q.id === id);
      want[id] = !want[id];
      chime(want[id] ? [523.25, 783.99] : [587.33, 392]);
      say(ON[c.kind][want[id] ? 0 : 1]);
      if (party) send({ sw: { [id]: want[id] } });
    }

    /* ---------- every frame (called by roll.js before it moves the ball) ---------- */
    function tick(run) {
      if (phase !== 'play') return;
      applySwitches(run, want);
      const b = run.ball;
      if (driving()) {
        if (party && Date.now() - sentAt > (live.pace?.() === 'slow' ? 1500 : SEND)) share(run);
      } else watchBall(run);
      if (!b.falling) {
        const l = path[path.length - 1];
        if (!l || Math.hypot(l.x - b.x, l.y - b.y) > 0.25) path.push({ x: b.x, y: b.y, z: b.z });
        if (l && Math.hypot(l.x - b.x, l.y - b.y) > 5) path = []; // back to a checkpoint, or through a magic door
        if (path.length > 40) path.shift();
      }
      paintBar(run);
    }
    const r1 = (v) => Math.round(v * 10) / 10;
    function share(run) {
      const b = run.ball, p = { x: r1(b.x), y: r1(b.y), z: r1(b.z), f: b.falling ? 1 : 0, c: run.checkAt, g: run.gems.map((g) => (g ? 1 : 0)).join('') }, key = JSON.stringify(p);
      sentAt = Date.now();
      if (key === sentKey) return; // sitting still: nothing to say
      sentKey = key;
      send({ pos: { ...p, s: ++seq } });
    }
    function watchBall(run) {
      const b = run.ball, t = performance.now() - LAG, i = samples.findLastIndex((s) => s.at <= t), a = samples[Math.max(0, i)], z = samples[i + 1];
      if (!a) return;
      const u = i >= 0 && z ? (t - a.at) / (z.at - a.at || 1) : 0, far = z && Math.hypot(z.x - a.x, z.y - a.y) > 9, L = (q) => (z && !far ? a[q] + (z[q] - a[q]) * u : a[q]);
      const [x, y] = [L('x'), L('y')];
      Object.assign(b, { mx: (x - b.x) / 3, my: (y - b.y) / 3, x, y, z: L('z'), gz: L('z') - 0.5, falling: !!a.f, fallT: a.f ? 0.4 : 0, air: false });
      run.checkAt = a.c || 0;
      [...(a.g || '')].forEach((g, j) => { if (g === '1' && !run.gems[j]) { run.gems[j] = true; event('gem', run); } });
    }
    function event(name, run) {
      if (name === 'gem') {
        const j = run.gems.findIndex((g, i) => g && !told.has(i));
        if (j < 0) return;
        told.add(j);
        const n = run.gems.filter(Boolean).length;
        api.sparkle('#ffd23f');
        chime([659.25, 783.99, 1046.5]);
        say(`You rescued ${def.friends[j][1]}! ${n === 3 ? 'That is everyone!' : `${3 - n} to go.`}`);
      }
      if (name === 'finish') {
        const found = [...run.gems];
        if (party) { share(run); send({ over: found.map((g) => (g ? 1 : 0)).join('') }); }
        finished(found);
      }
    }
    // the rescued friends roll along behind, and home is at the end
    function things(run, draw) {
      if (!def) return [];
      const out = def.gems.flatMap((g, i) => (run.gems[i] ? [] : [{ y: g[1], draw: () => draw(def.friends[i][0], g[0], g[1], run.track.gemZ[i] + 0.9, 1.3, i, true) }]));
      run.gems.map((g, i) => (g ? i : -1)).filter((i) => i >= 0).forEach((i, n) => {
        const p = path[path.length - 1 - (n + 1) * 5];
        if (p) out.push({ y: p.y, draw: () => draw(def.friends[i][0], p.x, p.y, p.z + 0.1, 0.85, i, true) });
      });
      const [hx, hy] = [def.route.at(-1).x, def.finish + 3.6];
      out.push({ y: hy, draw: () => draw('🏡', hx, hy, run.track.gz(hx, hy) + 1.3, 2.6, 0, true) });
      return out;
    }

    /* ---------- setting up ---------- */
    function mount(a, el) {
      api = a;
      root = el;
      ui = document.createElement('div');
      ui.innerHTML = '<div class="rs-bar"></div><div class="roll-screen rs-screen"></div>';
      [bar, panel] = ui.children;
      root.append(bar, panel);
      // buttons work the moment a finger touches them, even while the other player's finger is on the ball
      bar.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-sw]'); if (b) { e.preventDefault(); api.audio(); press(b.dataset.sw); } });
      panel.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        api.audio();
        if (b.dataset.track) choose(b.dataset.track, 'swap' in b.dataset);
        else if (b.dataset.driver) { send({ driver: b.dataset.driver }); say(`${person(b.dataset.driver).name} rolls the ball!`); }
        else toMenu();
      });
      menu();
      if (party) {
        const stop = live.watch(REC, onRecord, (e) => console.warn('Rescue Team', e));
        k.onCleanup(() => {
          stop?.();
          if (runId && rec.runId === runId) send(driving() ? { runId: null } : { helpers: { [kid.id]: null } });
        });
      }
      say(party ? 'Rescue Team! Who is rolling the ball?' : 'Rescue Team! Play it with a friend.');
    }
    function toMenu() {
      if (party && rec.runId) send({ runId: null });
      runId = null;
      menu();
    }
    function onRecord(r) {
      const old = rec;
      rec = r || {};
      if (rec.runId && rec.runId !== runId && Date.now() - rec.startAt < OLD && rec.over == null) {
        runId = rec.runId;
        begin(rec.track);
      } else if (!rec.runId && runId) { runId = null; return menu(); }
      else if (phase === 'menu' && old.driver !== rec.driver) menu();
      if (phase !== 'play' || rec.runId !== runId) return;
      want = { ...want, ...rec.sw };
      if (!driving() && rec.helpers?.[kid.id] !== runId && Date.now() - toldAt > 1000) signIn();
      if (!driving() && rec.pos && rec.pos.s !== samples.at(-1)?.s) {
        // after a rest, start sliding from where the ball was a moment ago
        const now = performance.now(), l = samples.at(-1);
        if (l && now - l.at > 1500) samples.push({ ...l, at: now - SEND });
        samples.push({ ...rec.pos, at: now });
        if (samples.length > 10) samples.shift();
      }
      if (!driving() && rec.over != null) finished([...rec.over].map((c) => c === '1'));
    }
    const hud = ($, run) => { $('gems').textContent = def ? def.friends.map(([em], i) => (run.gems[i] ? em : '❔')).join(' ') : ''; };
    roll(kid, { rescue: { driver: () => (party ? rec.driver || kid.id : kid.id), first: RESCUES[0], mount, tick, event, things, hud, toMenu }, backHref: backHref(kid, party) });
  };
}
