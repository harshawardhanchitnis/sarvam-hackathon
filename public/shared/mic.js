// One microphone for everything on a page: loudness for the drawing, a WAV for Saaras, and the stream itself.
//
//   const mic = await openMic();                  // inside a tap; asks the person
//   mic.level()                                   // 0 to 1, how loud it is right now: read it once a frame
//   mic.record();  ...  const clip = await mic.stop();
//   clip.wav      a 16 kHz mono WAV Blob, 30 seconds at most
//   clip.seconds, clip.loud   loudness 0 to 1 every 20 ms, for drawing it again later
//   mic.close();
const HOP = 0.02, BEFORE = 0.3, AFTER = 0.2, MOST = 29.5;
const WORKLET = `registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(1024); this.n = 0; }
  process([input]) { const x = input[0]; if (x) for (let i = 0; i < x.length; i++) { this.b[this.n++] = x[i]; if (this.n === 1024) { this.port.postMessage(this.b, [this.b.buffer]); this.b = new Float32Array(1024); this.n = 0; } } return true; }
});`;
// -52 dB is silence and -14 dB is a full voice held close; between them it is a straight line in decibels.
export const loudness = rms => Math.min(1, Math.max(0, (20 * Math.log10(rms + 1e-7) + 52) / 38));

export async function openMic({ ctx = new AudioContext(), audio = {} } = {}) {
  if (navigator.audioSession) navigator.audioSession.type = 'play-and-record';          // iPhone: keeps our own voice loud
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: { ideal: true }, noiseSuppression: { ideal: false }, autoGainControl: { ideal: false }, channelCount: { ideal: 1 }, ...audio } });
  await ctx.resume();
  const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(), buf = new Float32Array(1024); an.fftSize = 1024; src.connect(an);
  const code = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(code); URL.revokeObjectURL(code);
  const tap = new AudioWorkletNode(ctx, 'tap', { numberOfInputs: 1, numberOfOutputs: 1 }), mute = ctx.createGain(); mute.gain.value = 0; src.connect(tap); tap.connect(mute).connect(ctx.destination);
  let kept = [], n = 0, on = false, full = null, now = 0;
  tap.port.onmessage = ({ data }) => {
    kept.push(data); n += data.length;
    if (!on) { while (n - kept[0].length > BEFORE * ctx.sampleRate) n -= kept.shift().length; }
    else if (n >= MOST * ctx.sampleRate) full?.();
  };
  return {
    stream, ctx,
    level() { an.getFloatTimeDomainData(buf); let e = 0; for (const v of buf) e += v * v; const v = loudness(Math.sqrt(e / buf.length)); now += (v - now) * (v > now ? 0.6 : 0.2); return now; },
    record({ onFull } = {}) { on = true; full = () => { full = null; onFull?.(); }; },
    async stop() {
      await new Promise(r => setTimeout(r, AFTER * 1000));
      const pcm = new Float32Array(n); let at = 0; for (const k of kept) { pcm.set(k, at); at += k.length; }
      kept = []; n = 0; on = false; full = null;
      const x = to16k(pcm, ctx.sampleRate), hop = HOP * 16000, loud = [];
      for (let i = 0; i < x.length; i += hop) { let e = 0; const end = Math.min(i + hop, x.length); for (let j = i; j < end; j++) e += x[j] * x[j]; loud.push(+loudness(Math.sqrt(e / (end - i))).toFixed(3)); }
      return { wav: toWav(x, 16000), seconds: x.length / 16000, loud };
    },
    close() { stream.getTracks().forEach(t => t.stop()); src.disconnect(); tap.port.onmessage = null; tap.disconnect(); },
  };
}
export function to16k(x, rate) {                                     // a windowed-sinc low-pass, so high sounds do not fold down
  if (rate === 16000) return x;
  const step = rate / 16000, cut = Math.min(0.5, 0.46 / step), half = Math.ceil(16 * Math.max(1, step)), out = new Float32Array(Math.floor(x.length / step));
  for (let i = 0; i < out.length; i++) {
    const c = i * step, a = Math.ceil(c - half), b = Math.floor(c + half); let s = 0, w = 0;
    for (let j = a; j <= b; j++) { const d = j - c, p = 2 * Math.PI * cut * d, h = (Math.abs(p) < 1e-6 ? 1 : Math.sin(p) / p) * (0.5 + 0.5 * Math.cos(Math.PI * d / (half + 1))); w += h; if (j >= 0 && j < x.length) s += x[j] * h; }
    out[i] = s / w;
  }
  return out;
}
export function toWav(x, rate) {
  const v = new DataView(new ArrayBuffer(44 + x.length * 2)), text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
  return new Blob([v], { type: 'audio/wav' });
}
