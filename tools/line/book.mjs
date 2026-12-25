// The book of guesses: how a voice is kept, shown and taken down. The functions in api/ and the voice-note tool share it.
//
//   line/<id>.json    everything about one guess            line/<id>.<wav|mp3|ogg|m4a>    its sound
//   line-shown.json   what visitors may see, in order, made again after every change
//
// A guess is 'waiting' until the owner says yes, then 'shown'. Taking it down deletes the sound and the words.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { store } from '../../api/_store.js';
import { hush } from '../../public/line/hush.js';
export { hush };

export const hash = text => createHash('sha256').update(String(text)).digest('hex');
export const same = (a, b) => { const x = Buffer.from(hash(a)), y = Buffer.from(hash(b)); return timingSafeEqual(x, y); };
const ID = /^g[\w-]{6,20}$/, KIND = { 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/wav': 'wav' };
export const pack = loud => Buffer.from(loud.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255))).toString('base64');

// Loudness from 0 to 1 every 20 ms, on the same scale the page uses: -52 dB is silence and -14 dB a full voice.
export function loudness(pcm, rate) { const hop = Math.round(rate / 50), out = []; for (let i = 0; i < pcm.length; i += hop) { let e = 0; const end = Math.min(i + hop, pcm.length); for (let j = i; j < end; j++) e += pcm[j] ** 2; out.push(Math.min(1, Math.max(0, (20 * Math.log10(Math.sqrt(e / (end - i)) + 1e-7) + 52) / 38))); } return out; }
export function readWav(b) { // 16-bit mono
  if (b.toString('latin1', 0, 4) !== 'RIFF') return null; let at = 12, rate = 16000, wide = 1;
  while (at + 8 <= b.length) { const name = b.toString('latin1', at, at + 4), size = b.readUInt32LE(at + 4); if (name === 'fmt ') { wide = b.readUInt16LE(at + 10); rate = b.readUInt32LE(at + 12); if (b.readUInt16LE(at + 22) !== 16) return null; } if (name === 'data') { const n = Math.floor(Math.min(size, b.length - at - 8) / 2 / wide), pcm = new Float32Array(n); for (let i = 0; i < n; i++) pcm[i] = b.readInt16LE(at + 8 + i * 2 * wide) / 32768; return { pcm, rate }; } at += 8 + size + (size & 1); }
  return null;
}

// Lays words along the loud parts by their length, for when nobody has timed them.
export function along(words, loud) {
  if (!loud.some(v => v > .16)) loud = new Array(Math.max(100, loud.length)).fill(.5);          // nobody knows how loud it was: spread them evenly
  const sum = [0]; for (const v of loud) sum.push(sum.at(-1) + (v > .16 ? v ** .5 : 0)); const all_ = sum.at(-1) || 1, letters = words.reduce((s, w) => s + [...w].length + 1, 0); let done = 0;
  // The moment when this much of the voice has been heard. A word begins after a pause, and ends before one.
  const at = (u, begins) => { const x = u * all_; let i = sum.findIndex(v => begins ? v > x + 1e-6 : v >= x - 1e-6); if (i < 1) i = begins ? sum.length - 1 : 1; return (i - 1 + Math.max(0, Math.min(1, (x - sum[i - 1]) / (sum[i] - sum[i - 1] || 1)))) * .02; };
  return words.map(w => { const a = at(done / letters, true); done += [...w].length + 1; return [w, +a.toFixed(3), +Math.max(a + .08, at((done - .5) / letters)).toFixed(3)]; });
}

export async function keep({ sound, type, ...guess }) { // gives back the key that takes it down again; only its hash is kept
  const id = 'g' + randomBytes(6).toString('base64url').replace(/[-_]/g, 'x'), key = randomBytes(15).toString('base64url'), file = `line/${id}.${KIND[type] || 'wav'}`;
  if (!guess.agreed?.adult || !guess.agreed?.public) throw new Error('nobody agreed to this voice being kept');
  await store.put(file, new Uint8Array(sound)); await store.put(`line/${id}.json`, { id, at: new Date().toISOString(), state: 'waiting', name: '', ...guess, file, type: KIND[type] ? type : 'audio/wav', key: hash(key) }); if (guess.state === 'shown') await publish(); return { id, key };
}
export const read = async id => ID.test(id) ? store.get(`line/${id}.json`) : null;
export async function all() { const names = (await store.list('line')).filter(f => f.endsWith('.json')), books = await Promise.all(names.map(f => store.get(f))); return books.filter(Boolean).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.at < b.at ? -1 : 1)); }
export const seen = g => ({ id: g.id, lang: g.lang, text: g.text, english: g.english || '', name: g.name || '', words: g.words, seconds: g.seconds, loud: g.loud, ...(g.practice && { practice: true }) });
export async function publish() { const shown = (await all()).filter(g => g.state === 'shown').map(seen); await store.put('line-shown.json', shown); return shown; }
// Once the line is closed, nobody can add to it.
export const state = async () => ({ closed: false, ...await store.get('line-state.json') });
export const close = closed => store.put('line-state.json', { closed });
export const shown = async () => await store.get('line-shown.json') || [];
export async function change(id, how) { const g = await read(id); if (!g) return null; Object.assign(g, how); await store.put(`line/${id}.json`, g); await publish(); return g; }
export async function takeDown(id) { const g = await read(id); if (!g) return false; await store.remove(g.file); await store.remove(`line/${id}.json`); await publish(); return true; }
export const sound = g => store.get(g.file);
// How many times something that costs credits has happened today, for the whole site. Every running copy of the site forgets on its own, so the count lives in the store.
export async function oneMore(what, most) { const day = new Date().toISOString().slice(0, 10), name = `line-count-${what}.json`, was = await store.get(name).catch(() => null), n = was?.day === day ? was.n : 0; if (n >= most) return false; await store.put(name, { day, n: n + 1 }); return true; }
