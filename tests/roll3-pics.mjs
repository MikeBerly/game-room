// Takes the pictures of the 3D levels for Roll Along's menu: ../roll3-toy.webp and so on, six levels in each.
//   node tests/roll3-pics.mjs            all the worlds
//   node tests/roll3-pics.mjs toy snow   only these
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { serve } from './server.mjs';
import { LEVELS3 } from '../roll3-levels.js';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }

const W = 480, H = 240; // one level's picture
// how many seconds into the robot's run each picture is taken, and which ball is rolling in that world
const WHEN = {
  toy1: 2, toy2: 2.1, toy3: 26.2, toy4: 16.6, toy5: 22.1, toy6: 19.2, sweet1: 2.6, sweet2: 10.6, sweet3: 26, sweet4: 19.4, sweet5: 2.9, sweet6: 3.1,
  snow1: 2.1, snow2: 15.6, snow3: 7.2, snow4: 9.8, snow5: 13.5, snow6: 8.1, bots1: 10.3, bots2: 3.1, bots3: 26.8, bots4: 8, bots5: 3, bots6: 18.5,
  space1: 3, space2: 7.2, space3: 16.5, space4: 26.1, space5: 9.8, space6: 5, dino1: 1.8, dino2: 7.3, dino3: 8.4, dino4: 4.5, dino5: 2.9, dino6: 2.9,
  dream1: 7, dream2: 6.9, dream3: 4.6, dream4: 14, dream5: 32, dream6: 35,
  dragon1: 2, dragon2: 1.8, dragon3: 3, dragon4: 3, dragon5: 2.5, dragon6: 59,
};
const BALL = { toy: 'beach', sweet: 'melon', snow: 'bug', bots: 'bee', space: 'numbers', dino: 'dinoegg', dream: 'beach', dragon: 'beach' };

/** A page that can draw any moment of a level: await page.evaluate(([id, moves, t, w, h, ball]) => shot(...)). */
export async function studio(browser, url) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e) => console.log('error', e.message));
  await page.route('**/studio.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0"><div id="box" style="position:fixed;inset:0"></div>' }));
  await page.goto(url + 'studio.html');
  await page.evaluate(async () => {
    const { Stage } = await import('/roll3-play.js'), { STEP } = await import('/roll3-sim.js'), { LEVELS3 } = await import('/roll3-levels.js'), { MOVES } = await import('/tests/roll3-bot.mjs');
    const st = new Stage(document.getElementById('box'), {});
    let k = 0, run = null, at = '';
    // plays the robot's moves up to t seconds, then gives the picture (moments of one level: in order)
    window.shot = (id, moves, t, w, h, ball) => {
      if (at !== id) { run = st.start(LEVELS3.find((l) => l.id === id), { ball }); at = id; k = 0; }
      while (run.clock < t) { const m = moves[Math.floor(k / 4)]; st.move(5 * STEP + 1e-7, m == null ? { x: 0, y: 0 } : { x: MOVES[m][0], y: MOVES[m][1] }); st.track3(); st.follow(5 * STEP); st.drift(5 * STEP); if (!run.wait) st.cam.follow(run, 5 * STEP, w, h, false); k++; }
      st.spread = run.mode === 'glide' ? 1 : 0;
      return window.snap(w, h);
    };
    window.snap = (w, h) => {
      st.sharp = 0;
      const dpr = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
      Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true }); // drawn at double size, for smooth edges
      st.draw(0.001);
      if (dpr) Object.defineProperty(window, 'devicePixelRatio', dpr);
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(st.cv, 0, 0, w, h);
      return c;
    };
    // the ball rolling at `at` on a road made of pieces (from the end, if minus)
    window.scene = async (road, at, w, h, ball) => {
      const { pieceRoad } = await import('/roll3-pieces.js'), run = st.start(pieceRoad({ id: 'scene', pile: null, k: 0.6, ...road }), { ball }), T = st.track;
      const f = T.main.at((run.s = at < 0 ? T.finish + at : at));
      run.i = T.main.index(run.s);
      st.dash(7);
      run.clock = 3.1;
      st.cam.snap();
      for (let i = 0; i < 12; i++) { st.move(1 / 60, { x: 0, y: 1 }); st.draw(1 / 60); }
      return window.snap(w, h);
    };
  });
  return page;
}

if (process.argv[1]?.endsWith('roll3-pics.mjs')) {
  const moves = JSON.parse(readFileSync(new URL('./roll3-moves.json', import.meta.url))), only = process.argv.slice(2);
  const site = await serve(), browser = await chromium.launch();
  await Promise.all([...new Set(LEVELS3.map((l) => l.theme))].filter((t) => !only.length || only.includes(t)).map(async (theme) => {
    const page = await studio(browser, site.url), list = LEVELS3.filter((l) => l.theme === theme).map((l) => ({ id: l.id, moves: [...moves[l.id].go].map(Number), t: WHEN[l.id] ?? 3 })); // (a new level: 3 seconds in, until it has a time of its own)
    const data = await page.evaluate(([list, W, H, ball]) => {
      const sheet = Object.assign(document.createElement('canvas'), { width: W * 3, height: H * 2 }), g = sheet.getContext('2d');
      list.forEach((l, i) => g.drawImage(window.shot(l.id, l.moves, l.t, W, H, ball), (i % 3) * W, Math.floor(i / 3) * H));
      return sheet.toDataURL('image/webp', 0.78);
    }, [list, W, H, BALL[theme] || 'beach']);
    const file = Buffer.from(data.split(',')[1], 'base64');
    writeFileSync(new URL(`../roll3-${theme}.webp`, import.meta.url), file);
    console.log(`roll3-${theme}.webp`, Math.round(file.length / 1024) + ' KB');
  }));
  if (!only.length || only.includes('more')) { // the cards for the Forever Road and for roads they build
    const page = await studio(browser, site.url);
    await page.setViewportSize({ width: 720, height: 360 });
    const data = await page.evaluate(async () => {
      const sheet = Object.assign(document.createElement('canvas'), { width: 1440, height: 360 }), g = sheet.getContext('2d');
      g.drawImage(await window.scene({ theme: 'dream', list: [['spinner', 1], ['wiggle', 1]] }, -36, 720, 360, 'beach'), 0, 0);
      g.drawImage(await window.scene({ theme: 'dream', list: [['loop', -1], ['spinner', 1]] }, 24, 720, 360, 'beach'), 720, 0);
      return sheet.toDataURL('image/webp', 0.8);
    });
    const file = Buffer.from(data.split(',')[1], 'base64');
    writeFileSync(new URL('../roll3-more.webp', import.meta.url), file);
    console.log('roll3-more.webp', Math.round(file.length / 1024) + ' KB');
  }
  await browser.close();
  site.close();
}
