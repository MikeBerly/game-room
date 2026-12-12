# 🎮 Game Room

The kids' games, moved out of the Sticker Board into their own app: Roll Along, Fruit Hop, the fish tank,
dress up, the number, letter and puzzle games, and the games to play together on two devices.

- **Who's playing?** Each player has their own progress. Players are separate from the Sticker Board's
  kids; the first time, the list starts from them (same ids, so their game progress comes along).
- **Grown-up settings** (⚙️, behind a sum): add, edit, reorder or remove players; sounds and spoken
  instructions per device; sign out.
- **Syncing** uses the same Firebase project and sign-in as the Sticker Board (`firebase-config.js`).
  Players and progress backups are small records in `families/family/live/…`.

## Files

| File | What it does |
|---|---|
| `index.html`, `styles.css`, `app.js` | the page, its look, and the Game Room's own screens |
| `store.js`, `cloud.js` | where things are saved (this device, or Firebase) |
| `games.js` | the games menu and the small games |
| `roll.js`, `roll-tracks.js`, `hop.js`, `tank.js`, `dressup.js`, `together.js`, `together2.js`, `ispy.js`, `race.js`, `fish.js` | the bigger games (unchanged from the Sticker Board) |
| `sw.js`, `manifest.webmanifest`, `icon*` | home-screen app and offline support |

## Testing on this computer

Set `firebaseConfig` to `null` in `firebase-config.js` (saves on this device only), serve the folder, and
open it in a browser. Put the real config back before uploading.
