// Offline support. With internet, the app always loads its newest files (so updates show up on the
// next launch); the saved copy is used only when offline or when the network is very slow.
// Bump CACHE when the list of FILES changes. Only this app's own old copies are cleared: the Sticker Board
// and the Game Room share one web address, so they share one set of saved copies.
const CACHE = 'game-room-v69';
const FILES = [
  './', './index.html', './styles.css', './app.js', './store.js', './cloud.js', './games.js', './sound.js', './speech.js', './progress.js', './icons.js', './fish.js', './ispy.js', './tank.js', './dressup.js', './drawing.js', './drawing-board.js', './drawing-parts.js', './drawing-prizes.js', './drawing-words.js', './race.js', './roll.js', './roll-party.js', './roll-steer.js', './roll-tracks.js', './roll3-balls.js', './hockey-faces.webp', './hockey-kit.webp', './hockey-tables.webp', './roll3-bots.webp', './roll3-build.js', './roll3-dino.webp', './roll3-dream.js', './roll3-dragon.js', './roll3-fire.js', './roll3-dream.webp', './roll3-dragon.webp', './roll3-draw.js', './roll3-levels.js', './roll3-maker.js', './roll3-more.webp', './roll3-pieces.js', './roll3-play.js', './roll3-props.js', './roll3-race.js', './roll3-racers.js', './roll3-road.js', './roll3-sim.js', './roll3-snow.webp', './roll3-sound.js', './roll3-space.webp', './roll3-sweet.webp', './roll3-themes.js', './roll3-things.js', './roll3-times.js', './roll3-toy.webp', './roll3-tricks.js', './hop.js', './hop3-cafe.js', './hop3-cafe-scene.js', './hop3-cards.webp', './hop3-cards2.webp', './hop3-coach.js', './hop3-draw.js', './hop3-duo.js', './hop3-faces.webp', './hop3-fruit.js', './hop3-land.js', './hop3-looks.js', './hop3-numbers.js', './hop3-orders.js', './hop3-ow.js', './hop3-road.js', './hop3-runners.js', './hop3-save.js', './hop3-sim.js', './hop3-sound.js', './hop3-stage.js', './hop3-throw.js', './hop3.js', './together.js', './together2.js', './together3.js', './monsters.js', './hockey.js', './hockey-around.js', './hockey-draw.js', './hockey-flat.js', './hockey-folk.js', './hockey-fx.js', './hockey-kit.js', './hockey-looks.js', './hockey-math.js', './hockey-numbers.js', './hockey-play.js', './hockey-puzzles.js', './hockey-quick.js', './hockey-robots.js', './hockey-sim.js', './hockey-sound.js', './hockey-tables.js', './hockey-things.js', './hockey-tricks.js', './airhockey.js', './soccer.js', './hoops.js', './wobble.js', './wobble3-cards.webp', './wobble3-cards2.webp', './wobble3-cross.js', './wobble3-duo.js', './wobble3-expert.js', './wobble3-faces.webp', './wobble3-heap.js', './wobble3-land.js', './wobble3-levels.js', './wobble3-looks.js', './wobble3-number.js', './wobble3-pile.js', './wobble3-play.js', './wobble3-save.js', './wobble3-sim.js', './wobble3-solve.js', './wobble3-sound.js', './wobble3-stage.js', './wobble3.js', './puzzles.js', './worms.js', './worms-board.js', './worms-rules.js', './worms-solve.js', './worms-rate.js', './worms-make.js', './worms-shapes.js', './worms-levels.js', './genius.js', './genius-levels.js', './genius-ways.js', './genius-maker.js', './hero.js', './dino.js', './dino-art.js', './adventure.js', './learn.js', './rescue.js', './rescue-tracks.js', './rescue3-build.js', './rescue3-duo.js', './rescue3-friends.js', './rescue3-friends.webp', './rescue3-land.js', './rescue3-looks.js', './rescue3-machines.js', './rescue3-missions.js', './rescue3-missions.webp', './rescue3-park.js', './rescue3-places.js', './rescue3-robot.js', './rescue3-scenery.js', './rescue3-sound.js', './rescue3-stage.js', './rescue3-words.js', './rescue3.js', './marble.js', './marble-sim.js', './marble-levels.js', './garden.js', './trophies.js', './week.js', './firebase-config.js',
  './marble3-balls.js', './marble3-bench.js', './marble3-build.js', './marble3-cards.webp', './marble3-dino.js', './marble3-draw.js', './marble3-duo.js', './marble3-fix.js', './marble3-fixes.js', './marble3-help.js', './marble3-land.js', './marble3-levels.js', './marble3-looks.js', './marble3-pairs.js', './marble3-play.js', './marble3-roll.js', './marble3-save.js', './marble3-sections.js', './marble3-shelf.js', './marble3-sim.js', './marble3-solve.js', './marble3-sound.js', './marble3-stage.js', './marble3-text.js', './marble3-tower.js', './marble3.js',
  './manifest.webmanifest', './icon.svg', './icon-180.png', './icon-512.png',
];
const NETWORK_WAIT_MS = 4000; // after this, fall back to the saved copy

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('game-room-') && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // The Firebase library's address includes its version, so the saved copy never goes stale.
  if (url.href.startsWith('https://www.gstatic.com/firebasejs/')) {
    e.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(e.request);
        if (cached) return cached;
        const res = await fetch(e.request);
        if (res.ok) cache.put(e.request, res.clone());
        return res;
      })
    );
    return;
  }
  if (url.origin !== location.origin) return;
  // Our own files: newest from the network, saved copy as the fallback.
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const network = fetch(e.request, { cache: 'no-cache' }).then((res) => {
        if (res.ok) cache.put(e.request, res.clone());
        return res;
      });
      const slow = new Promise((resolve) => setTimeout(resolve, NETWORK_WAIT_MS));
      try {
        const first = await Promise.race([network, slow]);
        if (first) return first;
      } catch {
        // offline: use the saved copy below
      }
      const opts = { ignoreSearch: true, ignoreVary: true };
      const cached =
        (await cache.match(e.request, opts)) ||
        (await caches.match(e.request, opts)) || // an older saved copy, if that's all there is
        (e.request.mode === 'navigate' ? (await caches.match('./', opts)) || (await caches.match('./index.html', opts)) : null);
      if (cached) return cached;
      try {
        return await network;
      } catch {
        if (e.request.mode !== 'navigate') return Response.error();
        // Offline and nothing saved: a friendly page instead of Safari's error.
        return new Response(
          '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:20px system-ui;background:#f3edff;color:#2b2238;display:grid;place-items:center;min-height:90vh;text-align:center;margin:0;padding:16px">' +
            '<div><p style="font-size:64px;margin:0">📶</p><h2>The Game Room needs the internet this time</h2><p>Connect to Wi-Fi, then open it again. After that it works offline.</p>' +
            '<button onclick="location.reload()" style="font:inherit;font-weight:800;padding:14px 28px;border-radius:999px;border:0;background:#7c3aed;color:#fff">Try again</button></div>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
    })
  );
});
