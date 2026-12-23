/*
 * speech.js — the iPad's built-in voice. The same file is in the Sticker Board and the Game Room
 * (tests/shared.mjs checks they match): change both together. The on/off setting is shared too.
 */
const SPEAK_KEY = 'stickerBoard.speak';
export function speechOn() {
  try {
    return localStorage.getItem(SPEAK_KEY) !== 'off';
  } catch {
    return true;
  }
}
export function setSpeech(on) {
  try {
    localStorage.setItem(SPEAK_KEY, on ? 'on' : 'off');
  } catch {
    // private mode: speech stays on
  }
}
let voice = null;
function findVoice() {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  voice =
    voices.find((v) => /^en[-_]CA/i.test(v.lang)) ||
    voices.find((v) => /^en[-_]US/i.test(v.lang) && /samantha|ava|allison|karen/i.test(v.name)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    null;
}
if (typeof window !== 'undefined' && window.speechSynthesis) {
  findVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', findVoice);
}
export function say(text) {
  if (!text || !speechOn() || !window.speechSynthesis) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.lang = voice?.lang || 'en-US';
    u.rate = 0.92;
    u.pitch = 1.08;
    window.speechSynthesis.speak(u);
  } catch {
    // no voice on this device
  }
}
export const hush = () => {
  try {
    window.speechSynthesis?.cancel();
  } catch {}
};
