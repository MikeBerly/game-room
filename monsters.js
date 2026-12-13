/*
 * monsters.js — 👾 Monster Maker.
 *
 *   Make a monster   (game/monsters)     pick a body, colour, eyes, mouth, top, arms, feet and an extra
 *   Monster Zoo      (game/monsters)     everyone's monsters, wiggling; tap one to hear it
 *   Monster swap     (together/monsters) friends take turns adding one part each, at any time
 *
 * Live records (through store.live, like every other game):
 *   monsterzoo            { [id]: { p: parts, n: name, by: [kidIds], at } or null }
 *   monstergames          { [gid]: { players, turn, done, at } }        (for lobbies and "your turn" badges)
 *   monster-{gid}         { id, players, turn, step, parts, done, name, last, at }
 */

const COLORS = ['#a78bfa', '#f472b6', '#34d399', '#60a5fa', '#fbbf24', '#fb923c', '#f87171', '#2dd4bf', '#a3e635', '#94a3b8'];
export const PARTS = [
  { id: 'body', emoji: '🫧', name: 'Body', n: 6 },
  { id: 'color', emoji: '🎨', name: 'Colour', n: COLORS.length },
  { id: 'eyes', emoji: '👀', name: 'Eyes', n: 8 },
  { id: 'mouth', emoji: '👄', name: 'Mouth', n: 8 },
  { id: 'top', emoji: '🦄', name: 'On top', word: 'top', n: 8 },
  { id: 'arms', emoji: '💪', name: 'Arms', n: 6 },
  { id: 'feet', emoji: '🦶', name: 'Feet', n: 5 },
  { id: 'extra', emoji: '🎩', name: 'Extra', word: 'extra thing', n: 8 },
];
const STEP_SAY = {
  body: 'Pick a body!', color: 'Pick a colour!', eyes: 'Pick some eyes!', mouth: 'Pick a mouth!',
  top: 'What goes on top?', arms: 'Pick some arms!', feet: 'Pick some feet!', extra: 'Add something extra!',
};

/* ---------- drawing a monster ---------- */
// Where the top of each body is (the face is placed from here).
const TOP_Y = [42, 55, 37, 60, 47, 72];
const BODY = [
  (a) => `<path ${a} d="M100 40 C150 40 170 90 165 140 C160 190 130 200 100 200 C70 200 40 190 35 140 C30 90 50 40 100 40Z"/>`,
  (a) => `<circle ${a} cx="100" cy="125" r="72"/>`,
  (a) => `<rect ${a} x="55" y="35" width="90" height="165" rx="45"/>`,
  (a) => `<rect ${a} x="38" y="58" width="124" height="140" rx="28"/>`,
  (a) => `<path ${a} d="M100 45 C130 45 140 80 140 100 C175 130 170 200 100 200 C30 200 25 130 60 100 C60 80 70 45 100 45Z"/>`,
  (a) => `<path ${a} d="M40 125 C40 50 160 50 160 125 L160 198 L140 182 L120 198 L100 182 L80 198 L60 182 L40 198Z"/>`,
];
const INK = '#2b2238';
const eye = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="2.5"/><circle class="pupil" cx="${x + r * 0.15}" cy="${y + r * 0.1}" r="${r * 0.45}" fill="${INK}"/>`;
const EYES = [
  (y) => eye(80, y, 14) + eye(120, y, 14),
  (y) => eye(100, y, 24),
  (y) => eye(72, y, 11) + eye(100, y - 6, 11) + eye(128, y, 11),
  (y) => eye(78, y, 17) + eye(122, y + 3, 10),
  (y) => `<path d="M68 ${y} q12 10 24 0 M108 ${y} q12 10 24 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
  (y) => `<text x="80" y="${y + 9}" font-size="26" text-anchor="middle">⭐</text><text x="120" y="${y + 9}" font-size="26" text-anchor="middle">⭐</text>`,
  (y) => eye(70, y, 8) + eye(92, y - 8, 9) + eye(116, y - 6, 8) + eye(134, y + 4, 7) + eye(100, y + 12, 7),
  (y) => `<text x="80" y="${y + 9}" font-size="26" text-anchor="middle">❤️</text><text x="120" y="${y + 9}" font-size="26" text-anchor="middle">❤️</text>`,
];
const MOUTHS = [
  (y) => `<path d="M78 ${y} q22 22 44 0" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`,
  (y) => `<ellipse cx="100" cy="${y + 6}" rx="22" ry="17" fill="${INK}"/><ellipse cx="100" cy="${y + 15}" rx="11" ry="7" fill="#fb7185"/>`,
  (y) => `<path d="M74 ${y} q26 16 52 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M84 ${y + 5} l5 11 l5 -9 M106 ${y + 4} l5 10 l5 -12" fill="#fff" stroke="${INK}" stroke-width="2"/>`,
  (y) => `<path d="M70 ${y} l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10" fill="#fff" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`,
  (y) => `<circle cx="100" cy="${y + 5}" r="11" fill="${INK}"/>`,
  (y) => `<path d="M78 ${y} q22 20 44 0" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/><path d="M92 ${y + 9} q8 20 16 0" fill="#fb7185" stroke="${INK}" stroke-width="2.5"/>`,
  (y) => `<rect x="74" y="${y - 6}" width="52" height="22" rx="10" fill="#fff" stroke="${INK}" stroke-width="3.5"/><path d="M87 ${y - 6} v22 M100 ${y - 6} v22 M113 ${y - 6} v22" stroke="${INK}" stroke-width="2"/>`,
  (y) => `<path d="M88 ${y} q6 8 12 0 q6 8 12 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
];
const TOPS = [
  () => '',
  (y, c) => `<path d="M66 ${y + 14} l-8 -36 l26 26Z M134 ${y + 14} l8 -36 l-26 26Z" fill="#fde68a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
  (y) => `<path d="M85 ${y + 4} q-10 -24 -20 -34 M115 ${y + 4} q10 -24 20 -34" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="65" cy="${y - 30}" r="8" fill="#facc15" stroke="${INK}" stroke-width="2.5"/><circle cx="135" cy="${y - 30}" r="8" fill="#facc15" stroke="${INK}" stroke-width="2.5"/>`,
  (y, c) => `<ellipse cx="78" cy="${y - 18}" rx="11" ry="30" fill="${c}" stroke="${INK}" stroke-width="3"/><ellipse cx="122" cy="${y - 18}" rx="11" ry="30" fill="${c}" stroke="${INK}" stroke-width="3"/><ellipse cx="78" cy="${y - 16}" rx="5" ry="20" fill="#fbcfe8"/><ellipse cx="122" cy="${y - 16}" rx="5" ry="20" fill="#fbcfe8"/>`,
  (y) => `<path d="M100 ${y + 4} q-14 -30 -4 -36 M100 ${y + 4} q2 -30 10 -38 M100 ${y + 4} q16 -22 22 -26" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  (y, c) => `<path d="M58 ${y + 26} l4 -42 l28 22Z M142 ${y + 26} l-4 -42 l-28 22Z" fill="${c}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
  (y) => `<path d="M90 ${y + 6} l10 -46 l10 46Z" fill="#fcd34d" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M93 ${y - 6} l14 -6 M95 ${y - 20} l10 -5" stroke="#f472b6" stroke-width="3"/>`,
  (y) => `<path d="M100 ${y + 4} v-20" stroke="#15803d" stroke-width="4"/><path d="M100 ${y - 14} q-24 -10 -26 -26 q20 0 26 26Z M100 ${y - 14} q22 -14 28 -24 q-22 -4 -28 24Z" fill="#4ade80" stroke="#15803d" stroke-width="2.5"/>`,
];
const ARMS = [
  () => '',
  (c) => `<path d="M45 130 l-26 -36 M155 130 l26 -36" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><circle cx="19" cy="94" r="8" fill="${c}" stroke="${INK}" stroke-width="3"/><circle cx="181" cy="94" r="8" fill="${c}" stroke="${INK}" stroke-width="3"/>`,
  (c) => `<path d="M42 130 q-30 10 -24 40 q4 14 14 6 M158 130 q30 10 24 40 q-4 14 -14 6" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round"/><path d="M42 130 q-30 10 -24 40 q4 14 14 6 M158 130 q30 10 24 40 q-4 14 -14 6" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" opacity=".5"/>`,
  () => `<path d="M42 128 l-24 4 M158 128 l24 4" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M18 132 l-10 -12 M18 132 l-12 6 M18 132 l-2 14 M182 132 l10 -12 M182 132 l12 6 M182 132 l2 14" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
  () => `<ellipse cx="28" cy="112" rx="26" ry="16" transform="rotate(-25 28 112)" fill="#e0f2fe" stroke="${INK}" stroke-width="3" opacity=".9"/><ellipse cx="172" cy="112" rx="26" ry="16" transform="rotate(25 172 112)" fill="#e0f2fe" stroke="${INK}" stroke-width="3" opacity=".9"/>`,
  (c) => `<path d="M44 140 q-20 0 -22 20 q-2 18 -16 18 M156 140 q20 0 22 20 q2 18 16 18 M44 120 q-24 -6 -30 -24 M156 120 q24 -6 30 -24" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`,
];
const FEET = [
  () => '',
  (c) => `<ellipse cx="76" cy="203" rx="20" ry="11" fill="${c}" stroke="${INK}" stroke-width="3"/><ellipse cx="124" cy="203" rx="20" ry="11" fill="${c}" stroke="${INK}" stroke-width="3"/>`,
  () => `<path d="M82 190 v24 M118 190 v24" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M70 214 h18 M112 214 h18" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`,
  () => `<circle cx="72" cy="204" r="13" fill="#475569" stroke="${INK}" stroke-width="3"/><circle cx="128" cy="204" r="13" fill="#475569" stroke="${INK}" stroke-width="3"/><circle cx="72" cy="204" r="4" fill="#e2e8f0"/><circle cx="128" cy="204" r="4" fill="#e2e8f0"/>`,
  (c) => `<path d="M70 192 q-6 16 -18 20 M100 196 v20 M130 192 q6 16 18 20" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/>`,
];
// Extras: drawn on the body (clipped to it) or on top of everything.
const EXTRAS = [
  () => ['', ''],
  () => [`<g fill="#fff" opacity=".4"><circle cx="60" cy="150" r="12"/><circle cx="140" cy="165" r="9"/><circle cx="125" cy="60" r="8"/><circle cx="70" cy="80" r="7"/><circle cx="105" cy="185" r="10"/></g>`, ''],
  () => [`<g stroke="#fff" stroke-width="10" opacity=".35" fill="none"><path d="M20 120 q80 20 160 0"/><path d="M20 150 q80 20 160 0"/><path d="M20 180 q80 20 160 0"/></g>`, ''],
  (y) => ['', `<path d="M78 ${y + 4} l22 -48 l22 48Z" fill="#60a5fa" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="100" cy="${y - 46}" r="7" fill="#facc15" stroke="${INK}" stroke-width="2"/><path d="M86 ${y - 14} l26 -6 M82 ${y - 2} l34 -8" stroke="#fde047" stroke-width="4"/>`],
  (y, m) => ['', `<path d="M100 ${m + 30} l-20 -10 v20Z M100 ${m + 30} l20 -10 v20Z" fill="#ef4444" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="100" cy="${m + 30}" r="5" fill="#ef4444" stroke="${INK}" stroke-width="2.5"/>`],
  (y, m, e) => ['', `<g fill="none" stroke="${INK}" stroke-width="4"><circle cx="80" cy="${e}" r="17"/><circle cx="120" cy="${e}" r="17"/><path d="M97 ${e} h6 M63 ${e} l-14 -4 M137 ${e} l14 -4"/></g>`],
  (y) => ['', `<path d="M72 ${y + 6} l-4 -30 l16 14 l16 -22 l16 22 l16 -14 l-4 30Z" fill="#facc15" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="100" cy="${y - 4}" r="4" fill="#ef4444"/>`],
  (y, m) => [`<ellipse cx="100" cy="${Math.min(165, m + 34)}" rx="38" ry="30" fill="#fff" opacity=".45"/>`, ''],
];

let clipN = 0;
/** The monster as an SVG. Parts not chosen yet are left out (no body yet: a dashed outline). */
export function monsterSVG(p = {}, cls = '') {
  const id = `mclip${++clipN}`;
  const b = p.body ?? -1;
  const color = COLORS[p.color ?? -1] || (b < 0 ? 'none' : '#e5e7eb');
  const topY = TOP_Y[b] ?? 42;
  const eyeY = topY + 48;
  const mouthY = eyeY + 42;
  const bodyEl = BODY[b] || BODY[0];
  const body = bodyEl(b < 0 ? `fill="#fff" stroke="#c4b5fd" stroke-width="4" stroke-dasharray="10 8"` : `fill="${color}" stroke="${INK}" stroke-width="4"`);
  const c = color === 'none' ? '#e5e7eb' : color;
  const [onBody, onTop] = p.extra != null ? EXTRAS[p.extra](topY, mouthY, eyeY) : ['', ''];
  return `<svg class="monster ${cls}" viewBox="-10 -20 220 250" xmlns="http://www.w3.org/2000/svg">
    <defs><clipPath id="${id}">${bodyEl('')}</clipPath></defs>
    ${b < 0 ? `<text x="100" y="140" font-size="60" text-anchor="middle" fill="#c4b5fd">?</text>` : ''}
    <g class="m-arms">${p.arms != null ? ARMS[p.arms](c) : ''}</g>
    ${p.feet != null ? FEET[p.feet](c) : ''}
    ${p.top != null ? TOPS[p.top](topY, c) : ''}
    ${body}
    ${b >= 0 ? `<g clip-path="url(#${id})">${onBody}</g>` : ''}
    ${p.eyes != null ? `<g class="m-eyes">${EYES[p.eyes](eyeY)}</g>` : ''}
    ${p.mouth != null ? MOUTHS[p.mouth](mouthY) : ''}
    ${onTop}
  </svg>`;
}

const SYL1 = ['Wob', 'Zib', 'Bloo', 'Gor', 'Fizz', 'Mun', 'Squi', 'Pog', 'Lum', 'Bop', 'Snor', 'Dib', 'Noo', 'Flump', 'Tib', 'Zor', 'Gloo', 'Wib'];
const SYL2 = ['ble', 'zle', 'go', 'bit', 'py', 'kin', 'dor', 'doodle', 'berry', 'muffin', 'snout', 'wump', 'zoo', 'pop', 'boo', 'gle'];
const rnd = (n) => Math.floor(Math.random() * n);
export const monsterName = () => SYL1[rnd(SYL1.length)] + SYL2[rnd(SYL2.length)];
export const randomMonster = () => Object.fromEntries(PARTS.map((pt) => [pt.id, rnd(pt.n)]));

export function monsterGames(k, { frame, partnersOf, soloLive }) {
  const { app, esc, uid, kidById, say, chime, celebrate, later, every, listen, onCleanup } = k;
  const L = k.live || soloLive;
  const ROBOT = { id: 'robot', name: 'Robot', avatar: '🤖', color: '#94a3b8' };
  const isRobot = (id) => id === ROBOT.id;
  const who = (id) => (isRobot(id) ? ROBOT : kidById(id));
  const fresh = (here, id) => here[id] && Date.now() - here[id] < k.PRESENCE_MS;

  // A monster's voice: a little tune worked out from its parts.
  function voice(p) {
    const base = 260 + (p.body || 0) * 40 + (p.mouth || 0) * 18;
    const shape = [[1, 1.25, 1.5], [1.5, 1.2, 1], [1, 1.5, 1, 1.5], [1, 0.8, 1.2], [1.2, 1.2, 1.6], [1, 1.33, 1.78, 2]][(p.eyes || 0) % 6];
    chime(shape.map((x) => base * x));
  }
  function wiggle(el) {
    el?.classList.remove('wiggle');
    void el?.offsetWidth;
    el?.classList.add('wiggle');
  }
  function saveToZoo(parts, name, by) {
    const id = uid();
    return L.update('monsterzoo', { [id]: { p: parts, n: name, by, at: Date.now() } });
  }
  const zooList = (zoo) =>
    Object.entries(zoo || {})
      .filter(([, m]) => m && m.p)
      .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))
      .slice(0, 60);
  const byHTML = (by) => (by || []).map((id) => esc(who(id)?.avatar || '')).join('');

  // Options for one part: each shows the whole monster with that choice, so it's easy to see.
  function optionsHTML(parts, step, chosen) {
    const pt = PARTS.find((x) => x.id === step);
    if (step === 'color')
      return `<div class="m-colors">${COLORS.map((c, i) => `<button class="m-color${chosen === i ? ' on' : ''}" data-mpick="${i}" style="background:${c}" aria-label="colour ${i + 1}"></button>`).join('')}</div>`;
    return `<div class="m-options">${Array.from({ length: pt.n }, (_, i) => {
      const preview = { ...parts, [step]: i };
      if (preview.body == null) preview.body = step === 'body' ? i : 0;
      if (preview.color == null) preview.color = 9;
      return `<button class="m-option${chosen === i ? ' on' : ''}" data-mpick="${i}">${monsterSVG(preview)}${step !== 'body' && i === 0 && ['top', 'arms', 'feet', 'extra'].includes(step) ? '<small>none</small>' : ''}</button>`;
    }).join('')}</div>`;
  }

  /* ---------- Make a monster + the Zoo (on your own) ---------- */
  function maker(kid) {
    let tab = 'make';
    let parts = randomMonster();
    let name = monsterName();
    let step = 'body';
    let zoo = {};
    app.innerHTML = k.soloShell(
      kid,
      '👾 Monster Maker',
      `<div class="m-tabs">
        <button class="m-tab" data-mtab="make">🛠️ Make</button>
        <button class="m-tab" data-mtab="zoo">🦁 Monster Zoo</button>
        ${k.others(kid).length && k.live ? `<a class="m-tab" href="#/p/${encodeURIComponent(kid.id)}/together/monsters">🔁 Swap with friends</a>` : ''}
      </div>
      <div class="m-area"></div>`
    );
    onCleanup(L.watch('monsterzoo', (r) => ((zoo = r || {}), tab === 'zoo' && paint()), () => {}));
    function paint() {
      app.querySelectorAll('[data-mtab]').forEach((b) => b.classList.toggle('on', b.dataset.mtab === tab));
      const area = app.querySelector('.m-area');
      if (!area) return;
      if (tab === 'zoo') {
        const list = zooList(zoo);
        area.innerHTML = list.length
          ? `<div class="m-zoo">${list
              .map(([id, m]) => `<button class="m-pen" data-mzoo="${esc(id)}">${monsterSVG(m.p, 'idle')}<b>${esc(m.n || '')}</b><small>${byHTML(m.by)}</small>${
                (m.by || []).includes(kid.id) ? `<span class="m-bye" data-mbye="${esc(id)}" title="Let it go">✕</span>` : ''
              }</button>`)
              .join('')}</div>`
          : `<p class="dg-say">The zoo is empty! Make a monster to put in it.</p>`;
        return;
      }
      area.innerHTML = `<div class="m-stage">
          <div class="m-big" data-mbig>${monsterSVG(parts, 'idle')}</div>
          <div class="m-name"><b>${esc(name)}</b><button class="btn ghost small" data-mrename>🔁 New name</button></div>
        </div>
        <div class="m-steps">${PARTS.map((pt) => `<button class="m-step${step === pt.id ? ' on' : ''}" data-mstep="${pt.id}"><span>${pt.emoji}</span>${pt.name}</button>`).join('')}</div>
        ${optionsHTML(parts, step, parts[step])}
        <div class="row"><button class="btn" data-mrandom>🎲 Surprise me!</button><button class="btn go" data-mdone>✅ Put in the zoo</button></div>`;
    }
    let byeArmed = null;
    listen((e) => {
      const t = e.target;
      const tb = t.closest('[data-mtab]');
      if (tb) {
        tab = tb.dataset.mtab;
        return paint();
      }
      const st = t.closest('[data-mstep]');
      if (st) {
        step = st.dataset.mstep;
        say(STEP_SAY[step]);
        return paint();
      }
      const pk = t.closest('[data-mpick]');
      if (pk) {
        parts = { ...parts, [step]: Number(pk.dataset.mpick) };
        chime([523.25 + Number(pk.dataset.mpick) * 40]);
        // Move on to the next part by itself.
        const i = PARTS.findIndex((x) => x.id === step);
        paint();
        wiggle(app.querySelector('[data-mbig] svg'));
        if (i < PARTS.length - 1)
          later(() => {
            if (tab !== 'make') return;
            step = PARTS[i + 1].id;
            paint();
          }, 450);
        return;
      }
      if (t.closest('[data-mbig]')) {
        wiggle(app.querySelector('[data-mbig] svg'));
        voice(parts);
        return say(`I'm ${name}!`);
      }
      if (t.closest('[data-mrename]')) {
        name = monsterName();
        paint();
        return say(`${name}!`);
      }
      if (t.closest('[data-mrandom]')) {
        parts = randomMonster();
        name = monsterName();
        paint();
        wiggle(app.querySelector('[data-mbig] svg'));
        voice(parts);
        return say(`Meet ${name}!`);
      }
      if (t.closest('[data-mdone]')) {
        saveToZoo(parts, name, [kid.id]).catch(() => {});
        celebrate('👾', 20);
        chime();
        say(`${name} moved into the Monster Zoo!`);
        tab = 'zoo';
        parts = randomMonster();
        name = monsterName();
        step = 'body';
        return paint();
      }
      const bye = t.closest('[data-mbye]');
      if (bye) {
        e.stopPropagation();
        const id = bye.dataset.mbye;
        if (byeArmed !== id) {
          byeArmed = id;
          bye.textContent = 'Bye?';
          return say('Tap again to let it go.');
        }
        L.update('monsterzoo', { [id]: null }).catch(() => {});
        return say('Bye bye!');
      }
      const z = t.closest('[data-mzoo]');
      if (z) {
        const m = zoo[z.dataset.mzoo];
        if (!m) return;
        wiggle(z.querySelector('svg'));
        voice(m.p);
        say(`I'm ${m.n}!`);
      }
    });
    paint();
    later(() => say('Make a monster!'), 200);
  }

  /* ---------- Monster swap: take turns adding a part ---------- */
  const STEPS = PARTS.map((p) => p.id);
  function without(r, pid, name) {
    const ps = r.players.filter((p) => p !== pid);
    const turn = r.turn === pid ? r.players[(r.players.indexOf(pid) + 1) % r.players.length] : r.turn;
    return { players: ps, turn: ps.includes(turn) ? turn : ps[0], last: { by: pid, left: true, say: `👋 ${name} left.`, at: Date.now() }, at: Date.now() };
  }
  function leaveMonsters(kid, gid) {
    if (!k.live) return;
    let done = false;
    const stop = k.live.watch(
      `monster-${gid}`,
      (r) => {
        setTimeout(() => stop?.(), 0);
        if (done || !r?.id || !r.players?.includes(kid.id) || r.done) return;
        done = true;
        const ch = without(r, kid.id, kid.name);
        k.live.update(`monster-${gid}`, ch).catch(() => {});
        k.live.update('monstergames', { [gid]: { players: ch.players, turn: ch.turn, done: false, at: Date.now() } }).catch(() => {});
      },
      () => {}
    );
  }

  function swap(kid) {
    const { fail, here } = frame(kid, '👾 Monster swap', `<div class="mem-head"></div><div class="m-area"></div>`);
    const live = k.live;
    let index = {};
    let gid = null;
    let rec = {};
    let stopGame = null;
    let picking = null;
    let choice = null;
    let botSeq = null;
    let leaveArmed = 0;
    onCleanup(live.watch('monstergames', (r) => ((index = r || {}), !gid && paintLobby()), fail));
    const joinNow = () => {
      const g = k.takeJoin?.();
      if (g) openGame(g);
    };
    later(joinNow, 0);
    window.addEventListener('join-game', joinNow);
    onCleanup(() => window.removeEventListener('join-game', joinNow));
    every(() => gid && paint(), 5000);

    const myGames = () =>
      Object.entries(index)
        .filter(([, g]) => g && (g.players || []).includes(kid.id) && Date.now() - (g.at || 0) < 7 * 864e5)
        .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))
        .slice(0, 8);
    function paintLobby() {
      const head = app.querySelector('.mem-head');
      const area = app.querySelector('.m-area');
      if (!head || gid) return;
      if (picking) {
        head.innerHTML = '<p class="mem-turn">Who is making it? Tap to add or take away.</p>';
        const pool = [kid, ...k.others(kid), ROBOT];
        const there = (id) => isRobot(id) || id === kid.id || fresh(here(), id);
        area.innerHTML = `<div class="four-pick">${pool
          .map((p) => `<button class="four-who${picking.has(p.id) ? ' yours' : ''}" data-mwho="${esc(p.id)}" style="--kid:${p.color}"${p.id === kid.id ? ' disabled' : ''}>
            <span class="friend-avatar">${esc(p.avatar)}</span><b>${p.id === kid.id ? 'You' : esc(p.name)}</b>
            <small>${picking.has(p.id) ? (there(p.id) ? '✅ Making' : '📣 Will be asked') : isRobot(p.id) ? 'Tap to add' : there(p.id) ? '👾 Here now: tap to add' : 'Tap to ask'}</small></button>`)
          .join('')}</div>
          <div class="row"><button class="btn go" data-mgo ${picking.size < 2 ? 'disabled' : ''}>👾 Start!</button><button class="btn ghost" data-mcancel>Back</button></div>
          <p class="dg-say small">Everyone adds one part, then passes it on. Friends can take their turn later.</p>`;
        return;
      }
      const games = myGames();
      head.innerHTML = '<p class="mem-turn">Make a monster together: everyone adds one part!</p>';
      area.innerHTML = `${games.length ? `<div class="four-pick">${games
        .map(([id, g]) => `<button class="four-who${!g.done && g.turn === kid.id ? ' yours' : ''}" data-mopen="${esc(id)}">
            <span class="friend-avatar">👾</span><b>${g.players.map((p) => esc(who(p)?.avatar || '')).join(' ')}</b>
            <small>${g.done ? '🦁 In the zoo' : g.turn === kid.id ? '⏰ Your turn!' : `⏳ ${esc(who(g.turn)?.name || '')}'s turn`}</small></button>`)
        .join('')}</div>` : ''}
        <div class="row"><button class="btn" data-mnew>👾 New monster</button><a class="btn ghost" href="#/p/${encodeURIComponent(kid.id)}/game/monsters">🦁 Monster Zoo</a></div>`;
    }
    function openGame(id) {
      gid = id;
      stopGame?.();
      rec = {};
      choice = null;
      const stop = live.watch(
        `monster-${id}`,
        (r) => {
          if (gid !== id) return;
          const before = rec;
          rec = r || {};
          if (before.id && rec.last && rec.last.at !== before.last?.at && rec.last.by !== kid.id) {
            if (rec.last.say) say(rec.last.say.replace(/^\S+\s/, ''));
            if (rec.done) celebrate('👾', 24);
            else if (rec.turn === kid.id) later(() => say(`Your turn! ${STEP_SAY[STEPS[rec.step]]}`), 1200);
          }
          paint();
        },
        fail
      );
      stopGame = stop;
      onCleanup(() => stop());
    }
    function closeGame() {
      stopGame?.();
      stopGame = null;
      gid = null;
      rec = {};
      paintLobby();
    }
    function startGame() {
      const players = [...picking];
      const id = uid();
      const r = { id, players, turn: players[0], step: 0, parts: {}, done: false, name: null, at: Date.now(), last: { at: Date.now() } };
      picking = null;
      live.reset(`monster-${id}`, r).catch(fail);
      live.update('monstergames', { [id]: { players, turn: players[0], done: false, at: Date.now() } }).catch(fail);
      const ask = players.filter((p) => p !== kid.id && !isRobot(p) && !fresh(here(), p));
      if (ask.length) k.invite(kid, ask, 'monsters', { gid: id }).catch(fail);
      openGame(id);
      rec = r;
      paint();
      say(`You start! ${STEP_SAY.body}`);
    }
    // Put this part on, and pass it on.
    function place(by, value) {
      if (!rec.id || rec.done || rec.turn !== by) return;
      const step = STEPS[rec.step];
      const parts = { ...rec.parts, [step]: value };
      const nextStep = rec.step + 1;
      const done = nextStep >= STEPS.length;
      const ps = rec.players;
      const turn = done ? by : ps[(ps.indexOf(by) + 1) % ps.length];
      const name = done ? monsterName() : null;
      const pt = PARTS[rec.step];
      const whoName = who(by)?.name || '';
      const last = { by, step, at: Date.now(), say: done ? `🎉 Meet ${name}!` : `${pt.emoji} ${by === kid.id ? 'You' : whoName} picked the ${pt.word || pt.name.toLowerCase()}!` };
      const change = { parts, step: nextStep, turn, done, name, last, at: Date.now() };
      rec = { ...rec, ...change };
      choice = null;
      live.update(`monster-${gid}`, change).catch(fail);
      live.update('monstergames', { [gid]: { players: ps, turn, done, at: Date.now() } }).catch(fail);
      if (done) {
        saveToZoo(parts, name, ps.filter((p) => !isRobot(p))).catch(fail);
        celebrate('👾', 24);
        chime();
        later(() => voice(parts), 600);
        say(`Meet ${name}! It's in the Monster Zoo.`);
      } else if (by === kid.id) {
        chime([659.25, 783.99]);
        const nx = who(turn);
        say(isRobot(turn) ? 'Now the robot picks!' : turn === kid.id ? `Your turn again! ${STEP_SAY[STEPS[nextStep]]}` : `Now it's ${nx?.name}'s turn!`);
      }
      paint();
    }
    const IDLE_AWAY_MS = 15000;
    const IDLE_HERE_MS = 60000;
    const stuckOn = () => {
      if (!rec.id || rec.done || isRobot(rec.turn) || rec.turn === kid.id) return null;
      const idle = Date.now() - (rec.last?.at || rec.at || 0);
      return idle > (fresh(here(), rec.turn) ? IDLE_HERE_MS : IDLE_AWAY_MS) ? rec.turn : null;
    };
    function paint() {
      const head = app.querySelector('.mem-head');
      const area = app.querySelector('.m-area');
      if (!head || !gid) return;
      if (!rec.id) {
        head.innerHTML = '<p class="mem-turn">Loading the monster…</p>';
        area.innerHTML = '';
        return;
      }
      const step = STEPS[rec.step];
      const mine = !rec.done && rec.turn === kid.id;
      const tp = who(rec.turn);
      head.innerHTML = `<p class="mem-turn">${
        rec.done ? `🎉 Meet <b>${esc(rec.name || '')}</b>!` : mine ? `${esc(kid.avatar)} Your turn: ${esc(STEP_SAY[step])}` : `${esc(tp?.avatar || '')} ${esc(tp?.name || '')} is picking the ${esc(PARTS[rec.step].word || PARTS[rec.step].name.toLowerCase())}…`
      }</p>`;
      const shown = mine && choice != null ? { ...rec.parts, [step]: choice } : rec.parts || {};
      area.innerHTML = `<div class="m-stage">
          <div class="m-big" data-mbig>${monsterSVG(shown, 'idle')}</div>
          <div class="m-progress">${PARTS.map((pt, i) => `<span class="${i < rec.step || rec.done ? 'on' : i === rec.step ? 'now' : ''}" title="${pt.name}">${pt.emoji}</span>`).join('')}</div>
        </div>
        ${mine ? optionsHTML(rec.parts || {}, step, choice) + `<div class="row"><button class="btn go" data-mplace ${choice == null ? 'disabled' : ''}>✅ That one!</button></div>` : ''}
        ${!rec.done && !mine && rec.last?.say ? `<p class="dg-say">${esc(rec.last.say)}</p>` : ''}
        ${stuckOn() ? `<div class="row"><button class="btn" data-mbotfor>🤖 Robot picks for ${esc(tp?.name || '')}</button></div>` : ''}
        ${!rec.done && rec.turn !== kid.id && !isRobot(rec.turn) && !fresh(here(), rec.turn) ? `<p class="dg-say small">💤 ${esc(tp?.name || '')} can pick next time they open Monster swap.</p>` : ''}
        <div class="row"><button class="btn ghost" data-mback>👾 All monsters</button>${
          rec.done ? `<button class="btn" data-magain>🔁 Make another</button>` : rec.players.includes(kid.id) ? `<button class="btn ghost" data-mleave>${Date.now() - leaveArmed < 4000 ? '👋 Tap again to leave' : '🚪 Leave'}</button>` : ''
        }</div>`;
      // The robot picks: done by the iPad of whoever went just before (or the first player here).
      if (!rec.done && isRobot(rec.turn) && botSeq !== rec.step) {
        const humans = rec.players.filter((p) => !isRobot(p));
        const prev = rec.last?.by;
        const hereNow = (p) => p === kid.id || fresh(here(), p);
        const mover = prev && humans.includes(prev) && hereNow(prev) ? prev : humans.find(hereNow) || humans[0];
        if (mover === kid.id) {
          botSeq = rec.step;
          later(() => place(ROBOT.id, Math.floor(Math.random() * PARTS[rec.step].n)), 1500);
        }
      }
    }
    listen((e) => {
      const t = e.target;
      if (t.closest('[data-mnew]')) {
        const ps = partnersOf(kid, here()).map((o) => o.id);
        picking = new Set([kid.id, ...ps]);
        if (picking.size < 2) picking.add(ROBOT.id);
        return paintLobby();
      }
      const w = t.closest('[data-mwho]');
      if (w && picking) {
        const id = w.dataset.mwho;
        if (id === kid.id) return;
        if (picking.has(id)) picking.delete(id);
        else if (picking.size < 4) picking.add(id);
        return paintLobby();
      }
      if (t.closest('[data-mgo]') && picking?.size >= 2) return startGame();
      if (t.closest('[data-mcancel]')) {
        picking = null;
        return paintLobby();
      }
      const o = t.closest('[data-mopen]');
      if (o) return openGame(o.dataset.mopen);
      if (t.closest('[data-mback]')) return closeGame();
      if (t.closest('[data-magain]')) {
        const ps = rec.players;
        closeGame();
        picking = new Set(ps);
        return startGame();
      }
      const pk = t.closest('[data-mpick]');
      if (pk && rec.turn === kid.id && !rec.done) {
        choice = Number(pk.dataset.mpick);
        chime([523.25 + choice * 40]);
        paint();
        return wiggle(app.querySelector('[data-mbig] svg'));
      }
      if (t.closest('[data-mplace]') && choice != null) return place(kid.id, choice);
      if (t.closest('[data-mbig]')) {
        wiggle(app.querySelector('[data-mbig] svg'));
        return voice(rec.parts || {});
      }
      if (t.closest('[data-mbotfor]')) {
        const id = stuckOn();
        if (!id) return;
        say(`The robot picks for ${who(id)?.name || 'them'}!`);
        return place(id, Math.floor(Math.random() * PARTS[rec.step].n));
      }
      if (t.closest('[data-mleave]')) {
        if (Date.now() - leaveArmed > 4000) {
          leaveArmed = Date.now();
          say('Tap again to leave.');
          return paint();
        }
        const ch = without(rec, kid.id, kid.name);
        live.update(`monster-${gid}`, ch).catch(fail);
        live.update('monstergames', { [gid]: { players: ch.players, turn: ch.turn, done: false, at: Date.now() } }).catch(fail);
        say('You left.');
        return closeGame();
      }
    });
    later(() => say('Monster swap! Everyone adds one part.'), 200);
  }

  return { monsters: swap, soloMonsters: maker, leaveMonsters };
}
