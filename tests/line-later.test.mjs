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
test('when Sarvam is silent or broken the guess is kept all the same, and nobody waits long', async () => {
  const { spawnSync } = await import('node:child_process'), run = how => { const r = spawnSync('node', ['--input-type=module', '-e', `
    const { PATIENCE, POST } = await import('./api/line-guess.js'), { all } = await import('./tools/line/book.mjs'), { wav, fakeSpeech } = await import('./api/_sample.js'); PATIENCE.hear = PATIENCE.answer = .3; console.error = () => {};
    const ok = o => new Response(JSON.stringify(o)), chat = o => ok({ choices: [{ message: { content: JSON.stringify(o) } }] }), never = () => new Promise(() => {}), how = ${JSON.stringify(how)};
    globalThis.fetch = async (url, init) => { if (how === 'mute') return never(); if (how === 'broken') return new Response('{}', { status: 402 }); if (/speech-to-text/.test(url)) return ok({ transcript: how === 'rude' ? 'bullshit' : 'a kite', language_code: 'en-IN', words: [{ text: 'a', start: 0, end: .2 }, { text: 'kite', start: .3, end: .6 }] }); if (/judged/.test(init.body)) return how === 'nojudge' ? never() : chat({ right: false }); if (how === 'rude') throw new Error('nobody may be asked for a joke about this'); return never(); };
    const r = await POST(new Request('http://x/api/line-guess?keep=1&adult=1', { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: wav(fakeSpeech('a kite', 1, 16000), 16000), duplex: 'half' })); const lines = (await r.text()).trim().split('\\n').map(l => JSON.parse(l)); const [g] = await all(); console.log(JSON.stringify({ lines, g })); process.exit(0);`], { env: { ...process.env, VERCEL_ENV: 'production', SARVAM_API_KEY: 'not-a-real-key', LINE_ANSWER: 'a test', LINE_LISTEN: '', LINE_OWNER_PASSWORD: 'correct horse battery', DATA_DIR: path.join(process.env.DATA_DIR, how) }, encoding: 'utf8' }); return JSON.parse(r.stdout); };
  for (const how of ['mute', 'broken']) { const { lines, g } = run(how); assert.deepEqual(lines[0], { later: true }, how); assert.ok(lines[1].kept.id); assert.equal(g.text, ''); assert.equal(g.right, null); }
  const quiet = run('nojudge'); assert.deepEqual(quiet.lines.map(l => Object.keys(l)[0]), ['heard', 'later', 'kept']); assert.equal(quiet.g.text, 'a kite'); assert.equal(quiet.g.right, null, 'nobody has checked it');
  const rude = run('rude'); assert.equal(rude.g.fit, false, 'the owner is warned'); assert.ok(rude.lines[1].verdict.reply); assert.ok(!/bullshit/.test(JSON.stringify(rude.lines[1])));
  const plain = run('noreply'); assert.deepEqual(plain.lines.map(l => Object.keys(l)[0]), ['heard', 'verdict', 'kept']); assert.ok(plain.lines[1].verdict.reply && plain.lines[1].verdict.pass, 'a sentence from the shelf'); assert.equal(plain.g.right, false);
});
test('words with swearing in them are flagged on the owner’s page too', async () => {
  process.env.LINE_OWNER_PASSWORD = 'correct horse battery'; const add = async text => (await (await own({ do: 'note', sound: Buffer.from(clip instanceof Blob ? await clip.arrayBuffer() : clip).toString('base64'), type: 'audio/wav', agreed: 'typed haan', adult: true, text })).json()).guess;
  assert.equal((await add('साला कुछ भी')).fit, false); const g = await add('मसाला डिब्बा'); assert.equal(g.fit, null); assert.equal((await (await own({ id: g.id, do: 'words', text: 'what bullshit' })).json()).guess.fit, false);
});
