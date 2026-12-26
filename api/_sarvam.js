// Every call this repo makes to Sarvam goes through this file. Server side only: the key never reaches a browser.
//
//   hear(file)            speech to text with a time for every word            Saaras v4
//   decide(text, asks)    odds for a few plain questions about a text          Sarvam Prism
//   write({...})          one JSON object that follows your schema             Sarvam 105B Conversations
//   writeStream({...})    the same, handing over each field as soon as it is finished
//   say(text, {...})      a finished WAV                                       Bulbul v4 Flash
//   sayStream(text, ...)  raw 16-bit 24 kHz mono sound, as it is made          Bulbul v4 Flash
//
// With no key every function answers with a sample and MOCK is true, so pages can be built and tested offline.
// A deployed site never does that: there, a missing key is an error.
import { fakeHear, fakeDecide, fakeWrite, fakeSpeech, wav } from './_sample.js';

const BASE = process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai';
const KEY = process.env.SARVAM_API_KEY || '';
const LIVE_SITE = process.env.VERCEL_ENV === 'production';
export const MOCK = !LIVE_SITE && (process.env.SARVAM_MOCK === '1' || !KEY);
export const RATE = 24000;                                           // of everything we ask Bulbul for

export class SarvamError extends Error {
  constructor(what, status) { super(`${what} failed (${status || 'no answer'})`); this.what = what; this.status = status; }
}
const pause = ms => new Promise(r => setTimeout(r, ms));
// Nobody waits longer than this: what is late counts as failed.
export const soon = (promise, ms, what = 'waiting') => { let t; return Promise.race([promise, new Promise((_, no) => { t = setTimeout(() => no(new SarvamError(what, 0)), ms); })]).finally(() => clearTimeout(t)); };
const asJson = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

// One retry for a busy or broken server, none for a request that is wrong. Sarvam's own words stay out of the
// error, so nothing it says can reach a visitor.
async function call(path, init, { what, wait = 20000, tries = 2 }) {
  if (!KEY) throw new SarvamError(what, 401);
  for (let n = 1; ; n++) {
    let r = null;
    try { r = await fetch(BASE + path, { ...init, headers: { ...init.headers, 'api-subscription-key': KEY }, signal: AbortSignal.timeout(wait) }); }
    catch { /* no answer: counted below */ }
    if (r?.ok) return r;
    const status = r?.status || 0;
    r?.body?.cancel().catch(() => {});
    if (n >= tries || (status && status !== 429 && status < 500)) { console.error(`sarvam ${what}: ${status}`); throw new SarvamError(what, status); }
    await pause(status === 429 ? 1200 : 300);
  }
}

// file: a Blob of up to 30 seconds (wav, mp3, ogg, opus, m4a...). sample: what practice mode should pretend it heard.
export async function hear(file, { lang = 'unknown', mode = 'codemix', words = true, name = 'voice.wav', sample } = {}) {
  if (MOCK) return fakeHear(file, sample);
  const form = new FormData();
  form.set('file', file, name);
  form.set('model', 'saaras:v4');
  form.set('mode', mode);
  form.set('language_code', lang);
  if (words) form.set('timestamp_granularity', 'word');
  const j = await (await call('/speech-to-text', { method: 'POST', body: form }, { what: 'hearing' })).json();
  return { text: (j.transcript || '').trim(), lang: j.language_code || null, sure: j.language_probability ?? null,
    words: (j.words || []).map(({ text, start, end }) => ({ text, start, end })) };
}

// asks: { id: { type: 'choice', instructions, criteria } | { type: 'noul', instructions } }
// answers: { id: { probabilities: { option: 0..1 } } | { noul: 0..1 } }
export async function decide(state, asks, { sample } = {}) {
  if (MOCK) return fakeDecide(state, asks, sample);
  return (await (await call('/v2/systemone', asJson({ model: 'sarvam-prism', state, questions: asks }), { what: 'deciding', wait: 8000 })).json()).answers;
}

// shots: worked examples, [[what they said, the answer], ...]. more: settings only some models have, such as { reasoning_effort: 'high' }
const chat = ({ system, shots = [], user, schema, name = 'answer', model = 'sarvam-105b-conversations', max = 800, heat = 0.7, more = {} }, stream) => asJson({
  ...more, model, stream, temperature: heat, max_tokens: max,
  messages: [{ role: 'system', content: system },
    ...shots.flatMap(([u, a]) => [{ role: 'user', content: u }, { role: 'assistant', content: typeof a === 'string' ? a : JSON.stringify(a) }]),
    { role: 'user', content: user }],
  ...(schema && { response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } } }) });

export async function write(ask) {
  if (MOCK) return fakeWrite(ask);
  const j = await (await call('/v2/chat/completions', chat(ask, false), { what: 'writing', wait: 30000, tries: ask.tries })).json();
  const text = j.choices?.[0]?.message?.content || '';
  if (!ask.schema) return text.trim();
  try { return JSON.parse(text.replace(/^\s*```(?:json)?|```\s*$/g, '')); } catch { throw new SarvamError('writing', 422); }
}

// for await (const [field, value] of writeStream({...})) ...
export async function* writeStream(ask) {
  if (MOCK) { for (const pair of Object.entries(await fakeWrite(ask))) { await pause(120); yield pair; } return; }
  yield* fields(deltas(await call('/v2/chat/completions', chat(ask, true), { what: 'writing', wait: 45000 })));
}
async function* deltas(r) {                                          // the text inside a chat stream
  let held = ''; const decoder = new TextDecoder();
  for await (const bytes of r.body) {
    held += decoder.decode(bytes, { stream: true });
    const lines = held.split('\n'); held = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim(); if (data === '[DONE]') return;
      let j; try { j = JSON.parse(data); } catch { continue; }
      const text = j.choices?.[0]?.delta?.content; if (text) yield text;
    }
  }
}
// Reads one JSON object as it is being written, and gives each top-level field the moment it closes.
export async function* fields(chunks) {
  let s = '', i = 0, depth = 0, inText = false, key = null, from = -1;
  for await (const chunk of chunks) {
    s += chunk;
    for (; i < s.length; i++) {
      const c = s[i];
      if (inText) {
        if (c === '\\') { if (i + 1 >= s.length) break; i++; continue; }
        if (c !== '"') continue;
        inText = false;
        if (depth === 1 && key === null) { key = JSON.parse(s.slice(from, i + 1)); from = -1; }
        continue;
      }
      if (c === '"') { inText = true; if (from < 0) from = i; continue; }
      if (c === '{' || c === '[') { if (depth && from < 0) from = i; depth++; continue; }
      const shut = c === '}' || c === ']';
      if (depth === 1 && key !== null && from >= 0 && (c === ',' || shut)) { yield [key, JSON.parse(s.slice(from, i))]; key = null; from = -1; }
      if (shut) { depth--; if (!depth) return; continue; }
      if (depth === 1 && from < 0 && !/[\s:,]/.test(c)) from = i;    // a number, true, false or null begins
    }
  }
  throw new SarvamError('writing', 422);                             // it stopped before the object was finished
}

const speech = (text, { lang = 'hi-IN', speaker, pace = 1, pitch = 0, heat = 0.6 }, codec) => asJson({
  text, language_code: lang, model: 'bulbul:v4-flash', ...(speaker && { speaker }), pace, pitch, temperature: heat, output_audio_codec: codec, speech_sample_rate: RATE });

export async function say(text, voice = {}) {                        // up to 2,500 characters. Gives a Buffer holding a WAV
  if (MOCK) return wav(fakeSpeech(text, voice.pace, RATE), RATE);
  const j = await (await call('/text-to-speech', speech(text, voice, 'wav'), { what: 'speaking', wait: 30000 })).json();
  if (!j.audios?.[0]) throw new SarvamError('speaking', 502);
  return Buffer.from(j.audios[0], 'base64');
}
export async function sayStream(text, voice = {}) {                  // up to 3,500 characters. Gives a stream of raw samples
  if (MOCK) return new Blob([fakeSpeech(text, voice.pace, RATE)]).stream();
  return (await call('/text-to-speech/stream', speech(text, voice, 'linear16'), { what: 'speaking', wait: 45000 })).body;
}
