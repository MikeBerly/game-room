/*
 * roll3-maker.js — "Build a road" in Roll Along: tap pieces to join them up, pick a world for it, and roll on it. The
 * road flies past at the top of the screen, the pieces are at the bottom.
 *
 *   const m = new Maker(box, { stage, say, esc, save(road), ride(road), share(road, on), bin(road), done() })
 *   m.open(road)     a road is { id, name, theme, mood, k, pile, list: ['jump', 'curve<', ...], at } ('<': to the left)
 *   m.hide()
 *   newRoad(name)    an empty one
 *   madeRoad(road)   the level it makes; its id goes with what's on it, so a changed road has its own best times
 *   card(road)       what's on it, as little pictures
 */
import { PIECES, pieceById, pieceRoad, layout, crossings, split } from './roll3-pieces.js';

export const LOOKS = [['toy', '🧸', 'Toy Town'], ['sweet', '🍭', 'Sweet Hills'], ['snow', '🏔️', 'Snowy Peaks'], ['bots', '🤖', 'Robot Works'], ['space', '🚀', 'Star Station'], ['dino', '🦕', 'Dino Valley'], ['dream', '🎵', 'Dream Sky'], ['dragon', '🐉', 'Dragon Mountain']];
const TIMES = [['', '☀️', 'Day'], ['dawn', '🌅', 'Morning'], ['dusk', '🌇', 'Evening'], ['night', '🌙', 'Night']];
const ENDS = [['tower', '🗼', 'Tower'], ['wall', '🧱', 'Wall'], ['pyramid', '🔺', 'Pyramid'], ['pins', '🎳', 'Pins']];
const HARD = [[0, '🙂', 'Easy'], [0.5, '😎', 'Medium'], [1.1, '🔥', 'Hard']];
// (lists are copied, never changed: a road that turns out not to fit is simply let go)
const add = (l, i, q) => [...l.slice(0, i), q, ...l.slice(i)], swap = (l, i, q) => l.map((x, j) => (j === i ? q : x)), cut = (l, i) => l.filter((_, j) => j !== i);
const MOST = 14, BUMP = 'The road would bump into itself! Try another piece.';

export const newRoad = (name) => ({ id: `r${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, name, theme: 'toy', mood: '', k: 0.5, pile: 'tower', list: [], at: Date.now() });
export function madeRoad(r) {
  let h = 5;
  for (const c of [r.theme === 'space' ? 's' : '', r.k, r.pile, ...r.list].join(' ')) h = (h * 33 + c.charCodeAt(0)) % 2147483647;
  return pieceRoad({ id: `made-${h.toString(36)}`, name: r.name, em: LOOKS.find((l) => l[0] === r.theme)?.[1], theme: r.theme, mood: r.mood, list: r.list.map(split).filter(([id]) => pieceById(id)), k: r.k, pile: r.pile, seed: h % 9973 });
}
const face = (q) => { const [id, side] = split(q), p = pieceById(id); return p ? `<i${p.turns && side < 0 ? ' class="flip"' : ''}>${p.em}</i>` : ''; };
export const card = (r) => r.list.map(face).join('');

export class Maker {
  constructor(box, kit) {
    Object.assign(this, { kit, road: null, at: -1, tab: 'pieces', shared: false });
    this.el = document.createElement('div');
    this.el.className = 'r3-maker hidden';
    box.append(this.el);
    this.el.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b && !b.disabled) this.tap(b); });
  }
  open(road, { shared = false } = {}) {
    this.road = { ...road, list: [...road.list] };
    this.at = -1;
    this.tab = 'pieces';
    this.shared = shared;
    this.sure = false;
    this.el.classList.remove('hidden');
    this.draw();
    this.show();
    this.kit.say(road.list.length ? road.name : 'Build a road! Tap the pieces you want.');
  }
  hide() { this.el.classList.add('hidden'); }
  /** Flies over the piece that's picked (or the newest one); over it all when nothing is picked. */
  show(i = this.at) {
    const def = madeRoad(this.road), st = this.kit.stage(), part = this.part();
    if (!st) return;
    st.preview(def, { part }); // (laying the road says where each piece starts)
    const M = def.marks, k = i < 0 ? -1 : Math.min(i, this.road.list.length - 1);
    if (k >= 0) Object.assign(st.fly, { s: Math.max(4, M[k] - 5), from: Math.max(4, M[k] - 5), to: M[k + 1] + 3 });
    st.cam.snap();
  }
  part() { return 0.53; } // (the picture goes on a little way behind the rounded corners)
  changed(i = this.at) {
    this.road.at = Date.now();
    if (this.shared) { this.shared = false; } // (what's on the shelf stays as it was until it's shared again)
    this.kit.save(this.road);
    this.draw();
    this.show(i);
  }
  fits(list) { return !crossings(layout(madeRoad({ ...this.road, list }))).length; }
  /** Puts this list on the road if it doesn't run into itself; a piece that can go both ways is turned if that helps. */
  put(list, i, turn = false) {
    let ok = this.fits(list);
    const [id, side] = split(list[i] || 'coins');
    if (!ok && turn && pieceById(id)?.turns) { list = swap(list, i, side < 0 ? id : id + '<'); ok = this.fits(list); }
    if (!ok) { this.kit.say(BUMP); this.el.querySelector('.r3-strip')?.animate?.([0, -9, 9, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380 }); return false; }
    this.road.list = list;
    return true;
  }
  tap(b) {
    const { m, v } = b.dataset, R = this.road, L = R.list, i = this.at, S = this.kit.stage()?.snd;
    if (m !== 'bin') this.sure = false;
    if (m === 'add') {
      if (L.length >= MOST) return this.kit.say(`That's a long road! ${MOST} pieces is the most.`);
      const p = pieceById(v), at = i < 0 ? L.length : i + 1;
      // bends go the other way from the last one, so the road wanders instead of going round in a circle
      const last = L.slice(0, at).reverse().find((q) => pieceById(split(q)[0])?.turns), left = p.turns && last && split(last)[1] > 0;
      if (!this.put(add(L, at, left ? v + '<' : v), at, true)) return;
      S?.play('land', 5);
      this.kit.say(p.name);
      this.at = i < 0 ? -1 : at;
      this.changed(at);
      this.el.querySelector(`[data-m="pick"][data-v="${at}"]`)?.animate?.([{ transform: 'scale(0.2)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 320 });
    } else if (m === 'pick') {
      this.at = i === +v ? -1 : +v;
      this.draw();
      this.show();
      if (this.at >= 0) this.kit.say(pieceById(split(L[this.at])[0]).name);
    } else if (m === 'flip') {
      const [id, side] = split(L[i]);
      if (this.put(swap(L, i, side < 0 ? id : id + '<'), i)) this.changed();
    } else if (m === 'move') {
      const j = i + +v, list = [...L];
      [list[i], list[j]] = [list[j], list[i]];
      if (this.put(list, j)) { this.at = j; this.changed(); }
    } else if (m === 'cut') {
      if (this.put(cut(L, i), Math.max(0, i - 1))) { S?.play('fall'); this.at = -1; this.changed(Math.min(i, this.road.list.length - 1)); }
    } else if (m === 'look') { const [key, q] = v.split(':'); R[key] = key === 'k' ? +q : q; this.changed(key === 'pile' ? L.length : -1); if (key === 'pile') this.end(); this.kit.say(b.getAttribute('aria-label')); }
    else if (m === 'tab') { this.tab = v; this.draw(); }
    else if (m === 'ride') { if (L.length) this.kit.ride(R); else this.kit.say('Tap a piece first!'); }
    else if (m === 'share') { if (!L.length) return this.kit.say('Tap a piece first!'); this.shared = !this.shared; this.kit.share(R, this.shared); this.draw(); }
    else if (m === 'bin') { if (!this.sure) { this.sure = true; b.textContent = '🗑️ Sure?'; return this.kit.say('Throw this road away? Tap again if you are sure.'); } this.kit.bin(R); this.hide(); }
    else if (m === 'done') { this.hide(); this.kit.done(); }
  }
  /** Looks at what stands at the end. */
  end() { const st = this.kit.stage(), T = st?.track; if (st?.fly) Object.assign(st.fly, { s: T.finish - 9, from: T.finish - 9, to: T.finish + 1 }); }
  draw() {
    const R = this.road, i = this.at, on = i >= 0 && R.list[i], p = on && pieceById(split(on)[0]);
    const pick = (key, list) => `<div class="r3-looks">${list.map(([id, em, name]) => `<button data-m="look" data-v="${key}:${id}" aria-label="${name}" aria-pressed="${R[key] === id}"><span>${em}</span>${name}</button>`).join('')}</div>`;
    const strip = this.el.querySelector('.r3-strip')?.scrollLeft || 0;
    this.el.innerHTML = `
      <div class="r3-top"><button class="roll-round" data-m="done" aria-label="Back">‹</button><b>${this.kit.esc(R.name)}</b>
        <button class="roll-big r3-ride" data-m="ride">▶ Roll!</button></div>
      <div class="r3-strip"><span class="r3-end">🏁</span>${R.list.map((q, n) => `<button data-m="pick" data-v="${n}" aria-pressed="${n === i}" class="r3-g${pieceById(split(q)[0])?.g}">${face(q)}</button>`).join('')}<span class="r3-end">${ENDS.find((e) => e[0] === R.pile)?.[1] || '🗼'}</span></div>
      ${on ? `<div class="r3-tools"><b>${p.name}</b><button data-m="move" data-v="-1" ${i ? '' : 'disabled'} aria-label="Earlier">◀</button><button data-m="move" data-v="1" ${i < R.list.length - 1 ? '' : 'disabled'} aria-label="Later">▶</button>${p.turns ? '<button data-m="flip">🔄 Turn</button>' : ''}<button data-m="cut">🗑️ Take out</button><button data-m="pick" data-v="${i}">✓ Done</button></div>`
        : `<div class="r3-tools"><button data-m="tab" data-v="pieces" aria-pressed="${this.tab === 'pieces'}">🧩 Pieces</button><button data-m="tab" data-v="look" aria-pressed="${this.tab === 'look'}">🎨 How it looks</button>${this.kit.canShare ? `<button data-m="share" class="r3-share">${this.shared ? '✅ On the shelf' : '🎁 Share it'}</button>` : ''}${R.list.length ? `<button data-m="bin" class="r3-bin">${this.sure ? '🗑️ Sure?' : '🗑️'}</button>` : ''}</div>`}
      <div class="r3-body">${on || this.tab === 'pieces' ? `<div class="r3-pieces">${PIECES.map((q) => `<button data-m="add" data-v="${q.id}" class="r3-g${q.g}"><span>${q.em}</span>${q.name}</button>`).join('')}</div>`
        : `${pick('theme', LOOKS)}${pick('mood', TIMES)}${pick('k', HARD)}${pick('pile', ENDS)}`}</div>`;
    const s = this.el.querySelector('.r3-strip');
    s.scrollLeft = i < 0 ? (strip && this.road.list.length * 62 > s.clientWidth ? s.scrollWidth : 0) : strip;
  }
}
