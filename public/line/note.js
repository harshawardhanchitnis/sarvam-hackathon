// A voice note somebody sent: the silence cut off both ends, the volume evened out, and a WAV made of it for Saaras.
//   const { sound, type, seconds } = await openNote(file)         type is audio/wav, or the file's own when this browser can't open it
import { loudness, to16k, toWav } from '../shared/mic.js';
const RATE = 16000, HOP = RATE / 50, MOST = 29;

// Where someone is really speaking: louder than a third of the loud part, with a little room on each side. In seconds, or null.
export function speaking(loud) {
  const top = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * .95)] || 0, on = loud.map(v => v > Math.max(.10, top * .30)); let a = on.findIndex((v, i) => v && on[i + 1] && on[i + 2]), b = on.findLastIndex((v, i) => v && on[i - 1]);
  if (a < 0 || b <= a) return null; return [Math.max(0, a * .02 - .14), Math.min(loud.length * .02, b * .02 + .24)];
}
const power = x => { const out = []; for (let i = 0; i < x.length; i += HOP) { let e = 0; const end = Math.min(i + HOP, x.length); for (let j = i; j < end; j++) e += x[j] * x[j]; out.push(e / (end - i)); } return out; };
// A whisper and a shout come out equally loud. Nothing goes over the top: the last bit is bent, not cut.
export function even(x) {
  const e = power(x), top = [...e].sort((a, b) => a - b)[Math.floor(e.length * .9)] || 0, said = e.filter(v => v > top * .06), level = Math.sqrt(said.reduce((s, v) => s + v, 0) / (said.length || 1)), gain = level ? Math.min(20, .11 / level) : 1;
  return x.map((v, i) => { const y = v * gain * Math.min(1, i / (RATE * .03)), a = Math.abs(y); return a > .7 ? Math.sign(y) * (.7 + .28 * Math.tanh((a - .7) / .28)) : y; });
}
export function cut(x) { // 16,000 numbers a second in, only the voice out
  let was = 0, low = 0; const clean = x.map(v => { low = .97 * (low + v - was); was = v; return low; }), part = speaking(power(clean).map(v => loudness(Math.sqrt(v)))); if (!part) return null;
  return even(clean.slice(Math.floor(part[0] * RATE), Math.floor(Math.min(part[1], part[0] + MOST) * RATE)));
}
export async function openNote(file) {
  let b; try { b = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await file.arrayBuffer()); } catch { return { sound: file, type: /^audio\//.test(file.type) ? file.type : /\.(m4a|mp4|aac)$/i.test(file.name) ? 'audio/mp4' : /\.mp3$/i.test(file.name) ? 'audio/mpeg' : 'audio/ogg', seconds: 0 }; }
  const mono = new Float32Array(b.length); for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let i = 0; i < x.length; i++) mono[i] += x[i] / b.numberOfChannels; }
  const x = cut(to16k(mono, b.sampleRate)); if (!x) throw new Error('silent'); return { sound: toWav(x, RATE), type: 'audio/wav', seconds: x.length / RATE };
}
