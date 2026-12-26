// While credits are on hold: a live site without a key takes guesses, keeps them, and never asks Sarvam.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
process.env.DATA_DIR = await mkdtemp(path.join(tmpdir(), 'later-')); process.env.VERCEL_ENV = 'production'; for (const k of ['SARVAM_API_KEY', 'SARVAM_MOCK', 'LINE_ANSWER', 'LINE_LISTEN']) delete process.env[k]; process.env.LINE_OWNER_PASSWORD = 'correct horse battery';
const asked = []; globalThis.fetch = async url => { asked.push(String(url)); throw new Error('nobody may be asked'); };
const { GET, POST } = await import('../api/line-guess.js'), owner = await import('../api/line-owner.js'), voices = await import('../api/line-voices.js'), { all } = await import('../tools/line/book.mjs'), { wav, fakeSpeech } = await import('../api/_sample.js'), clip = wav(fakeSpeech('is it a new game, maybe?', 1, 16000), 16000);
const send = async query => { const r = await POST(new Request('http://x/api/line-guess?' + query, { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: clip, duplex: 'half' })); return [r.status, (await r.text()).trim().split('\n').map(l => JSON.parse(l))]; };
const own = body => owner.POST(new Request('http://x/api/line-owner', { method: 'POST', headers: { 'x-owner': 'correct%20horse%20battery' }, body: JSON.stringify(body) }));

async function visit() {
  const before = (await all()).length, [status, lines] = await send('keep=1&adult=1'); assert.equal(status, 200); assert.equal(lines.length, 2); assert.deepEqual(lines[0], { later: true }); assert.ok(lines[1].kept.id && lines[1].kept.key); assert.ok(!/heard|verdict|sample/.test(JSON.stringify(lines)), 'no made-up words and no made-up reply');
  const g = (await all()).find(g => g.id === lines[1].kept.id); assert.equal(g.text, ''); assert.equal(g.state, 'waiting'); assert.equal(g.practice, undefined, 'it is a real voice'); assert.ok(g.loud && g.seconds > .5);
  assert.deepEqual((await send('keep=0'))[1], [{ later: true }]); assert.equal((await send('keep=1'))[0], 403, 'adults only, as always'); assert.equal((await all()).length, before + 1);
  assert.equal((await own({ id: g.id, do: 'show', text: 'is it a new game maybe' })).status, 200); const list = (await (await voices.GET(new Request('http://x/api/line-voices'))).json()).voices; assert.ok(list.some(v => v.id === g.id && v.words.length === 6));
}
test('a live site without a key keeps guesses for a person to write down', async () => { assert.equal((await (await GET(new Request('http://x/api/line-guess'))).json()).open, true); await visit(); assert.deepEqual(asked, []); });
test('LINE_LISTEN=later does the same when there is a key', async () => { process.env.LINE_LISTEN = 'later'; process.env.SARVAM_API_KEY = 'not-a-real-key'; await visit(); assert.deepEqual(asked, []); });
test('but nobody can guess when nobody could ever approve it', async () => { delete process.env.LINE_OWNER_PASSWORD; assert.equal((await send('keep=1&adult=1'))[0], 503); });
test('what is kept begins and ends with the voice, and its words move along with it', async () => {
  const { onlyVoice } = await import('../api/line-guess.js'), { readWav } = await import('../tools/line/book.mjs'), rate = 16000, pcm = new Float32Array(rate * 5); for (let i = rate * 1.5; i < rate * 3; i++) pcm[i] = .2 * Math.sin(i * .09);
  const k = await onlyVoice({ pcm, rate }, [['a', 1.5, 2], ['b', 2.1, 3]]), back = readWav(k.sound); assert.ok(k.seconds > 1.5 && k.seconds < 2.1, k.seconds); assert.ok(Math.abs(back.pcm.length / rate - k.seconds) < .02); assert.equal(Buffer.from(k.loud, 'base64').length, Math.ceil(back.pcm.length / 320));
  assert.ok(Math.abs(k.words[1][1] - k.words[0][1] - .6) < .002 && k.words[0][1] < .2 && k.words[1][2] <= k.seconds); const silent = await onlyVoice({ pcm: new Float32Array(rate), rate }); assert.equal(silent.seconds, 1);
});
