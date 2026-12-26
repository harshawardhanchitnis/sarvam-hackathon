// With a stand-in for Sarvam: who is told the answer, and what can reach a visitor.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const SECRET = 'a paper boat', asked = []; let says = 'क्या यह नाव है', right = false, writes = 'नहीं।', heard = '', touchy = 'no';
const nameOf = b => b.response_format?.json_schema.name || 'prism', since = async does => { const n = asked.length; const got = await does(); return [asked.slice(n), got]; };
const stand = http.createServer(async (q, s) => {
  const parts = []; for await (const c of q) parts.push(c); const raw = Buffer.concat(parts).toString('utf8'), out = b => { s.writeHead(200, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(b)); };
  if (q.url === '/speech-to-text') { heard = raw; return out({ transcript: says, words: says ? says.split(' ').map((text, i) => ({ text, start: i * .3, end: i * .3 + .25 })) : [], language_code: 'hi-IN', language_probability: 1 }); }
  const b = JSON.parse(raw); asked.push(b); if (q.url === '/v2/systemone') return out({ answers: Object.fromEntries(Object.entries(b.questions).map(([id, x]) => [id, { noul: id.startsWith('smile') && /crows/.test(x.instructions) ? .9 : .1 }])) });
  const kind = nameOf(b), n = asked.filter(x => nameOf(x) === kind).length;
  out({ choices: [{ message: { content: JSON.stringify({ judged: { right }, meaning: { english: 'Is it a boat', fit: true, touchy }, jokes: { home: `Joke ${n}.`, thing: n % 5 ? '' : 'The crows have refused.', already: '' }, reply: { says: writes, ends: writes && 'इशारा।' } }[kind]) } }] });
});
await new Promise(r => stand.listen(0, r)); test.after(() => stand.close());
Object.assign(process.env, { SARVAM_BASE_URL: `http://127.0.0.1:${stand.address().port}`, SARVAM_API_KEY: 'k', LINE_ANSWER: SECRET, LINE_OWNER_PASSWORD: 'correct horse battery', LINE_HINTS: 'It floats. | It is folded.', DATA_DIR: await mkdtemp(path.join(tmpdir(), 'line-')) }); delete process.env.SARVAM_MOCK;
const { EXAMPLES, inEnglish } = await import('../api/_wit.js'), { GET, POST, pass } = await import('../api/line-guess.js'), { wav, fakeSpeech } = await import('../api/_sample.js'), clip = wav(fakeSpeech('kya yeh naav hai', 1, 16000), 16000);
const send = () => POST(new Request('http://x/api/line-guess?keep=0', { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: clip })), go = async () => (await send()).text(), verdict = async () => JSON.parse((await go()).trim().split('\n')[1]).verdict;

test('only the judge is told the answer', async () => {
  const [calls, text] = await since(go), judge = calls.find(b => nameOf(b) === 'judged'), writer = calls.find(b => nameOf(b) === 'reply'), others = calls.filter(b => b !== judge);
  assert.deepEqual([...new Set(others.map(nameOf))].sort(), ['jokes', 'meaning', 'prism', 'reply']); assert.ok(JSON.stringify(judge.messages).includes(SECRET)); assert.ok(!JSON.stringify(others).includes(SECRET)); assert.match(writer.messages.at(-1).content, /It floats\.|It is folded\./); assert.deepEqual(Object.keys(judge.response_format.json_schema.schema.properties), ['right']); assert.ok(!text.includes(SECRET)); assert.match(text, /नहीं/);
});
test('a right guess always gets the same sentence, never one from the model, and no joke is paid for', async () => {
  right = true; writes = 'SOMETHING THE MODEL MADE UP'; const [calls, v] = await since(verdict); assert.ok(!calls.some(b => ['prism', 'reply'].includes(nameOf(b)))); assert.equal(v.right, true); assert.match(v.reply, /^बिलकुल सही! /); assert.ok(!JSON.stringify(v).includes('MADE UP')); assert.equal(v.pass, pass(v.reply, 'hi-IN')); assert.match(v.replyEnglish, /till Tuesday/); right = false;
});
test('if the model writes nothing, there is still a reply', async () => { writes = ''; const v = await verdict(); assert.ok(v.reply.length > 10); assert.ok(v.replyEnglish); writes = 'नहीं।'; });
test('the joke Prism likes best is the one they hear, and its English is ours', async () => { const [calls, v] = await since(verdict), told = JSON.parse(calls.find(b => nameOf(b) === 'reply').messages.at(-1).content); assert.equal(told.joke, 'The crows have refused.'); assert.match(v.replyEnglish, /^No\. The crows have refused\. A hint: it (floats|is folded)\.$/); assert.equal(v.reply, 'नहीं। इशारा।'); });
test('nobody jokes about a god, and nobody jokes with somebody who is grieving', async () => {
  touchy = 'yes'; let [calls, v] = await since(verdict); assert.ok(!calls.some(b => nameOf(b) === 'prism')); assert.equal(JSON.parse(calls.find(b => nameOf(b) === 'reply').messages.at(-1).content).joke, undefined); assert.match(v.replyEnglish, /^No, it isn’t that\./);
  touchy = 'sorry'; [calls, v] = await since(verdict); assert.ok(!calls.some(b => ['prism', 'reply'].includes(nameOf(b)))); assert.match(v.reply, /दुख हुआ/); assert.ok(!/hint/i.test(v.replyEnglish)); touchy = 'no';
});
test('our example jokes are short, end in a full stop and name no day', () => { assert.ok(EXAMPLES.length >= 12); for (const [guess, ...lines] of EXAMPLES) { assert.equal(lines.length, 3, guess); for (const line of lines) { assert.ok(line.split(' ').length <= 14, line); assert.match(line, /\.$/); assert.ok(!/day\b/i.test(line.replace(/every day|all day|a day/g, '')), line); } } assert.equal(inEnglish('', ''), 'No, it isn’t that. Please try again.'); });
test('words are asked for in the speaker’s own script', async () => { await go(); assert.match(heard, /name="mode"\r\n\r\ntranscribe/); });
test('no guessing until the answer and the owner’s password are both set', async () => {
  for (const name of ['LINE_ANSWER', 'LINE_OWNER_PASSWORD']) { const was = process.env[name]; delete process.env[name]; assert.equal((await send()).status, 503); assert.equal((await (await GET(new Request('http://x/api/line-guess'))).json()).open, false); process.env[name] = was; } assert.equal((await (await GET(new Request('http://x/api/line-guess'))).json()).open, true);
});
test('silence is only silence', async () => { says = ''; const n = asked.length; assert.deepEqual(JSON.parse(await go()).heard.words, []); assert.equal(asked.length, n); says = 'x'; });
test('when Sarvam fails, the visitor hears that it will be later and no more', async () => { stand.close(); stand.closeAllConnections(); const text = await go(); assert.deepEqual(JSON.parse(text.trim()), { later: true }); });
