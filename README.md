# 🎮 Game Room

The kids' games, moved out of the Sticker Board into their own app: Roll Along, Fruit Hop, the fish tank,
dress up, the number, letter and puzzle games, the games to play together (two or more kids each on their own device,
at the same time or by turns), a shared garden, and a weekly challenge.

- **Who's playing?** Each player has their own progress. Players are separate from the Sticker Board's
  kids; the first time, the list starts from them (same ids, so their game progress comes along).
- **Grown-up settings** (⚙️, behind a sum): add, edit, reorder or remove players; sounds and spoken
  instructions per device; sign out.
- **Syncing** uses the same Firebase project and sign-in as the Sticker Board (`firebase-config.js`).
  The games' records (players, progress backups, playing together) live in the family's **Game Club**,
  `clubs/{clubId}/live/…`. The first family device to open the Game Room makes the club and copies in the
  records from before it (`families/family/live/…`).
- **Friends' devices:** ⚙️ Settings → 👫 Friends' devices has a join link to send to a friend's grown-up.
  Their device picks a name and picture and asks to join (no email or password); a grown-up here taps
  Approve. An approved device sees only its own player, plays together with everyone, and can never reach
  the Sticker Board. Remove a device there at any time.
- **Firebase setup for friends' devices** (one time): Authentication → Sign-in method → turn on
  **Anonymous**; and publish the Game Club rules (in the Sticker Board folder's `firestore.rules`, which
  stays off GitHub because it holds the parents' emails). Until then, everything works as before, minus
  friends' devices.

## Files

| File | What it does |
|---|---|
| `index.html`, `styles.css`, `app.js` | the page, its look, and the Game Room's own screens |
| `store.js`, `cloud.js` | where things are saved (this device, or Firebase) |
| `games.js` | the games menu (favourites first, then four groups) and the small games. Each bigger game's file loads the first time it's opened |
| `progress.js` | backs up scores, levels and looks to `progress-{playerId}`, so a new iPad gets them back. Add new games to its `PARTS` |
| `sound.js`, `speech.js` | sound and the spoken voice. The same files are in the Sticker Board: change both together |
| `tests/` | `npm test` checks the files, the backup, Roll Along's long tracks and 3D levels (a bot rolls them), air hockey and Rescue Team (pretend children play every table and every mission) and opens every screen. GitHub runs it on every change |
| `roll-steer.js` | How a finger rolls the ball, picked by each player: 👉 Point (the ball rolls to your finger; a finger on the ball stops it), 👋 Swipe (push it along and it keeps rolling) or 🕹️ Stick (slide from anywhere). Used by Roll Along, Roll together and Rescue Team. Roll Along also has a 🛟 Helper that keeps the ball on the track; best times only count without it |
| `roll3-play.js` and the other `roll3-*.js` | 🟠 Roll Along's 3D worlds, drawn with WebGL 2: 🧸 Toy Town, 🍭 Sweet Hills, 🏔️ Snowy Peaks, 🤖 Robot Works, 🚀 Star Station, 🎵 Dream Sky (the hardest: paint to mix, tiles to remember, mazes, flying, and a tune that the ball plays; `-dream`, `-tricks`) and, for little ones, 🦕 Dino Valley (numbers, no times, the helper always on). Six levels each, all open. On a level they've finished, a see-through silver, golden or champion ball rolls along to race (`-race`, `-racers`). 🌈 The Forever Road (`-pieces`): a road that's new every day and the same for everybody, stretch after stretch, three hearts, and flags where friends got to. 🛠️ My Roads (`-maker`): they join up pieces into a road of their own, and can share it. `-levels` lists the levels, `-build` lays out the road, `-things` holds the obstacles, `-sim` the rules of rolling, `-draw`, `-props` and `-themes` the look, `-sound` the sounds, `-balls` the balls that coins buy. Coins come from the road, hoops, gems and knocked-over blocks. A device without WebGL 2 only gets the older tracks. After changing a level: `node tests/roll3-record.mjs toy1` (a robot plays it, and sets the medal times) `node tests/roll3-race.mjs toy1` (the balls to race) and `node tests/roll3-pics.mjs toy` (its picture in the menu). After changing a piece: `node tests/roll3-record.mjs pieces`. To see where a level is harder than it was meant to be: `node tests/roll3-child.mjs six toy1` (a pretend almost six-year-old, slow to react and with a wobbly finger, plays it; `four+help` for a younger one with the helper) |
| `roll.js`, `roll-tracks.js` | 🟠 Roll Along's menu, saving, ghosts and win screens, and its older tracks (🟠 Classic in the menu). Worlds 1 to 4 came from the Sticker Board. 🗼 Sky Tower (World 5: lifts that go up by themselves or when you ride them, sliding lifts, bridges that rise at a button) and 🌀 Twisty Turns (World 6: hairpin bends, climbing wiggles, icy and crumbling curves, sliding curvy bridges) are open from the start: six long tracks each (about 2 to 4 minutes, a checkpoint between every part), each with 3 hidden gems 💎 and a secret present 🎁 off the main path. Gems and presents unlock balls, hats and trails and are saved as soon as they're found (and backed up with the rest). Finding 12 gems in a world opens its secret bonus track. These tracks are checked by a headless bot that follows each chunk's `route` (`tests/`) |
| `hop.js`, `tank.js`, `dressup.js`, `together.js`, `together2.js`, `ispy.js`, `race.js`, `fish.js` | the bigger games (unchanged from the Sticker Board) |
| `together3.js` | Draw & guess (alone: Peekaboo pictures), Four in a row and Treasure Island: play live or by turns. Four in a row and Tic-tac-toe from the Play menu: play the robot, or someone else on the same iPad |
| `hockey.js` and the other `hockey-*.js` | 🏒 Air hockey, on a table drawn with Roll Along's WebGL 2 code (a device without it gets a table seen from above: `-flat`). Eight to play against with three tables each, all open; three stars a table, a crown for winning on Zoom, and new pucks, paddles and goal parties for stars. 🔥 Streak: how many wins in a row. 🔢 Number shoot (`-numbers`): hit the number you hear, count up and down, small sums. 🎯 Trick shots (`-tricks`, `-puzzles`): 32 tables to solve with one slingshot. 👥 Two to four round one iPad (`-around`). `-sim` holds the rules, `-things` what is on the tables, `-tables` the players and their tables, `-robots` how they play, `-play` the moving picture, fingers and replay, `-draw`, `-looks`, `-folk` and `-fx` the look, `-kit` what stars bring, `-sound` the sounds. To see how hard the tables are: `node tests/hockey-kids.mjs fast four,six,grown` (pretend players; `ease` in `hockey-tables.js` makes a table kinder) |
| `airhockey.js` | 🏒 Air hockey on two or more iPads: everyone sees their own half, and the puck goes through a rainbow curtain to the next iPad |
| `hoops.js` | 🏀 Hoops: aim, then stop the power bar in the green band (it moves with distance). 🌍 Around the World (5 spots, make it to move on; together: take turns, first around wins) and ⏱️ the 60-second race (together: everyone shoots at once, scores saved at most every 2 seconds). Easy and Hard; best scores kept on the device. From the Play menu, others on the same iPad can join (pass it back and forth) |
| `wobble.js` | 🌉 Wobble Bridge: keep a wobbly plank level by dragging things onto it and walking left and right. Three worlds of 8 levels: 🌊 Pond (seagulls, wind, rolling fruit, jumping fish), 🐊 Crocodile River (balloons that lift, crocodile snaps, an icy plank) and 🌋 Volcano (a sliding post, fireballs, carrying presents across). 3 hearts a level, stars unlock hats and plank styles, plus Endless. The character is the player's emoji, their Dress up look or a Monster Zoo monster (the zoo is read once). Saved on the device and backed up |
| `genius.js`, `genius-levels.js`, `genius-maker.js` | 🧠 Worm Genius: hard worm puzzles where worms only go forward. Four groups, all open, each a bit harder than the last, and a few that are nearly impossible; quick solvers jump ahead; a crown for the fewest moves possible. A puzzle a day for the whole family, puzzles in the shape of the letters of everyone's names, and a puzzle maker with a shelf to share them. 📈 For grown-ups shows how long each puzzle took and how many hints it needed |
| `worms.js`, `worms-levels.js` | 🪱 Wiggly Worms: the gentle one. Worms can be pulled by both ends, so nothing goes wrong for good. Starts with one worm on a tiny board; the last three worlds (🚧 Traffic Jam, 🔐 Treasure Cave, 🌋 One Way) are tricky |
| `worms-board.js`, `worms-rules.js`, `worms-solve.js`, `worms-rate.js`, `worms-make.js`, `worms-shapes.js` | what the worm games share: the board you drag on, the rules, the solver (hints and dead ends), how hard a puzzle feels, the puzzle inventor, and the shapes |
| `tools/worm-finder.mjs`, `tools/worm-picker.mjs` | find new Worm Genius puzzles and choose the levels from them (not part of the app). To make the game harder or easier, change the feels in the picker's `PLAN` |
| `puzzles.js` | 🔗 Color Paths (join matching dots, fill every square) and 🚰 Pipe Spin (turn pieces until everything joins up), with three looks: 🌸 Garden, 🚂 Trains and 🏎️ a black-and-yellow Race Track (a train or race car drives the finished network). Levels are made from a seed, 5 packs of 24 that get bigger; progress saved on the device |
| `dino.js`, `dino-art.js` | 🦕 Dinosaurs: five games for the youngest players, and the ten dinosaurs they use (also as a character) |
| `adventure.js` | 🗺️ My adventure: a path through six lands that strings the games together, with a surprise at each stop |
| `hero.js` | 🌟 My character: one character per player (their picture, their Dress up look or a monster) that shows up in Roll Along, Rescue Team, Fruit Hop, Wobble Bridge and the garden |
| `learn.js` | 🔢 The number and letter games. Up to 8 levels each, growing with the player: counting in tens, taking away, patterns, rhymes, building words, reading short sentences |
| `rescue3.js` and the other `rescue3-*.js` | 🚒 Rescue Team, on Roll Along's 3D roads: one player rolls the ball, the other presses big buttons that lower bridges, call ferries, open gates, put out fires and count, to bring lost friends home. 24 missions in eight places with three friends in each, all open, and 🎁 surprise rescues that are made up (`-missions`; the same number always gives the same one). Alone you do both, or Beep the robot rolls or presses for you (`-robot`). On two or more iPads one rolls and the others press (`-duo`: about 40 small writes a minute; in between, the other iPads work out where the ball rolls). Everybody who was rescued lives in 🏡 the friends' park (`-park`), and more friends mean more horns. `-build` lays the roads and has the rules, `-machines` is what the buttons do, `-looks` how that looks, `-words` what is said. Nothing is timed, nobody falls off, and a finger that is only ever ahead of the ball gets everywhere: the tests check that, with pretend children who let go, roll back and press anything |
| `rescue.js`, `rescue-tracks.js` | the first Rescue Team, for devices that can't draw 3D. Uses Roll Along's screen |
| `marble.js`, `marble-sim.js`, `marble-levels.js` | 🔮 Marble Run: drag ramps, trampolines, fans, lifts and magic doors onto the board and let the marble roll. 24 puzzles, and Build my own (machines are saved, backed up, and can be shared with the club) |
| `garden.js` | 🌷 Our garden: one garden the whole Game Club grows together over days |
| `trophies.js`, `week.js` | 🏆 a weekly challenge for everyone in the Game Club, and a trophy shelf; and which week it is |
| `sw.js`, `manifest.webmanifest`, `icon*` | home-screen app and offline support |

## Testing on this computer

Set `firebaseConfig` to `null` in `firebase-config.js` (saves on this device only), serve the folder, and
open it in a browser. Put the real config back before uploading.
