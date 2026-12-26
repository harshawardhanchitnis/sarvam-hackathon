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
test('words wait for a pause, and a laugh before or after them is no word', () => {
  const sound = (...parts) => parts.flatMap(([seconds, v]) => new Array(Math.round(seconds * 50)).fill(v)), near = (w, times) => w.forEach(([word, a], i) => assert.ok(Math.abs(a - times[i]) < .16, `${word} begins at ${a} instead of ${times[i]}`));
  near(along(['उम्म…', 'कोई', 'ऐप', 'है'], sound([.8, .9], [.4, 0], [.3, .8], [.06, .2], [.3, .8], [.06, .2], [.3, .8])), [0, 1.2, 1.56, 1.92]);          // a long "umm" and a breath
  const said = [[.45, .8], [.14, .1], [.45, .8], [.14, .1], [.45, .8]], laugh = [.6, .7], breath = [.35, 0], words = ['वेबसाइट', 'लग्नाची', 'वेबसाइट'];
  near(along(words, sound(laugh, breath, ...said)), [.95, 1.54, 2.13]); near(along(words, sound(...said, breath, laugh)), [0, .59, 1.18]);
});
test('a long note is timed quickly, and more words than there was time for still go in order', () => {
  const loud = Array.from({ length: 1450 }, (_, i) => i % 23 < 18 ? .7 : .05), t = performance.now(), many = along(new Array(70).fill('वेबसाइट'), loud); assert.ok(performance.now() - t < 4000); assert.equal(many.length, 70);
  for (const w of [many, along(new Array(40).fill('a'), new Array(50).fill(.8))]) w.forEach(([, a, b], i) => assert.ok(b > a && (!i || a >= w[i - 1][1])));
});
test('a note goes in only with a clear yes from an adult, is trimmed, waits for the owner, and leaves without a trace', { skip: !ffmpeg && 'needs ffmpeg' }, async () => {
  assert.ok(!run(note).ok); assert.ok(!run(note, '--adult').ok); assert.ok(!run(note, '--agreed', 'typed haan').ok); assert.equal((await all()).length, 0);
  assert.match(run(empty, '--adult', '--agreed', 'typed haan', '--words', 'x').out, /can't hear anyone/); assert.equal((await all()).length, 0);
  const got = run(note, '--adult', '--agreed', 'typed haan', '--name', 'Asha', '--lang', 'hi-IN', '--words', 'कोई नया ऐप है क्या', '--english', 'Is it some new app?'); assert.ok(got.ok, got.out); const [g] = await all(); assert.equal(g.state, 'waiting'); assert.equal(g.name, 'Asha'); assert.equal(g.practice, undefined); assert.equal(g.words.length, 5); assert.ok(g.seconds > 2.5 && g.seconds < 3.4, g.seconds + ' s'); assert.equal(g.agreed.how, 'typed haan');
  assert.ok(run('--show', g.id).ok); assert.equal((await read(g.id)).state, 'shown'); assert.match(run('--list').out, /1 real voices in 1 languages, 1 shown/); assert.ok(run('--remove', g.id).ok); assert.equal((await all()).length, 0);
});
test('the owner can add one from a phone: cut, evened out, written down, and it waits', async () => {
  const { cut } = await import('../public/line/note.js'), { toWav } = await import('../public/shared/mic.js'), { counts } = await import('../tools/line/book.mjs'), x = Float32Array.from({ length: 6 * rate }, (_, i) => (parts[0](i) + parts[1](i)) / 32768), rms = v => Math.sqrt(v.reduce((s, q) => s + q * q, 0) / v.length);
  const quiet = cut(x.map(v => v * .05)), shouted = cut(x.map(v => v * 3)); for (const v of [quiet, shouted]) { assert.ok(v.length / rate > 2.8 && v.length / rate < 3.4, v.length / rate + ' s'); assert.ok(v.every(q => Math.abs(q) < .99)); } assert.ok(Math.abs(20 * Math.log10(rms(quiet) / rms(shouted))) < 1, 'a whisper and a shout are equally loud'); assert.equal(cut(new Float32Array(3 * rate)), null);
  process.env.LINE_OWNER_PASSWORD = 'correct horse battery'; const { POST } = await import('../api/line-owner.js'), ask = (body, headers = { 'x-owner': 'correct%20horse%20battery' }) => POST(new Request('http://x/api/line-owner', { method: 'POST', headers, body: JSON.stringify({ do: 'note', ...body }) })), sound = Buffer.from(await toWav(quiet, rate).arrayBuffer()).toString('base64'), yes = { sound, type: 'audio/wav', adult: true, agreed: 'typed haan', hear: true };
  const before = (await all()).length; assert.equal((await ask(yes, { 'x-owner': 'wrong' })).status, 401); for (const no of [{ ...yes, adult: false }, { ...yes, agreed: ' ' }]) assert.equal((await ask(no)).status, 422); assert.equal((await ask({ ...yes, sound: '' })).status, 400); assert.equal((await all()).length, before);
  const r = await ask({ ...yes, name: 'Asha' }); assert.equal(r.status, 200); const { guess: g } = await r.json(); assert.equal(g.state, 'waiting'); assert.equal(g.name, 'Asha'); assert.equal(g.how, 'note'); assert.equal(g.agreed.how, 'typed haan'); assert.equal(g.key, undefined); assert.ok(g.text && g.words.length && g.words.every(([, a, b]) => b > a)); assert.ok(g.seconds > 2.8 && g.seconds < 3.4); assert.equal((await counts()).guess, 1);
  const odd = await (await ask({ ...yes, sound: Buffer.alloc(5000, 7).toString('base64'), type: 'audio/ogg; codecs=opus' })).json(); assert.equal(odd.guess.type, 'audio/ogg'); assert.ok(odd.guess.seconds >= 1);
});
test('without credits: a note waits for its words, somebody writes them down, and Sarvam is never asked', async () => {
  const { POST } = await import('../api/line-owner.js'), { counts, read } = await import('../tools/line/book.mjs'), { toWav } = await import('../public/shared/mic.js'), key = { 'x-owner': 'correct%20horse%20battery' }, ask = async body => { const r = await POST(new Request('http://x/api/line-owner', { method: 'POST', headers: key, body: JSON.stringify(body) })); return [r.status, await r.json().catch(() => ({}))]; };
  const sound = Buffer.from(await toWav(Float32Array.from({ length: 2 * rate }, (_, i) => .3 * Math.sin(i * .09)), rate).arrayBuffer()).toString('base64'), note = { do: 'note', sound, type: 'audio/wav', adult: true, agreed: 'typed haan' }, spent = (await counts()).guess || 0;
  const [, { guess: a }] = await ask(note); assert.equal(a.text, ''); assert.equal(a.state, 'waiting'); assert.equal(a.practice, undefined, 'a real voice stays real'); assert.equal((await ask({ id: a.id, do: 'show' }))[0], 422);
  const [ok, { guess: shown }] = await ask({ id: a.id, do: 'show', text: 'নতুন দোকান নাকি', english: 'A new shop?' }); assert.equal(ok, 200); assert.equal(shown.lang, 'bn-IN', 'its letters say which language'); assert.equal(shown.words.length, 3); assert.ok(shown.words.every(([, x, y]) => y > x && y <= 2.1)); assert.equal(shown.by, 'hand');
  const [, { guess: b }] = await ask({ ...note, text: 'लग्नाची वेबसाइट', lang: 'mr', english: 'A wedding website' }); assert.equal(b.lang, 'mr-IN'); assert.equal(b.words.length, 2); assert.equal(b.english, 'A wedding website'); assert.equal(b.right, null); assert.equal((await ask({ ...note, text: 'x', adult: false }))[0], 422, 'typing it changes nothing about consent');
  assert.equal((await counts()).guess || 0, spent, 'not one paid call'); const [, { guess: same }] = await ask({ id: b.id, do: 'hear' }); assert.equal(same.text, b.text); assert.equal((await counts()).guess || 0, spent, 'what has words is not heard again');
  const [, { guess: c }] = await ask(note), [st, { guess: heard }] = await ask({ id: c.id, do: 'hear' }); assert.equal(st, 200); assert.ok(heard.text && heard.words.length); assert.equal((await counts()).guess, spent + 1); assert.equal((await read(c.id)).state, 'waiting', 'and it still needs a yes');
  for (const more of [{ again: true }, { again: true, lang: 'xx' }, { lang: 'ta' }]) assert.equal((await ask({ id: b.id, do: 'hear', ...more }))[1].guess.text, b.text); assert.equal((await counts()).guess, spent + 1, 'only again, and only once somebody has said which language it is');
  const [, { guess: d }] = await ask({ id: b.id, do: 'hear', again: true, lang: 'ta' }); assert.notEqual(d.text, b.text); assert.equal(d.state, 'waiting'); assert.equal((await counts()).guess, spent + 2);
});

test('Hindi, Marathi and English are told apart, also when they are typed in English letters', async () => {
  const { langOf } = await import('../api/line-owner.js');
  for (const [lang, ...texts] of [['mr', 'लग्नाची वेबसाइट असेल', 'काहीतरी नवीन अ‍ॅप आहे', 'तू गेम बनवतोय का?', 'रोबोट बनवत आहेस काय?', 'पुण्याच्या ट्रॅफिकसाठी काहीतरी', 'शाळेसाठी अ‍ॅप', 'navin app asel kahitari', 'robot banavtoyes ka'],
    ['hi', 'एक रोबोट बना रहे हो?', 'कोई नया ऐप है क्या', 'शादी की वेबसाइट', 'चाचा की दुकान', 'रोबोट', 'पहले खाना खा लो', 'koi naya app hai kya', 'robot bana rahe ho', 'shaadi ki website'],
    ['en', 'Something with AI, obviously', 'Is it a robot?', 'A new game', 'A robot'], ['ta', 'ஒரு புது கேம் தானே?'], ['ur', 'کوئی نئی ایپ ہے']]) for (const t of texts) assert.equal(langOf('', t), lang + '-IN', t);
  assert.equal(langOf('mr', 'रोबोट'), 'mr-IN', 'what the owner chose comes first');
});
