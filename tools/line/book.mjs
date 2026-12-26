// The book of guesses: how a voice is kept, shown and taken down. The functions in api/ and the voice-note tool share it.
//
//   line/<id>.json    everything about one guess            line/<id>.<wav|mp3|ogg|m4a>    its sound
//   line-shown.json   what visitors may see, in order
//   line-count.json   how many guesses came in today, and in all
//   line-gone.json    the ids of those taken down, so that they go from the other book too (see sync.mjs)
//
// A guess is 'waiting' until the owner says yes, then 'shown'. Taking it down deletes the sound and the words.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readdir, rm } from 'node:fs/promises';
import { store } from '../../api/_store.js';
import { forget, Refusal } from '../../api/_http.js';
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

// Lays words along the voice, for when nobody has timed them. Of all the ways to cut the sound into that many words it takes the likeliest one: each
// word about as long as its letters ask for, a pause between words and not inside one, and a laugh or a cough before or after them left alone.
const HOLD = /…|\.\.\.|[~〜]/, size = w => { let n = .5; for (const c of w.replace(/\b[A-Z]{2,5}\b/g, m => '0'.repeat(m.length))) n += /\p{Nd}/u.test(c) ? 2 : /\p{Script=Latin}/u.test(c) ? .55 : /\p{L}/u.test(c) ? 1 : /[्்్್്੍્্୍]/u.test(c) ? -.5 : 0; return Math.max(1, n); };
export function along(words, loud) {
  if (!words.length) return []; if (!loud.some(v => v > .16)) loud = new Array(Math.max(100, loud.length)).fill(.5);          // nobody knows how loud it was: spread them evenly
  const N = loud.length, W = words.length, sorted = [...loud].sort((a, b) => a - b), low = sorted[N * .08 | 0], high = sorted[N * .9 | 0], hushed = Math.max(.16, Math.min(.4, low + .22 * (high - low)));
  const said = [0], torn = [0], run = new Array(N).fill(0); for (let i = 0; i < N; i++) said.push(said[i] + (loud[i] > hushed ? 1 : 0));
  for (let i = 0, j; i < N; i = j) { j = i + 1; const quiet = loud[i] <= hushed; while (j < N && (loud[j] <= hushed) === quiet) j++; if (quiet) run.fill(j - i, i, j); }
  for (let i = 0; i < N; i++) torn.push(torn[i] + (run[i] > 5 ? .16 : 0));                     // a tenth of a second is only a t or a k
  const total = said[N], sizes = words.map(size), all_ = sizes.reduce((a, b) => a + b), loose = words.map(w => HOLD.test(w) ? .25 : 1), can = [], long = Math.min(N, Math.max(150, Math.ceil(4 * N / W)));
  for (let i = 0; i <= N; i++) if (i === 0 || i === N || (loud[i] > hushed) !== (loud[i - 1] > hushed) || (loud[i] > hushed && (N < 500 || i % 2 === 0))) can.push(i);
  const K = can.length, open = i => i < N && loud[i] > hushed, shut = i => i > 0 && loud[i - 1] > hushed, aside = v => v ? .008 * v - .3 : 0; let best = { cost: Infinity };
  for (const pace of [.07, .085, .1, .12, .145, .175, .21, .26, .32, total * .02 / all_]) {
    // cost[k]: the best way to have the words so far end at can[k]. from[w][k] is where that word began, and before[w][k] where the one before it ended.
    let cost = new Float64Array(K).fill(Infinity); const from = [], before = [], prior = Math.log(pace / .13) ** 2 * (.5 + .25 * W);
    for (let w = 0; w < W; w++) {
      const next = new Float64Array(K).fill(Infinity), f = new Int32Array(K).fill(-1), b = new Int32Array(K).fill(-1), start = new Float64Array(K).fill(Infinity), was = new Int32Array(K).fill(-1);
      for (let k = 0; k < K; k++) { const i = can[k]; if (!open(i)) continue;
        if (!w) start[k] = said[i] === 0 ? 0 : i && run[i - 1] >= 8 && loose[0] === 1 ? aside(said[i]) : Infinity;             // what came before a pause may not have been a word, unless somebody wrote "umm…"
        else { if (shut(i) && cost[k] < Infinity) { start[k] = cost[k] + .03 + .15 * loud[i]; was[k] = k; } if (k && !shut(i) && cost[k - 1] < start[k]) { start[k] = cost[k - 1] + (run[i - 1] > 5 ? 0 : .12); was[k] = k - 1; } } }
      for (let k = 0; k < K; k++) if (start[k] < Infinity) for (let m = k + 1; m < K && can[m] - can[k] <= long; m++) { if (!shut(can[m])) continue; const d = said[can[m]] - said[can[k]]; if (d < 3) continue;
        const c = start[k] + 3 * loose[w] * Math.log(d * .02 / (sizes[w] * pace)) ** 2 + torn[can[m]] - torn[can[k]]; if (c < next[m]) { next[m] = c; f[m] = k; b[m] = was[k]; } }
      from.push(f); before.push(b); cost = next;
    }
    for (let k = 0; k < K; k++) { const left = total - said[can[k]], c = cost[k] + prior + (left > 2 ? can[k] < N && run[can[k]] >= 8 ? aside(left) : Infinity : 0); if (c < best.cost) best = { cost: c, k, from, before }; }
  }
  if (best.cost === Infinity) { let done = 0; return words.map((w, i) => { const a = done / all_ * N * .02; done += sizes[i]; return [w, +a.toFixed(3), +Math.max(a + .08, done / all_ * N * .02 - .02).toFixed(3)]; }); }          // more words than there was time for
  const out = []; for (let w = W - 1, k = best.k; w >= 0; k = best.before[w][k], w--) out.unshift([words[w], +(can[best.from[w][k]] * .02).toFixed(3), +(can[k] * .02).toFixed(3)]); return out;
}

// The sound and everything about it, and only with a yes from an adult.
async function add(guess, sound) {
  if (!guess.agreed?.adult || !guess.agreed?.public) throw new Refusal(422, 'nobody agreed to this voice being kept');
  const type = KIND[guess.type] ? guess.type : 'audio/wav', g = { at: new Date().toISOString(), state: 'waiting', name: '', ...guess, type, file: `line/${guess.id}.${KIND[type]}` };
  await store.put(g.file, new Uint8Array(sound)); await store.put(`line/${g.id}.json`, g); if (g.state === 'shown') await publish(g); return g;
}
export async function keep({ sound, ...guess }) { // gives back the key that takes it down again; only its hash is kept
  const id = 'g' + randomBytes(6).toString('base64url').replace(/[-_]/g, 'x'), key = randomBytes(15).toString('base64url');
  await add({ ...guess, id, key: hash(key) }, sound); return { id, key };
}
// The same guess from the other book. It keeps its id, so bringing it twice changes nothing, and what was taken down here stays down.
export async function bring({ file, ...guess }, sound) {
  if (!ID.test(guess.id || '') || (await gone()).includes(guess.id)) return null;
  return await read(guess.id) ? change(guess.id, guess) : add({ key: '', ...guess }, sound);
}
export const read = async id => ID.test(id) ? store.get(`line/${id}.json`) : null;
const inOrder = list => list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.at < b.at ? -1 : 1));
export const ids = async () => (await store.list('line')).filter(f => f.endsWith('.json')).map(f => f.slice(5, -5));
export const some = async ids => inOrder((await Promise.all(ids.map(read))).filter(Boolean));
export const all = async () => some(await ids());
export const seen = g => ({ id: g.id, lang: g.lang, text: g.text, english: g.english || '', name: g.name || '', words: g.words, seconds: g.seconds, loud: g.loud, ...(g.practice && { practice: true }) });
// Only the guess that changed is written again. order and at stay in the file, for sorting, and no visitor gets them.
const SHOWN = 'line-shown.json', entry = g => ({ ...seen(g), at: g.at, ...(g.order != null && { order: g.order }) }), index = async () => await store.get(SHOWN) || [];
async function publish(g) { const list = (await index()).filter(v => v.id !== g.id); if (g.state === 'shown') list.push(entry(g)); await store.put(SHOWN, inOrder(list)); await forget('line'); }
export async function mend(books) { const right = books.filter(g => g.state === 'shown').map(entry); if (JSON.stringify(right) === JSON.stringify(await index())) return false; await store.put(SHOWN, right); await forget('line'); return true; }          // in case two changes ever crossed
export const shown = async () => (await index()).map(({ at, order, ...v }) => v);
// Once the line is closed, nobody can add to it.
export const state = async () => ({ closed: false, ...await store.get('line-state.json') });
export const close = async closed => { await store.put('line-state.json', { closed }); await forget('line'); };
export async function change(id, how) { const g = await read(id); if (!g) return null; const was = g.state; Object.assign(g, { edited: new Date().toISOString() }, how); await store.put(`line/${id}.json`, g); if (was === 'shown' || g.state === 'shown') await publish(g); if (was === 'shown' && g.state !== 'shown') await forget('voice-' + id); return g; }
const GONE = 'line-gone.json'; export const gone = async () => await store.get(GONE) || [];
export async function takeDown(id) { const g = await read(id); if (!g) return false; await store.put(GONE, [...new Set([...await gone(), id])]); await store.remove(g.file); await store.remove(`line/${id}.json`); if (g.state === 'shown') await publish({ ...g, state: 'gone' }); await forget('voice-' + id); return true; }
export const sound = g => store.get(g.file);
// The voice note as somebody sent it, which only the builder's computer has.
export async function dropNote(id, folder = 'kit/notes') { const notes = (await readdir(folder).catch(() => [])).filter(f => f.startsWith(id + '.')); for (const f of notes) await rm(`${folder}/${f}`); return notes.length; }
// How many times something that costs credits has happened today, for the whole site. Every running copy of the site forgets on its own, so
// the count lives in the store. If the store doesn't answer, this copy counts for itself, and stops much sooner.
// A guess is three writes, so 450 of them are all the free plan has room for: past that nobody could hear any voice for 30 days.
export const IN_ALL = Math.max(0, +(process.env.LINE_ALL || 450)); const COUNT = 'line-count.json', today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10), alone = {};          // a day in India
export async function counts() { const c = await store.get(COUNT); return c?.day === today() ? c : { day: today(), all: c?.all || 0 }; }
export async function oneMore(what, most) {
  try { const c = await counts(), n = c[what] || 0, all = c.all || 0; if (n >= most || all >= IN_ALL) return false; await store.put(COUNT, { ...c, [what]: n + 1, all: all + 1 }); return true; }
  catch (e) { console.error('counting alone:', e.message); alone[what] = (alone[what] || 0) + 1; return alone[what] <= most / 5; }
}
