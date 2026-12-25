// The owner listens first. Everything here needs the password kept in LINE_OWNER_PASSWORD. The page sends it
// as the x-owner header, letters escaped. A saved credential that the network adds comes as x-owner-key, as it is.
//   GET                       every guess                GET ?id=...   the sound of one
//   GET ?have=id,id&since=... only the guesses the page hasn't got, or { same: true } when nobody has guessed since. It asks this every minute
//   POST {id, do}  show, hide, remove, or change its words (text, english, name, order)
//   POST {do}      close or open the whole line
//   POST {do: 'note', sound, type, name, agreed, adult}    a voice note somebody sent the builder, sound in base64
//   POST {do: 'bring', guess, sound}    a guess from the builder's own computer, sound in base64: see tools/line/sync.mjs
import { guard, json, limit, Refusal } from './_http.js';
import { hear, MOCK } from './_sarvam.js';
import { answerBack, DAY, judge, KIND, kindOf } from './line-guess.js';
import { along, bring, change, close, counts, gone, hush, IN_ALL, ids, keep, loudness, mend, oneMore, pack, read, readWav, same, some, sound, state, takeDown } from '../tools/line/book.mjs';

function owner(request) {
  const secret = process.env.LINE_OWNER_PASSWORD; if (!secret || secret.length < 8) throw new Refusal(503, 'no password is set');
  let given = request.headers.get('x-owner-key') || ''; if (!given) try { given = decodeURIComponent(request.headers.get('x-owner') || ''); } catch { /* not ours */ }
  if (!same(given, secret)) { limit(request, 'line-owner', { times: 10, minutes: 10 }); throw new Refusal(401, 'wrong password'); }
}
// Written down and timed like a guess on the page, but nobody is answered, so it costs a third as much. If Sarvam is busy or the day's
// credits are used up, the voice is kept all the same and the owner writes the words down.
async function note(ask) {
  const bytes = Buffer.from(String(ask.sound || ''), 'base64'), how = String(ask.agreed || '').trim().slice(0, 200); if (ask.adult !== true || !how) throw new Refusal(422, 'nobody agreed to this voice being kept');
  if (bytes.length < 800) throw new Refusal(400, 'no sound'); if (bytes.length > 3_200_000) throw new Refusal(413, 'too big');
  const paid = await oneMore('guess', DAY); if (!paid && !await oneMore('later', 300)) throw new Refusal(429, 'no room');
  const wav = readWav(bytes), kind = wav ? 'wav' : kindOf(String(ask.type || 'audio/ogg')), seconds = wav ? wav.pcm.length / wav.rate : 0, loud = wav ? hush(loudness(wav.pcm, wav.rate)) : [], said = { lang: '', text: '', english: '', words: [], right: null, fit: null };
  if (paid) try {
    const h = await hear(new Blob([bytes], { type: KIND[kind] }), { name: 'note.' + kind, mode: 'transcribe' }), text = h.text.slice(0, 400);
    if (text) { const timed = h.words.length && h.words.every(w => w.end > w.start); Object.assign(said, { lang: h.lang, text, words: timed ? h.words.map(w => [w.text, w.start, w.end]) : along(text.split(/\s+/), loud) }); const [j, a] = await Promise.all([process.env.LINE_ANSWER ? judge(text, process.env.LINE_ANSWER) : { right: null }, answerBack(text, h.lang, '')]); Object.assign(said, { right: j.right, english: a.english, fit: a.fit }); }
  } catch (e) { console.error('note:', e.message); }
  const { id } = await keep({ sound: bytes, type: KIND[kind], loud: pack(loud), seconds: +(seconds || Math.max(1, (said.words.at(-1)?.[2] || 3) + .3)).toFixed(2), name: String(ask.name || '').trim().slice(0, 200), how: 'note', practice: MOCK || undefined, agreed: { public: true, adult: true, at: new Date().toISOString(), how }, ...said }); return read(id);
}
const inside = g => ({ ...g, key: undefined, file: undefined });
export const GET = guard(async request => {
  owner(request); const q = new URL(request.url).searchParams, id = q.get('id');
  if (id) { const g = await read(id), b = g && await sound(g); if (!b) throw new Refusal(404, 'not here'); return new Response(b, { headers: { 'Content-Type': g.type, 'Cache-Control': 'no-store' } }); }
  const { day, guess = 0, later = 0, all = 0 } = await counts(), stamp = `${day} ${guess} ${later}`; if (q.get('since') === stamp) return json({ same: true });
  const have = (q.get('have') || '').split(',').filter(Boolean), names = await ids(), books = await some(names.filter(n => !have.includes(n))); if (!have.length) await mend(books);
  return json({ closed: (await state()).closed, stamp, used: [all, IN_ALL], ids: names, guesses: books.map(inside), ...(!have.length && { gone: await gone() }) });
});
export const POST = guard(async request => {
  owner(request); const ask = await request.json().catch(() => ({})), id = String(ask.id || '');
  if (ask.do === 'close' || ask.do === 'open') { await close(ask.do === 'close'); return json({ closed: ask.do === 'close' }); }
  if (ask.do === 'note') return json({ guess: inside(await note(ask)) });
  if (ask.do === 'bring') { const g = await bring(ask.guess || {}, Buffer.from(String(ask.sound || ''), 'base64')); if (!g) throw new Refusal(410, 'taken down'); return json({ guess: inside(g) }); }
  if (ask.do === 'remove') { if (!await takeDown(id)) throw new Refusal(404, 'not here'); return json({ gone: true }); }
  const how = { show: { state: 'shown' }, hide: { state: 'waiting' }, words: {} }[ask.do], was = await read(id); if (!how) throw new Refusal(400, 'do what?'); if (!was) throw new Refusal(404, 'not here');
  for (const k of ['english', 'name']) if (typeof ask[k] === 'string') how[k] = ask[k].slice(0, 200).trim(); if (Number.isFinite(ask.order)) how.order = ask.order;
  if (typeof ask.text === 'string') { const next = ask.text.trim().split(/\s+/).filter(Boolean); if (next.length) { how.text = next.join(' '); how.words = was.words.length ? fit(next, was.words) : along(next, was.loud ? [...Buffer.from(was.loud, 'base64')].map(v => v / 255) : new Array(Math.round((was.seconds || 3) * 50)).fill(.5)); } }
  if (how.state === 'shown' && !how.text && !was.text) throw new Refusal(422, 'no words yet');
  return json({ guess: inside(await change(id, how)) });
});
// Corrected words keep the old times: one for one when the count is the same, spread evenly by length when it isn't.
export function fit(next, was) {
  if (next.length === was.length) return next.map((w, i) => [w, was[i][1], was[i][2]]);
  const from = was[0]?.[1] ?? 0, to = was.at(-1)?.[2] ?? 2, all = next.join('').length; let done = 0; return next.map(w => { const a = from + (to - from) * done / all; done += w.length; return [w, +a.toFixed(3), +(from + (to - from) * done / all - .02).toFixed(3)]; });
}
