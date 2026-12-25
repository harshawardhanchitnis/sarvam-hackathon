// The voice-note tool, run the way a person runs it, on a note made here: silence, a voice, a pause, a voice, silence.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const dir = await mkdtemp(path.join(tmpdir(), 'note-')); process.env.DATA_DIR = path.join(dir, 'data'); process.env.SARVAM_MOCK = '1';
const { wav } = await import('../api/_sample.js'), { along, all, read } = await import('../tools/line/book.mjs'), { speaking } = await import('../tools/line/add-voice.mjs'), tool = path.resolve(import.meta.dirname, '../tools/line/add-voice.mjs');
const run = (...a) => { const r = spawnSync('node', [tool, ...a], { cwd: dir, encoding: 'utf8', env: process.env }); return { ok: r.status === 0, out: r.stdout + r.stderr }; };
const rate = 16000, voice = (from, to) => i => i / rate >= from && i / rate < to ? 9000 * Math.sin(i * .09) * (.6 + .4 * Math.sin(i * .002)) : 0, parts = [voice(1.5, 2.6), voice(3.1, 4.2)], note = path.join(dir, 'note.wav'), empty = path.join(dir, 'empty.wav');
await writeFile(note, wav(Int16Array.from({ length: 6 * rate }, (_, i) => parts[0](i) + parts[1](i)), rate)); await writeFile(empty, wav(new Int16Array(3 * rate), rate)); let ffmpeg = true; try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { ffmpeg = false; }

test('it finds the voice between the silences', () => { const loud = Array.from({ length: 300 }, (_, i) => (i >= 75 && i < 130) || (i >= 155 && i < 210) ? .7 : .02), [a, b] = speaking(loud); assert.ok(Math.abs(a - 1.36) < .05 && Math.abs(b - 4.42) < .05, `${a} ${b}`); assert.equal(speaking(new Array(300).fill(.02)), null); });
test('words without times are laid along the loud parts, in order', () => { const loud = Array.from({ length: 200 }, (_, i) => i >= 20 && i < 80 || i >= 120 && i < 180 ? .7 : 0), w = along(['एक', 'दो', 'तीन', 'चार'], loud); w.forEach(([, a, b], i) => { assert.ok(b > a); if (i) assert.ok(a >= w[i - 1][1] - .001); }); assert.ok(w[0][1] >= .38 && w.at(-1)[2] <= 3.62); for (const none of [[], [0, 0, 0]]) along(['a', 'b'], none).forEach(([, a, b]) => assert.ok(Number.isFinite(a) && b > a)); });
test('a note goes in only with a clear yes from an adult, is trimmed, waits for the owner, and leaves without a trace', { skip: !ffmpeg && 'needs ffmpeg' }, async () => {
  assert.ok(!run(note).ok); assert.ok(!run(note, '--adult').ok); assert.ok(!run(note, '--agreed', 'typed haan').ok); assert.equal((await all()).length, 0);
  assert.match(run(empty, '--adult', '--agreed', 'typed haan', '--words', 'x').out, /can't hear anyone/); assert.equal((await all()).length, 0);
  const got = run(note, '--adult', '--agreed', 'typed haan', '--name', 'Asha', '--lang', 'hi-IN', '--words', 'कोई नया ऐप है क्या', '--english', 'Is it some new app?'); assert.ok(got.ok, got.out); const [g] = await all(); assert.equal(g.state, 'waiting'); assert.equal(g.name, 'Asha'); assert.equal(g.practice, undefined); assert.equal(g.words.length, 5); assert.ok(g.seconds > 2.5 && g.seconds < 3.4, g.seconds + ' s'); assert.equal(g.agreed.how, 'typed haan');
  assert.ok(run('--show', g.id).ok); assert.equal((await read(g.id)).state, 'shown'); assert.match(run('--list').out, /1 real voices in 1 languages, 1 shown/); assert.ok(run('--remove', g.id).ok); assert.equal((await all()).length, 0);
});
test('the owner can add one from a phone: cut, evened out, written down, and it waits', async () => {
  const { cut } = await import('../public/line/note.js'), { toWav } = await import('../public/shared/mic.js'), { counts } = await import('../tools/line/book.mjs'), x = Float32Array.from({ length: 6 * rate }, (_, i) => (parts[0](i) + parts[1](i)) / 32768), rms = v => Math.sqrt(v.reduce((s, q) => s + q * q, 0) / v.length);
  const quiet = cut(x.map(v => v * .05)), shouted = cut(x.map(v => v * 3)); for (const v of [quiet, shouted]) { assert.ok(v.length / rate > 2.8 && v.length / rate < 3.4, v.length / rate + ' s'); assert.ok(v.every(q => Math.abs(q) < .99)); } assert.ok(Math.abs(20 * Math.log10(rms(quiet) / rms(shouted))) < 1, 'a whisper and a shout are equally loud'); assert.equal(cut(new Float32Array(3 * rate)), null);
  process.env.LINE_OWNER_PASSWORD = 'correct horse battery'; const { POST } = await import('../api/line-owner.js'), ask = (body, headers = { 'x-owner': 'correct%20horse%20battery' }) => POST(new Request('http://x/api/line-owner', { method: 'POST', headers, body: JSON.stringify({ do: 'note', ...body }) })), sound = Buffer.from(await toWav(quiet, rate).arrayBuffer()).toString('base64'), yes = { sound, type: 'audio/wav', adult: true, agreed: 'typed haan' };
  const before = (await all()).length; assert.equal((await ask(yes, { 'x-owner': 'wrong' })).status, 401); for (const no of [{ ...yes, adult: false }, { ...yes, agreed: ' ' }]) assert.equal((await ask(no)).status, 422); assert.equal((await ask({ ...yes, sound: '' })).status, 400); assert.equal((await all()).length, before);
  const r = await ask({ ...yes, name: 'Asha' }); assert.equal(r.status, 200); const { guess: g } = await r.json(); assert.equal(g.state, 'waiting'); assert.equal(g.name, 'Asha'); assert.equal(g.how, 'note'); assert.equal(g.agreed.how, 'typed haan'); assert.equal(g.key, undefined); assert.ok(g.text && g.words.length && g.words.every(([, a, b]) => b > a)); assert.ok(g.seconds > 2.8 && g.seconds < 3.4); assert.equal((await counts()).guess, 1);
  const odd = await (await ask({ ...yes, sound: Buffer.alloc(5000, 7).toString('base64'), type: 'audio/ogg; codecs=opus' })).json(); assert.equal(odd.guess.type, 'audio/ogg'); assert.ok(odd.guess.seconds >= 1);
});
