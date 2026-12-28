/*
 * hop3-ow.js — "Ow!": what a runner says when it bumps into something. A cartoon voice, or your own, recorded with the iPad.
 *
 *   const ow = owBox({ audio, own: () => data url or null, note })
 *   ow.say(pitch, mine)      now (mine: the recording, if there is one)
 *   ow.load()                gets the recording ready
 *   ow.record({ tick })      records one, up to four seconds: returns the data url, or null when it didn't work.
 *                            tick(seconds left) while it listens, note(words) when there is something to tell
 *   ow.recording, ow.enough()    stops sooner
 */
import { getAudio, freshAudio, audioMode } from './sound.js';

const LONG = 4000, MAX = 3.5, LEVEL = 0.28, BOOST = 18; // how long to record (ms) and to play (s); how loud it should be, and how far a quiet one is turned up
const BIG = 600000; // characters: more than that isn't kept

export function owBox({ own, note = () => {} }) {
  let ac = null, made = null, of = null, loading = null, stopNow = null;
  const audio = () => { try { ac = getAudio(); } catch {} return ac; };

  /** A sawtooth "voice" through two moving vowel filters: "aah" sliding to "ooo" makes "ow". */
  function cartoon(p) {
    const t = ac.currentTime, d = 0.5, o = ac.createOscillator(), out = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(300 * p, t); o.frequency.linearRampToValueAtTime(430 * p, t + 0.07); o.frequency.exponentialRampToValueAtTime(220 * p, t + d);
    vib.frequency.value = 7; vg.gain.value = 10 * p; vib.connect(vg).connect(o.frequency);
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.9, t + 0.03); out.gain.setValueAtTime(0.9, t + d * 0.55); out.gain.exponentialRampToValueAtTime(0.001, t + d);
    for (const [f0, f1, gain, q] of [[820, 340, 1, 7], [1250, 680, 0.55, 8], [2600, 2350, 0.12, 6]]) {
      const bp = ac.createBiquadFilter(), g = ac.createGain();
      bp.type = 'bandpass'; bp.Q.value = q;
      bp.frequency.setValueAtTime(f0 * p ** 0.3, t); bp.frequency.setValueAtTime(f0 * p ** 0.3, t + 0.08); bp.frequency.exponentialRampToValueAtTime(f1 * p ** 0.3, t + d * 0.85);
      g.gain.value = gain; o.connect(bp).connect(g).connect(out);
    }
    out.connect(ac.destination);
    o.start(t); vib.start(t); o.stop(t + d + 0.05); vib.stop(t + d + 0.05);
  }
  async function decode(url) {
    audio();
    const ab = await (await fetch(url)).arrayBuffer(), buf = await new Promise((res, rej) => ac.decodeAudioData(ab, res, rej)), ch = buf.getChannelData(0);
    // without the quiet bits at either end
    let peak = 0;
    for (let i = 0; i < ch.length; i++) peak = Math.max(peak, Math.abs(ch[i]));
    const th = peak * 0.08;
    let a = 0, b = ch.length - 1;
    while (a < b && Math.abs(ch[a]) < th) a++;
    while (b > a && Math.abs(ch[b]) < th) b--;
    // how loud the shout is overall (not just its loudest instant)
    let sum = 0;
    for (let i = a; i <= b; i++) sum += ch[i] * ch[i];
    return { buf, peak, rms: Math.sqrt(sum / Math.max(1, b - a + 1)), start: Math.max(0, a / buf.sampleRate - 0.04), len: Math.min(MAX, (b - a) / buf.sampleRate + 0.2) };
  }
  function load() {
    const url = own();
    if (!url) { made = of = null; return null; }
    if (of === url && (made || loading)) return loading;
    of = url; made = null;
    return (loading = decode(url).then((r) => { if (of === url) made = r; }).catch(() => {}).finally(() => { loading = null; }));
  }
  /** Anything louder than full volume is rounded off instead of crackling: straight up to 0.7, then a soft bend. */
  let curve = null;
  function limiter() {
    if (!curve) { curve = new Float32Array(2048); for (let i = 0; i < 2048; i++) { const x = ((i / 2047) * 2 - 1) * 2, m = Math.abs(x); curve[i] = Math.sign(x) * (m < 0.7 ? m : 0.7 + 0.28 * Math.tanh((m - 0.7) / 0.28)); } }
    const half = ac.createGain(), w = ac.createWaveShaper();
    half.gain.value = 0.5; w.curve = curve; w.oversample = '2x'; half.connect(w); w.connect(ac.destination);
    return half;
  }
  function say(pitch = 1, mine = false) {
    if (!audio()) return;
    try {
      if (!mine || !made) return cartoon(pitch);
      const s = ac.createBufferSource(), g = ac.createGain(), c = ac.createDynamicsCompressor(), out = ac.createGain();
      s.buffer = made.buf;
      g.gain.value = Math.min(BOOST, Math.max(1, LEVEL / Math.max(made.rms || made.peak / 4, 0.004)));
      c.threshold.value = -20; c.knee.value = 8; c.ratio.value = 8; c.attack.value = 0.003; c.release.value = 0.25; out.gain.value = 1.6;
      s.connect(g).connect(c).connect(out).connect(limiter());
      s.start(0, made.start, made.len);
    } catch {}
  }

  const box = {
    say, load, recording: false, enough: () => stopNow?.(),
    async record({ tick = () => {}, start = () => {} } = {}) {
      if (box.recording) { stopNow?.(); return undefined; }
      audio();
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { note("This iPad can't record here, sorry!"); return null; }
      let stream;
      audioMode('play-and-record');
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); } catch {
        audioMode('playback');
        note('The iPad needs to say yes to the microphone. Ask a grown-up to allow it, then try again.');
        return null;
      }
      box.recording = true;
      start();
      const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t)), parts = [];
      let mr;
      try { mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 64000 } : undefined); } catch { mr = new MediaRecorder(stream); }
      mr.ondataavailable = (e) => { if (e.data?.size) parts.push(e.data); };
      const done = new Promise((r) => { mr.onstop = r; }), started = new Promise((r) => { mr.onstart = r; setTimeout(r, 800); });
      mr.start();
      await started; // (the time starts once the microphone is listening)
      await new Promise((r) => {
        let left = Math.round(LONG / 1000);
        tick(left);
        const iv = setInterval(() => tick(--left), 1000), to = setTimeout(finish, LONG);
        function finish() { clearInterval(iv); clearTimeout(to); stopNow = null; r(); }
        stopNow = finish;
      });
      try { mr.stop(); } catch {}
      await done;
      stream.getTracks().forEach((t) => t.stop());
      box.recording = false;
      // back to full volume from the speaker: that needs a fresh audio player
      audioMode('playback');
      ac = await freshAudio();
      const blob = new Blob(parts, { type: mr.mimeType || type || 'audio/mp4' }), url = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = () => r(null); f.readAsDataURL(blob); });
      let got = null;
      if (url && url.length < BIG) { try { got = await decode(url); } catch {} }
      if (!got || got.peak < 0.02) { note("I couldn't hear an Ow! Try again, nice and loud."); return null; }
      of = url; made = got;
      return url;
    },
    stop() { stopNow?.(); audioMode('playback'); },
  };
  return box;
}
