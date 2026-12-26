// The owner listens first. Everything here needs the password kept in LINE_OWNER_PASSWORD. The page sends it
// as the x-owner header, letters escaped. A saved credential that the network adds comes as x-owner-key, as it is.
//   GET                       every guess                GET ?id=...   the sound of one
//   GET ?have=id,id&since=... only the guesses the page hasn't got, or { same: true } when nobody has guessed since. It asks this every minute
//   POST {id, do}  show, hide, remove, or change its words (text, lang, english, name, order)
//   POST {id, do: 'hear', lang, again}    Sarvam writes down a voice that still waits for its words, or listens again now that somebody has
//                  said which language it is. This and `hear` below are all that costs credits here
//   POST {do}      close or open the whole line
//   POST {do: 'note', sound, type, name, agreed, adult, text, lang, english, hear}    a voice note somebody sent the builder, sound in base64.
//                  With text it is written down by hand. With hear: true Sarvam does it. With neither it waits for its words
//   POST {do: 'bring', guess, sound}    a guess from the builder's own computer, sound in base64: see tools/line/sync.mjs
import { guard, json, limit, Refusal } from './_http.js';
import { hear, MOCK } from './_sarvam.js';
import { again, DAY, judge, KIND, kindOf, spoken, truly } from './line-guess.js';
import { meaning, SPOKEN } from './_wit.js';
import { rude } from '../tools/line/polite.mjs';
import { along, bring, change, close, counts, gone, hush, IN_ALL, ids, keep, loudness, mend, oneMore, pack, read, readWav, same, some, sound, state, takeDown } from '../tools/line/book.mjs';

function owner(request) {
  const secret = process.env.LINE_OWNER_PASSWORD; if (!secret || secret.length < 8) throw new Refusal(503, 'no password is set');
  let given = request.headers.get('x-owner-key') || ''; if (!given) try { given = decodeURIComponent(request.headers.get('x-owner') || ''); } catch { /* not ours */ }
  if (!same(given, secret)) { limit(request, 'line-owner', { times: 10, minutes: 10 }); throw new Refusal(401, 'wrong password'); }
}
// What Sarvam hears in it. Timed like a guess on the page, but nobody is answered, so it costs far less.
async function heard(bytes, kind, loud, lang) {
  const h = await hear(new Blob([bytes], { type: KIND[kind] }), { name: 'note.' + kind, mode: 'transcribe', ...(lang && { lang }) }), text = h.text.slice(0, 400); if (!text) return null;
  const timed = h.words.length && h.words.every(w => w.end > w.start), [j, a] = await Promise.all([process.env.LINE_ANSWER ? judge(text, process.env.LINE_ANSWER) : { right: null }, meaning(text, spoken(h.lang).slice(0, 2))]);
  return { lang: h.lang, text, words: timed ? h.words.map(w => [w.text, w.start, w.end]) : along(text.split(/\s+/), loud), right: truly(j.right && await again(text, a.english, process.env.LINE_ANSWER).catch(() => true), a.english || text), english: a.english, fit: rude(text) ? false : a.fit };
}
// The language somebody chose, or else the one its letters belong to.
const LANGS = Object.keys(SPOKEN).concat('ur'), LETTERS = [[/[\u0980-\u09ff]/, 'bn'], [/[\u0a00-\u0a7f]/, 'pa'], [/[\u0a80-\u0aff]/, 'gu'], [/[\u0b00-\u0b7f]/, 'od'], [/[\u0b80-\u0bff]/, 'ta'], [/[\u0c00-\u0c7f]/, 'te'], [/[\u0c80-\u0cff]/, 'kn'], [/[\u0d00-\u0d7f]/, 'ml'], [/[\u0600-\u06ff]/, 'ur'], [/[\u0900-\u097f]/, 'hi']];
// Hindi and Marathi share their letters, and people type both in English ones. So those are told apart by their small words.
const MARATHI = /^(आहे|आहेस|आहेत|असेल|असेन|नाही|काय|काहीतरी|कसल\S*|नवीन|मला|तुला|आणि|किंवा|वाटत\S?|बनवत|माझ\S+|तुझ\S+|तुम्ही|आम्ही|\S*ळ\S*|\S+(ाच[ाीे]|ाचं|च्या|तोय|तेय|तोस|णार|णारे?स)|aahe|ahe|aahes|ahes|asel|nahiye|kaay|kay|kahitari|navin|naveen|mala|tula|aani|ani|kinva|vatat\w?|banavt\w+|\w+toy(es)?|\w+tos)$/, NOT = /^(चाचा|चाची|नाचा|नाची|नाचे|बाचा)$/;
const HINDI = /^(है|हैं|हो|था|थे|थी|रह[ाेी]|का|की|के|को|में|नहीं|क्या|कोई|कुछ|नया|नयी|नई|लगता|hai|hain|ho|tha|thi|rah[aei]|ka|ki|ke|ko|mein|nahi|nahin|kya|koi|kuch|naya|nayi|bana|lagta|shayad|yaar)$/;
function shared(text) {
  const words = text.normalize('NFC').toLowerCase().split(/[^\p{L}\p{M}]+/u), hits = re => words.filter(w => re.test(w) && !NOT.test(w)).length, mr = hits(MARATHI), hi = hits(HINDI);
  return mr && mr >= hi ? 'mr' : hi || /[\u0900-\u097f]/.test(text) ? 'hi' : 'en';
}
export const langOf = (given, text) => { const l = String(given || '').split('-')[0], t = String(text || ''), own = LETTERS.find(([re]) => re.test(t))?.[1]; return (LANGS.includes(l) ? l : own && own !== 'hi' ? own : shared(t)) + '-IN'; };
const split = text => String(text || '').slice(0, 400).trim().split(/\s+/).filter(Boolean), levels = g => g.loud ? [...Buffer.from(g.loud, 'base64')].map(v => v / 255) : new Array(Math.round((g.seconds || 3) * 50)).fill(.5);
// A note is kept whatever happens. If nobody has written it down, and Sarvam wasn't asked, is busy or has no room left today, it waits for its words.
async function note(ask) {
  const bytes = Buffer.from(String(ask.sound || ''), 'base64'), how = String(ask.agreed || '').trim().slice(0, 200); if (ask.adult !== true || !how) throw new Refusal(422, 'nobody agreed to this voice being kept');
  if (bytes.length < 800) throw new Refusal(400, 'no sound'); if (bytes.length > 3_200_000) throw new Refusal(413, 'too big');
  const words = split(ask.text), paid = ask.hear === true && !words.length && await oneMore('guess', DAY); if (!paid && !await oneMore('later', 300)) throw new Refusal(429, 'no room');
  const wav = readWav(bytes), kind = wav ? 'wav' : kindOf(String(ask.type || 'audio/ogg')), seconds = wav ? wav.pcm.length / wav.rate : 0, loud = wav ? hush(loudness(wav.pcm, wav.rate)) : [], said = { lang: ask.lang ? langOf(ask.lang, '') : '', text: '', english: '', words: [], right: null, fit: null };
  if (words.length) Object.assign(said, { lang: langOf(ask.lang, words.join(' ')), text: words.join(' '), english: String(ask.english || '').trim().slice(0, 200), words: along(words, loud), by: 'hand', ...(rude(words.join(' ')) && { fit: false }) });
  if (paid) try { Object.assign(said, await heard(bytes, kind, loud, said.lang)); } catch (e) { console.error('note:', e.message); }
  const { id } = await keep({ sound: bytes, type: KIND[kind], loud: pack(loud), seconds: +(seconds || Math.max(1, (said.words.at(-1)?.[2] || 3) + .3)).toFixed(2), name: String(ask.name || '').trim().slice(0, 200), how: 'note', practice: paid && MOCK || undefined, agreed: { public: true, adult: true, at: new Date().toISOString(), how }, ...said }); return read(id);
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
  if (ask.do === 'hear') {
    const g = await read(id), bytes = g && await sound(g), told = LANGS.includes(ask.lang) ? ask.lang + '-IN' : ''; if (!bytes) throw new Refusal(404, 'not here'); if (g.text && !(ask.again === true && told)) return json({ guess: inside(g) });          // it has its words already: nothing is spent
    if (MOCK && !process.env.SARVAM_MOCK) throw new Refusal(503, 'no key'); if (!await oneMore('guess', DAY)) throw new Refusal(429, 'no room'); const h = await heard(Buffer.from(bytes), kindOf(g.type), levels(g), told || g.lang); if (!h) throw new Refusal(422, 'no words heard');
    return json({ guess: inside(await change(id, { ...h, practice: MOCK || undefined })) });
  }
  const how = { show: { state: 'shown' }, hide: { state: 'waiting' }, words: {} }[ask.do], was = await read(id); if (!how) throw new Refusal(400, 'do what?'); if (!was) throw new Refusal(404, 'not here');
  for (const k of ['english', 'name']) if (typeof ask[k] === 'string') how[k] = ask[k].slice(0, 200).trim(); if (Number.isFinite(ask.order)) how.order = ask.order;
  const next = typeof ask.text === 'string' ? split(ask.text) : []; if (next.length) { how.text = next.join(' '); how.words = was.words.length ? fit(next, was.words) : along(next, levels(was)); if (!was.text) how.by = 'hand'; if (rude(how.text)) how.fit = false; }
  if (how.text || ask.lang) how.lang = langOf(ask.lang || was.lang, how.text || was.text);
  if (how.state === 'shown' && !how.text && !was.text) throw new Refusal(422, 'no words yet');
  return json({ guess: inside(await change(id, how)) });
});
// Corrected words keep the old times: one for one when the count is the same, spread evenly by length when it isn't.
export function fit(next, was) {
  if (next.length === was.length) return next.map((w, i) => [w, was[i][1], was[i][2]]);
  const from = was[0]?.[1] ?? 0, to = was.at(-1)?.[2] ?? 2, all = next.join('').length; let done = 0; return next.map(w => { const a = from + (to - from) * done / all; done += w.length; return [w, +a.toFixed(3), +(from + (to - from) * done / all - .02).toFixed(3)]; });
}
