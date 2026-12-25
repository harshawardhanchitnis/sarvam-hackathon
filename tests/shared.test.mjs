// The shared Sarvam client, tried against a small stand-in server that is as strict as Sarvam's published schema.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { wav, fakeSpeech, fakeHear } from '../api/_sample.js';

const seen = []; let busy = 0;
const stand = http.createServer(async (q, s) => {
  const parts = []; for await (const c of q) parts.push(c); const raw = Buffer.concat(parts), text = raw.toString('utf8');
  const out = (code, body) => { s.writeHead(code, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(body)); };
  if (q.headers['api-subscription-key'] !== 'test-key') return out(403, { error: { message: 'secret words from upstream' } });
  if (busy > 0) { busy--; return out(503, { error: { message: 'secret words from upstream' } }); }
  if (q.url === '/speech-to-text') {
    const f = k => text.match(new RegExp(`name="${k}"\\r\\n\\r\\n([^\\r]*)`))?.[1]; seen.push({ url: q.url, model: f('model'), mode: f('mode'), lang: f('language_code'), grain: f('timestamp_granularity'), file: /filename="voice.wav"/.test(text) });
    return out(200, { request_id: 'r', transcript: ' ek do ', words: [{ text: 'ek', start: 0.1, end: 0.3 }, { text: 'do', start: 0.4, end: 0.6 }], language_code: 'hi-IN', language_probability: 0.9 });
  }
  const b = JSON.parse(text); seen.push({ url: q.url, ...b });
  if (q.url === '/v2/systemone') return out(200, { model: b.model, answers: { kind: { probabilities: { small: 0.9, sad: 0.1 } } }, usage: {} });
  if (q.url === '/text-to-speech') return out(200, { request_id: 'r', audios: [wav(new Int16Array(2400), 24000).toString('base64')] });
  if (q.url === '/text-to-speech/stream') { s.writeHead(200, { 'Content-Type': 'application/octet-stream' }); s.write(Buffer.alloc(1001, 1)); return s.end(Buffer.alloc(999, 1)); }
  if (q.url === '/v2/chat/completions') {
    const body = JSON.stringify({ print: true, headline: 'लिफ्ट "रुकी"', n: 3, list: [1, { a: '}' }] });
    if (!b.stream) return out(200, { choices: [{ message: { content: '```json\n' + body + '\n```' } }] });
    s.writeHead(200, { 'Content-Type': 'text/event-stream' });
    for (const c of body.match(/[\s\S]{1,3}/gu)) s.write(`data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`);
    return s.end('data: [DONE]\n\n');
  }
  out(404, {});
});
await new Promise(r => stand.listen(0, r));
process.env.SARVAM_BASE_URL = `http://127.0.0.1:${stand.address().port}`; process.env.SARVAM_API_KEY = 'test-key'; delete process.env.SARVAM_MOCK;
const S = await import('../api/_sarvam.js');
test.after(() => stand.close());

const all = async it => { const o = []; for await (const x of it) o.push(x); return o; };

test('hears a clip with word times', async () => {
  const r = await S.hear(new Blob([wav(new Int16Array(1600), 16000)], { type: 'audio/wav' }));
  assert.deepEqual([r.text, r.lang, r.words.length], ['ek do', 'hi-IN', 2]);
  assert.deepEqual(seen.at(-1), { url: '/speech-to-text', model: 'saaras:v4', mode: 'codemix', lang: 'unknown', grain: 'word', file: true });
});
test('decides', async () => { const a = await S.decide('x', { kind: { type: 'choice', instructions: 'i', criteria: { small: 's', sad: 't' } } }); assert.equal(a.kind.probabilities.small, 0.9); assert.equal(seen.at(-1).model, 'sarvam-prism'); });
test('writes one object, even inside a code fence', async () => {
  const r = await S.write({ system: 's', shots: [['u', { a: 1 }]], user: 'q', schema: { type: 'object', properties: {} } });
  assert.equal(r.headline, 'लिफ्ट "रुकी"'); assert.deepEqual(seen.at(-1).messages.map(m => m.role), ['system', 'user', 'assistant', 'user']); assert.equal(seen.at(-1).response_format.json_schema.strict, true);
});
test('passes on settings only some models have, but never lets them replace what we ask', async () => {
  await S.write({ system: 's', user: 'q', schema: { type: 'object', properties: {} }, more: { reasoning_effort: 'high', model: 'another', stream: true, max_tokens: 9, messages: [{ role: 'user', content: 'x' }], response_format: null } });
  const b = seen.at(-1); assert.equal(b.reasoning_effort, 'high');
  assert.deepEqual([b.model, b.stream, b.max_tokens, b.messages.map(m => m.content), b.response_format.type], ['sarvam-105b-conversations', false, 800, ['s', 'q'], 'json_schema']);
});
test('hands over each field as it closes', async () => { assert.deepEqual(await all(S.writeStream({ system: 's', user: 'q', schema: { type: 'object', properties: {} } })), [['print', true], ['headline', 'लिफ्ट "रुकी"'], ['n', 3], ['list', [1, { a: '}' }]]]); });
test('reads fields however the text is cut up', async () => {
  const o = { a: 'plain', 'b "q"': 'back\\slash "quote" \n line \u0915', c: { d: ['}', '{"x":1}'], e: null }, f: false, g: -1.5e3, h: '', i: [] };
  for (const text of [JSON.stringify(o), JSON.stringify(o, null, 2), '```json\n' + JSON.stringify(o) + '\n```']) for (let k = 0; k < 60; k++) {
    let x = k * 7919 + 1; const size = () => size.last = k < 12 ? k + 1 : 1 + (x = (x * 1103515245 + 12345) % 2147483648) % 9;
    const pieces = []; for (let i = 0; i < text.length;) { size(); pieces.push(text.slice(i, i + size.last)); i += size.last; }
    assert.deepEqual(Object.fromEntries(await all(S.fields((async function* () { yield* pieces; })()))), o);
  }
  await assert.rejects(all(S.fields((async function* () { yield '{"a": "cut o'; })())), /writing failed/);
});
test('speaks, whole and as a stream', async () => {
  assert.equal((await S.say('नमस्ते', { speaker: 'ashok_hi_news', pace: 0.88 })).toString('latin1', 0, 4), 'RIFF');
  const b = seen.at(-1); assert.deepEqual([b.model, b.language_code, b.speaker, b.pace, b.speech_sample_rate, b.output_audio_codec], ['bulbul:v4-flash', 'hi-IN', 'ashok_hi_news', 0.88, 24000, 'wav']);
  let n = 0; for await (const c of await S.sayStream('x')) n += c.length; assert.equal(n, 2000); assert.equal(seen.at(-1).output_audio_codec, 'linear16');
});
test('tries a broken server once more, and never repeats its words', async () => {
  busy = 1; assert.ok(await S.say('x')); busy = 2;
  await assert.rejects(S.say('x'), e => e.status === 503 && !/secret/.test(e.message));
});
test('practice voice and practice hearing line up', async () => {
  const text = 'नमस्कार। अब ख़बरें।', pcm = fakeSpeech(text, 1, 16000), r = await fakeHear(new Blob([wav(pcm, 16000)]), text);
  assert.equal(r.words.length, 3); assert.ok(r.words.every((w, i) => w.end > w.start && (!i || w.start >= r.words[i - 1].end))); assert.ok(r.words.at(-1).end <= pcm.length / 16000 + 0.05);
});

test('the phone check gives the usual pace and the slow one', async () => {
  const { pace } = await import('../public/shared/check.js');
  assert.equal(pace([16, 16]), null);                                                       // too few frames to say anything
  assert.deepEqual(pace(Array(100).fill(1000 / 60)), { usual: 60, slow: 60 });
  assert.deepEqual(pace([...Array(90).fill(1000 / 60), ...Array(10).fill(50)]), { usual: 60, slow: 20 });
});
