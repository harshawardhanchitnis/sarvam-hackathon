// The two books, on this computer and on the live site, end up the same. The live site here is npm run dev with a store of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
const root = path.resolve(import.meta.dirname, '..'), folder = () => mkdtemp(path.join(tmpdir(), 'sync-')), port = 4700 + Math.floor(Math.random() * 200), site = 'http://localhost:' + port, password = 'पासवर्ड 100% सही';
process.env.DATA_DIR = await folder(); process.env.SARVAM_MOCK = '1';
const book = await import('../tools/line/book.mjs'), { wav, fakeSpeech } = await import('../api/_sample.js'), clip = wav(fakeSpeech('a paper boat', 1, 16000), 16000);
const env = { ...process.env, LINE_OWNER_PASSWORD: password, LINE_ANSWER: 'a kite' }, live = spawn('node', ['dev.mjs'], { cwd: root, env: { ...env, PORT: port, DATA_DIR: await folder() }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => live.stdout.once('data', r)); test.after(() => live.kill());
const sync = async (...more) => (await promisify(execFile)('node', ['tools/line/sync.mjs', site, ...more], { cwd: root, env })).stdout.trim().split('\n').slice(-2).join(' ');
const own = async (body, headers = { 'x-owner': encodeURIComponent(password) }) => { const r = await fetch(site + '/api/line-owner', { method: body ? 'POST' : 'GET', headers, ...(body && { body: JSON.stringify(body) }) }); return { status: r.status, ...await r.json() }; };
const voice = (text, more) => book.keep({ sound: clip, type: 'audio/wav', lang: 'ta-IN', text, words: [[text, 0, 1]], seconds: 1, loud: '', state: 'shown', agreed: { public: true, adult: true, how: 'typed yes' }, ...more });

test('voice notes reach the page, guesses from the page reach the film, and what is taken down goes from both', async () => {
  const a = await voice('from a voice note'), p = await voice('only practice', { practice: true }), b = await own({ do: 'bring', guess: { id: 'gfromthepage', lang: 'bn-IN', text: 'from the page', words: [['x', 0, 1]], seconds: 1, state: 'shown', type: 'audio/wav', at: new Date().toISOString(), agreed: { public: true, adult: true } }, sound: Buffer.from(clip).toString('base64') }); assert.equal(b.status, 200);
  assert.match(await sync('--dry'), /1 sent to the site, 1 brought here/); assert.equal((await own()).guesses.length, 1, 'a dry run changes nothing');
  assert.match(await sync(), /1 sent to the site, 1 brought here, 0 changed, 0 taken down.*2 voices in 2 languages/); assert.match(await sync(), /0 sent to the site, 0 brought here, 0 changed, 0 taken down/, 'twice changes nothing');
  assert.deepEqual((await own()).ids.sort(), [a.id, 'gfromthepage'].sort(), 'practice stays here'); assert.equal((await book.read('gfromthepage')).text, 'from the page'); assert.equal(Buffer.compare(await book.sound(await book.read('gfromthepage')), Buffer.from(clip)), 0); assert.ok(await book.read(p.id));
  // The later edit wins, whichever side it was made on.
  await book.change(a.id, { name: 'Asha' }); await own({ id: 'gfromthepage', do: 'words', english: 'better English' }); assert.match(await sync(), /2 changed/); assert.equal((await own()).guesses.find(g => g.id === a.id).name, 'Asha'); assert.equal((await book.read('gfromthepage')).english, 'better English'); assert.match(await sync(), /0 changed/);
  // The person who sent the note uses the key they were given, on the live page.
  const down = await fetch(site + '/api/line-voices', { method: 'POST', body: JSON.stringify(a) }); assert.equal(down.status, 200); await book.takeDown('gfromthepage'); assert.match(await sync(), /2 taken down.*0 voices/); assert.equal(await book.read(a.id), null); assert.deepEqual((await own()).ids, []);
  assert.equal((await own({ do: 'bring', guess: { id: a.id }, sound: '' })).status, 410, 'and it stays down');
});
test('nobody brings a voice in without the password, or without a yes', async () => {
  assert.equal((await own({ do: 'bring', guess: {} }, { 'x-owner': 'no' })).status, 401); assert.equal((await own({ do: 'bring', guess: { id: '../../x' } })).status, 410); const r = await own({ do: 'bring', guess: { id: 'gnoconsent1', type: 'audio/wav' }, sound: 'aGVsbG8=' }); assert.equal(r.status, 422); assert.equal((await own()).ids.includes('gnoconsent1'), false);
});
