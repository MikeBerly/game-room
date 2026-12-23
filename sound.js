/*
 * sound.js — the one place sound starts from. The same file is in the Sticker Board and the Game Room
 * (tests/shared.mjs checks they match): change both together.
 *
 *   getAudio()    the app's one AudioContext, woken up if the iPad put it to sleep (or null)
 *   freshAudio()  throw it away and start a new one (after using the microphone, Safari needs this)
 *   audioMode(t)  'playback' (normal) or 'play-and-record' (while recording)
 */
let ctx = null;
let mode = 'playback';

export function audioMode(type) {
  mode = type;
  try {
    // 'playback' plays through the speaker even when the iPad is set to silent.
    if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type;
  } catch {}
}

export function getAudio() {
  audioMode(mode);
  try {
    if (!ctx || ctx.state === 'closed') ctx = new (window.AudioContext || window.webkitAudioContext)();
    // After the app has been in the background, iPad leaves sound 'suspended' or 'interrupted': wake it up.
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch {
    ctx = null;
  }
  return ctx;
}

export async function freshAudio() {
  try {
    await ctx?.close();
  } catch {}
  ctx = null;
  return getAudio();
}

if (typeof document !== 'undefined') {
  // iPad only allows sound after a tap, so warm up on every touch (a silent blip unlocks it for good).
  document.addEventListener(
    'pointerdown',
    () => {
      const c = getAudio();
      if (!c || c.__unlocked) return;
      try {
        const src = c.createBufferSource();
        src.buffer = c.createBuffer(1, 1, 22050);
        src.connect(c.destination);
        src.start(0);
        c.__unlocked = true;
      } catch {}
    },
    { passive: true, capture: true }
  );
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ctx) ctx.resume?.().catch(() => {});
  });
}
