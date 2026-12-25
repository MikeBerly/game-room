/*
 * dino.js — 🦕 Dinosaurs: five games for the youngest players (from about 2). Big things to tap, nothing to read
 * (every name is said out loud), no timers and no way to lose. The drawings are in dino-art.js.
 *   Hatch the eggs      tap an egg three times and a baby dinosaur comes out; they're all kept in "My dinosaurs"
 *   Find the dinosaur   "Where's the Triceratops?"  2 to choose from at first, up to 6 as they get them right
 *   Dino dig            rub the sand away to see who is hiding
 *   Feed the dinosaurs  leaves, meat or fish? Three bites and a burp
 *   Dino shadows        whose shadow is it? (grows like Find the dinosaur)
 *
 * Saved (device): dinos.{playerId} = { [dinosaur]: times hatched }; levels like the number games (tracker in games.js).
 */
import { DINOS, dinoById, dinoSVG } from './dino-art.js';

export const CHOICES = [2, 3, 4, 6]; // how many to choose from, by level
export const FOODS = { leaf: ['🌿', 'leaves'], meat: ['🍖', 'meat'], fish: ['🐟', 'fish'] };
const EGGS = 5, BITES = 3;
const pick = (l) => l[Math.floor(Math.random() * l.length)];
const shuffle = (l) => l.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const spoken = (d) => d.say || d.name;
/** "a T. rex", "an Ankylosaurus" */
export const aDino = (d, name = d.name) => `${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;
/** `n` different dinosaurs to choose from, and which one is the answer (never the one before). */
export function question(n, before) {
  const answer = pick(DINOS.filter((d) => d.id !== before));
  return { answer, choices: shuffle([answer, ...shuffle(DINOS.filter((d) => d !== answer)).slice(0, n - 1)]) };
}
/** Who hatches: the ones not met yet come first, so "My dinosaurs" fills up. */
export function clutch(got = {}, n = EGGS) {
  const fresh = shuffle(DINOS.filter((d) => !got[d.id]));
  return shuffle([...fresh, ...shuffle(DINOS.filter((d) => got[d.id]))].slice(0, n));
}

export function dinoGames(k) {
  const { app, esc, page, tracker, finish, listen, later, say, chime, celebrate, dots, ROUND, device, onCleanup, getAudio, soundOn } = k;
  const sayBtn = '<button class="fun-say" data-say aria-label="Say it again">🔊</button>';
  const $ = (q) => app.querySelector(q);
  const again = (el, cls) => { el?.classList.remove(cls); void el?.getBoundingClientRect(); el?.classList.add(cls); };

  /* ----- sounds ----- */
  function noise(ctx, secs) {
    const b = ctx.createBuffer(1, ctx.sampleRate * secs, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource();
    s.buffer = b;
    return s;
  }
  // A friendly roar: a growl that swells and falls. Big dinosaurs are low, small ones squeak.
  function roar(v = 1) {
    const ctx = soundOn() && getAudio();
    if (!ctx) return;
    const t = ctx.currentTime + 0.02, len = 0.5 + 0.35 / v, o = ctx.createOscillator(), wob = ctx.createOscillator(), wg = ctx.createGain(), f = ctx.createBiquadFilter(), g = ctx.createGain(), n = noise(ctx, len), ng = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(110 * v, t);
    o.frequency.linearRampToValueAtTime(190 * v, t + len * 0.3);
    o.frequency.exponentialRampToValueAtTime(70 * v, t + len);
    wob.frequency.value = 24;
    wg.gain.value = 22 * v;
    f.type = 'lowpass';
    f.frequency.value = 900 * Math.max(1, v);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    ng.gain.value = 0.35;
    wob.connect(wg).connect(o.frequency);
    o.connect(f);
    n.connect(ng).connect(f);
    f.connect(g).connect(ctx.destination);
    for (const s of [o, wob, n]) { s.start(t); s.stop(t + len); }
  }
  function crunch(low = 1400) {
    const ctx = soundOn() && getAudio();
    if (!ctx) return;
    for (const at of [0, 0.11]) {
      const t = ctx.currentTime + 0.02 + at, n = noise(ctx, 0.09), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'bandpass';
      f.frequency.value = low;
      g.gain.setValueAtTime(0.4, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      n.connect(f).connect(g).connect(ctx.destination);
      n.start(t);
    }
  }

  /* ----- hatch the eggs ----- */
  const SHELLS = [['#ffd6e4', '#ff8fb3'], ['#cfeaff', '#5fb0ea'], ['#dcf5c8', '#86c95a'], ['#fff0b8', '#f2b632'], ['#e6dbff', '#a184ec']];
  const CRACKS = ['', 'M30 62l14 10 12-12 12 14 14-10', 'M14 60l16 4 14 10 12-12 12 14 14-10 24 2M56 60l-6-20 10-12M68 74l4 20-8 10'];
  const eggSVG = ([a, b], cracks) => `<svg class="egg" viewBox="0 0 120 150" aria-hidden="true"><path d="M60 6C92 6 114 58 114 92A54 52 0 0 1 6 92C6 58 28 6 60 6Z" fill="${a}" stroke="#3b2a45" stroke-width="5"/>
    <circle cx="40" cy="44" r="9" fill="${b}"/><circle cx="82" cy="58" r="12" fill="${b}"/><circle cx="34" cy="96" r="13" fill="${b}"/><circle cx="78" cy="110" r="9" fill="${b}"/><path d="${CRACKS[cracks]}" fill="none" stroke="#3b2a45" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function hatch(kid) {
    const KEY = `dinos.${kid.id}`, got = () => device.get(KEY) || {};
    const nest = clutch(got()).map((d) => ({ d, taps: 0 }));
    let out = 0;
    const book = () => `<div class="dn-book"><b>My dinosaurs</b><div>${DINOS.map((d) => `<button class="${got()[d.id] ? '' : 'dark'}" data-mine="${d.id}" aria-label="${got()[d.id] ? d.name : 'Not hatched yet'}">${dinoSVG(d.id)}</button>`).join('')}</div></div>`;
    app.innerHTML = page(kid, 'dinohatch', `<div class="dn-nest">${nest.map((n, i) => `<button class="dn-egg" data-egg="${i}" aria-label="An egg">${eggSVG(SHELLS[i], 0)}</button>`).join('')}</div><div class="dn-shelf">${book()}</div>`);
    later(() => say('Tap the eggs! Who is inside?'), 250);
    listen((e) => {
      const m = e.target.closest('[data-mine]');
      if (m) {
        const d = dinoById(m.dataset.mine);
        if (!got()[d.id]) return say('Who could that be? Hatch more eggs!');
        again(m, 'dn-jump');
        roar(d.voice * 1.4);
        return say(spoken(d));
      }
      const b = e.target.closest('[data-egg]');
      if (!b) return;
      const i = Number(b.dataset.egg), n = nest[i];
      if (n.taps >= 3) {
        again(b, 'dn-jump');
        roar(n.d.voice * 1.4);
        return say(spoken(n.d));
      }
      n.taps++;
      if (n.taps < 3) {
        b.innerHTML = eggSVG(SHELLS[i], n.taps);
        again(b, 'shake');
        return crunch(900 + n.taps * 500);
      }
      device.set(KEY, { ...got(), [n.d.id]: (got()[n.d.id] || 0) + 1 });
      b.innerHTML = `${dinoSVG(n.d.id, 'baby')}<small>${n.d.name}</small>`;
      b.setAttribute('aria-label', n.d.name);
      b.classList.add('out');
      crunch(2200);
      roar(n.d.voice * 1.4);
      celebrate('🥚', 8);
      $('.dn-shelf').innerHTML = book();
      out++;
      later(() => say(`It's ${aDino(n.d, spoken(n.d))}!`), 450);
      if (out === EGGS) later(() => finish(kid, 'dinohatch', `<div class="dn-row">${nest.map((x) => dinoSVG(x.d.id)).join('')}</div>`), 3600);
    });
  }

  /* ----- find the dinosaur, and dino shadows ----- */
  const choose = (id, shadow) => (kid) => {
    const tr = tracker(kid.id, id, CHOICES.length);
    let n = 0, q, first, locked;
    const ask = () => say(shadow ? 'Whose shadow is this?' : `Where's the ${spoken(q.answer)}?`);
    function next() {
      if (n >= ROUND) return finish(kid, id);
      q = question(CHOICES[tr.level - 1], q?.answer.id);
      first = true;
      locked = false;
      app.innerHTML = page(kid, id, `${dots(n)}<div class="dn-ask">${shadow ? `<div class="dn-shadow">${dinoSVG(q.answer.id)}</div>` : `<h2>Where's the ${esc(q.answer.name)}?</h2>`}${sayBtn}</div>
        <div class="dn-choices n${q.choices.length}${shadow ? ' short' : ''}">${q.choices.map((d) => `<button class="dn-card" data-dino="${d.id}" aria-label="${d.name}">${dinoSVG(d.id)}</button>`).join('')}</div>`);
      later(ask, 250);
    }
    listen((e) => {
      if (e.target.closest('[data-say]')) return ask();
      const b = e.target.closest('[data-dino]');
      if (!b || locked) return;
      const d = dinoById(b.dataset.dino);
      if (d !== q.answer) {
        first = false;
        again(b, 'shake');
        return say(shadow ? `That's the ${spoken(d)}. Try another one!` : `That's the ${spoken(d)}. Where's the ${spoken(q.answer)}?`);
      }
      locked = true;
      tr.result(first);
      b.classList.add('yes');
      $('.dn-shadow')?.classList.add('lit');
      roar(d.voice);
      celebrate('🦴', 8);
      n++;
      $(`.fun-dots span:nth-child(${n})`)?.classList.add('on');
      later(() => say(`Yes! ${spoken(d)}!`), 500);
      later(next, 2700);
    });
    next();
  };

  /* ----- dino dig ----- */
  function dig(kid) {
    const order = shuffle(DINOS);
    let n = 0;
    function next() {
      if (n >= ROUND) return finish(kid, 'dinodig');
      const d = order[n];
      let done = false, from = null, rubbed = 0;
      app.innerHTML = page(kid, 'dinodig', `${dots(n)}<div class="dn-pit"><div class="dn-under">${dinoSVG(d.id)}</div><canvas></canvas><b class="dn-name" hidden>${d.name}</b></div>`);
      const pit = $('.dn-pit'), cv = $('.dn-pit canvas'), W = (cv.width = 800), H = (cv.height = 520), g = cv.getContext('2d');
      g.fillStyle = '#e3bd78';
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = pick(['#d3a75c', '#efd097', '#c99a4f', '#f5dcae']);
        g.beginPath();
        g.arc(Math.random() * W, Math.random() * H, 1.5 + Math.random() * 4, 0, 7);
        g.fill();
      }
      g.font = '46px system-ui';
      for (const [em, x, y] of [['🦴', 90, 90], ['🪨', 690, 110], ['🐚', 120, 450], ['🦴', 660, 460]]) g.fillText(em, x, y);
      g.globalCompositeOperation = 'destination-out';
      g.lineCap = 'round';
      g.lineWidth = 130;
      // which squares of a 16 x 10 grid the finger has been over
      const clear = new Set();
      const at = (e) => {
        const r = cv.getBoundingClientRect();
        return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
      };
      function rub(p) {
        const a = from || p, steps = Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 30) || 1;
        g.beginPath();
        g.moveTo(a[0], a[1]);
        g.lineTo(p[0] + 0.1, p[1]);
        g.stroke();
        for (let s = 0; s <= steps; s++) {
          const x = a[0] + ((p[0] - a[0]) * s) / steps, y = a[1] + ((p[1] - a[1]) * s) / steps;
          for (let c = 0; c < 160; c++) if (Math.hypot((c % 16) * 50 + 25 - x, Math.floor(c / 16) * 52 + 26 - y) < 62) clear.add(c);
        }
        from = p;
        if (Date.now() - rubbed > 170) { rubbed = Date.now(); crunch(3200); }
        if (clear.size >= 88) found();
      }
      function found() {
        if (done) return;
        done = true;
        cv.classList.add('gone');
        $('.dn-name').hidden = false;
        again($('.dn-under'), 'dn-jump');
        roar(d.voice);
        celebrate('🦴', 14);
        n++;
        $(`.fun-dots span:nth-child(${n})`)?.classList.add('on');
        later(() => say(`You found ${aDino(d, spoken(d))}!`), 500);
        later(next, 3600);
      }
      pit.onpointerdown = (e) => { if (done) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {} from = null; rub(at(e)); };
      pit.onpointermove = (e) => { if (!done && from && (e.buttons || e.pointerType === 'touch')) rub(at(e)); };
      pit.onpointerup = pit.onpointercancel = () => (from = null);
      later(() => say(n ? 'Who is hiding here?' : 'Rub the sand away! Who is hiding?'), 250);
    }
    next();
  }

  /* ----- feed the dinosaurs ----- */
  function feed(kid) {
    const order = shuffle(DINOS);
    // not three leaf-eaters in a row: the food changes as often as it can
    for (let i = 1; i < ROUND; i++) {
      const j = order.findIndex((d, x) => x >= i && d.eats !== order[i - 1].eats);
      if (j > i) [order[i], order[j]] = [order[j], order[i]];
    }
    let n = 0, bites = 0, busy = false;
    const flying = new Set();
    onCleanup(() => flying.forEach((f) => f.remove()));
    const ask = () => say(`${spoken(order[n])} is hungry! What does it eat?`);
    function next() {
      if (n >= ROUND) return finish(kid, 'dinofeed');
      bites = 0;
      busy = false;
      app.innerHTML = page(kid, 'dinofeed', `${dots(n)}<div class="dn-eater">${dinoSVG(order[n].id)}<div class="dn-tummy">${'<span></span>'.repeat(BITES)}</div></div>
        <div class="dn-foods">${shuffle(Object.keys(FOODS)).map((f) => `<button class="dn-food" data-food="${f}" aria-label="${FOODS[f][1]}">${FOODS[f][0]}</button>`).join('')}</div>`);
      later(ask, 250);
    }
    listen((e) => {
      const b = e.target.closest('[data-food]');
      if (e.target.closest('.dn-eater')) return roar(order[n]?.voice), ask();
      if (!b || busy) return;
      const d = order[n], dino = $('.dn-eater .dino');
      if (b.dataset.food !== d.eats) {
        again(dino, 'no');
        return say(`Yuck! ${spoken(d)} eats ${FOODS[d.eats][1]}!`);
      }
      busy = true;
      const from = b.getBoundingClientRect(), to = $('.dn-eater .d-head').getBoundingClientRect(), f = document.createElement('span');
      f.className = 'dn-fly';
      f.textContent = FOODS[d.eats][0];
      f.style.cssText = `left:${from.left + from.width / 2}px;top:${from.top + from.height / 2}px`;
      document.body.append(f);
      flying.add(f);
      void f.offsetWidth;
      f.style.left = `${to.right - to.width * 0.12}px`;
      f.style.top = `${to.bottom - to.height * 0.25}px`;
      later(() => {
        f.remove();
        flying.delete(f);
        again(dino, 'chomp');
        crunch();
        bites++;
        app.querySelectorAll('.dn-tummy span').forEach((s, i) => (s.textContent = i < bites ? FOODS[d.eats][0] : ''));
        if (bites < BITES) return (busy = false);
        n++;
        $(`.fun-dots span:nth-child(${n})`)?.classList.add('on');
        later(() => { roar(d.voice * 0.7); again(dino, 'dn-jump'); say('Burp! All full! Thank you!'); celebrate('💚', 10); }, 600);
        later(next, 3300);
      }, 480);
    });
    next();
  }

  return { dinohatch: hatch, dinofind: choose('dinofind', false), dinodig: dig, dinofeed: feed, dinoshadow: choose('dinoshadow', true) };
}
