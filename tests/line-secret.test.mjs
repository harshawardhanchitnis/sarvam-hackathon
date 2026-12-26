// With a stand-in for Sarvam: who is told the answer, and what can reach a visitor.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const SECRET = 'a paper boat', asked = []; let says = 'क्या यह नाव है', right = false, writes = 'नहीं।', heard = '', touchy = 'no', dull = false, busy = false, doubt = false, means = 'Is it a boat';
const nameOf = b => b.response_format?.json_schema.name || 'prism', since = async does => { const n = asked.length; const got = await does(); return [asked.slice(n), got]; };
const stand = http.createServer(async (q, s) => {
  const parts = []; for await (const c of q) parts.push(c); const raw = Buffer.concat(parts).toString('utf8'), out = b => { s.writeHead(200, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(b)); };
  if (q.url === '/speech-to-text') { heard = raw; return out({ transcript: says, words: says ? says.split(' ').map((text, i) => ({ text, start: i * .3, end: i * .3 + .25 })) : [], language_code: 'hi-IN', language_probability: 1 }); }
  const b = JSON.parse(raw); asked.push(b); if (q.url === '/v2/systemone') return out({ answers: Object.fromEntries(Object.entries(b.questions).map(([id, x]) => [id, { noul: id.startsWith('smile') && /crows/.test(x.instructions) ? .9 : .1 }])) });
  const kind = nameOf(b), n = asked.filter(x => nameOf(x) === kind).length; if (busy && kind === 'jokes') { s.writeHead(429); return s.end(); }
  out({ choices: [{ message: { content: JSON.stringify({ judged: { right: right && !(doubt && b.messages.at(-1).content.includes(means)) }, meaning: { english: means, fit: true, touchy }, jokes: { home: `Joke ${n}.`, thing: n % 5 || dull ? '' : 'The crows have refused.', already: '' }, reply: { says: writes, ends: writes && 'इशारा।' } }[kind]) } }] });
});
await new Promise(r => stand.listen(0, r)); test.after(() => stand.close());
Object.assign(process.env, { SARVAM_BASE_URL: `http://127.0.0.1:${stand.address().port}`, SARVAM_API_KEY: 'k', LINE_ANSWER: SECRET, LINE_OWNER_PASSWORD: 'correct horse battery', LINE_HINTS: 'It floats. | It is folded.', DATA_DIR: await mkdtemp(path.join(tmpdir(), 'line-')) }); delete process.env.SARVAM_MOCK;
const { EXAMPLES, inEnglish } = await import('../api/_wit.js'), { LIKELY, ours, seen } = await import('../api/_likely.js'), { GET, POST, pass } = await import('../api/line-guess.js'), { wav, fakeSpeech } = await import('../api/_sample.js'), clip = wav(fakeSpeech('kya yeh naav hai', 1, 16000), 16000);
const send = (more = '') => POST(new Request('http://x/api/line-guess?keep=0' + more, { method: 'POST', headers: { 'content-type': 'audio/wav', 'x-forwarded-for': 'visitor ' + asked.length }, body: clip })), go = async () => (await send()).text(), verdict = async () => JSON.parse((await go()).trim().split('\n')[1]).verdict;

test('only the judge is told the answer', async () => {
  const [calls, text] = await since(go), judge = calls.find(b => nameOf(b) === 'judged'), writer = calls.find(b => nameOf(b) === 'reply'), others = calls.filter(b => b !== judge);
  assert.deepEqual([...new Set(others.map(nameOf))].sort(), ['jokes', 'meaning', 'prism', 'reply']); assert.ok(JSON.stringify(judge.messages).includes(SECRET)); assert.ok(!JSON.stringify(others).includes(SECRET)); assert.match(writer.messages.at(-1).content, /It floats\.|It is folded\./); assert.deepEqual(Object.keys(judge.response_format.json_schema.schema.properties), ['right']); assert.ok(!text.includes(SECRET)); assert.match(text, /नहीं/);
});
test('a right guess always gets the same sentence, never one from the model, and no joke is paid for', async () => {
  right = true; writes = 'SOMETHING THE MODEL MADE UP'; const [calls, v] = await since(verdict); assert.ok(!calls.some(b => ['prism', 'reply'].includes(nameOf(b)))); assert.equal(v.right, true); assert.match(v.reply, /^बिलकुल सही! /); assert.ok(!JSON.stringify(v).includes('MADE UP')); assert.equal(v.pass, pass(v.reply, 'hi-IN')); assert.match(v.replyEnglish, /till Tuesday/); right = false;
});
test('if the model writes nothing, there is still a reply', async () => { writes = ''; const v = await verdict(); assert.ok(v.reply.length > 10); assert.ok(v.replyEnglish); writes = 'नहीं।'; });
test('the joke Prism likes best is the one they hear, and its English is ours', async () => { const [calls, v] = await since(verdict), told = JSON.parse(calls.find(b => nameOf(b) === 'reply').messages.at(-1).content); assert.equal(told.joke, 'The crows have refused.'); assert.match(v.replyEnglish, /^No\. The crows have refused\. A hint: it (floats|is folded)\.$/); assert.equal(v.reply, 'नहीं। इशारा।'); });
test('one or two words have to be right twice, as they were heard and in English', async () => {
  const sentence = says; right = doubt = true;
  for (const [words, times] of [['नाव', 2], [sentence, 1]]) { says = words; const [calls, v] = await since(verdict); assert.equal(calls.filter(b => nameOf(b) === 'judged').length, times); assert.equal(v.right, times === 1); assert.match(v.replyEnglish, times === 1 ? /^Exactly right/ : /^No\. The crows have refused\./); }
  says = sentence; right = doubt = false;
});
test('whoever names only what everybody can see is told so, and asked again', async () => {
  for (const [english, judged, is] of [['A rangoli?', true, false], ['Some kind of pattern', false, false], ['The very same rangoli', true, true], ['The very same rangoli', false, false]]) {
    means = english; right = judged; const [calls, v] = await since(verdict); assert.equal(v.right, is, english); assert.ok(!calls.some(b => ['prism', 'reply'].includes(nameOf(b))), english); assert.match(v.replyEnglish, is ? /^Exactly right/ : /^Yes, we can all see that\./); assert.equal(v.pass, pass(v.reply, 'hi-IN'));
  }
  means = 'Is it a boat'; right = false;
  for (const guess of ['Kolam?', 'A Diwali rangoli?', 'It’s a kolam', 'You’re drawing a kolam with rice flour on the doorstep', 'A website.', 'Lines and dots.', 'Rangoli, obviously', 'Looks like a rangoli to me']) assert.equal(seen(guess), 'yes', guess);
  for (const guess of ['The same drawing', 'The very same rangoli']) assert.equal(seen(guess), 'maybe', guess);
  for (const guess of ['A picture of Ganesha', 'A rangoli competition', 'A machine that draws kolams', 'A drawing of a peacock', 'A T-shirt design', 'A new house for Diwali', 'Nothing at all', 'A line of ants', 'either a rangoli or a cake', '']) assert.equal(seen(guess), 'no', guess);
});
test('a joke of ours goes in among Sarvam’s, and is told when nothing better comes', async () => { dull = true; const v = await verdict(); dull = false; assert.match(v.replyEnglish, /^No\. There is nowhere to park it\. A hint/); });
test('a joke of ours is about the thing itself, or isn’t told at all', () => {
  for (const [guess, words] of [['A tree house?', /crows/], ['A robot dog?', /sofa/], ['A birthday cake', /children|tasted/], ['Something with AI, obviously', /uncle|mother/], ['New curtains for the house?', /curtain|climbed/], ['I am not sure', /father/]]) assert.match(ours(guess), words, guess);
  for (const guess of ['A house for birds', 'It is not a cake', 'A robot that makes tea', 'A drone that brings vegetables', 'What a day', '']) assert.equal(ours(guess), '', guess);
  for (const [words, jokes] of LIKELY) for (const joke of jokes) { assert.match(joke, /\.$/, joke); assert.ok(joke.split(' ').length <= 14, joke); assert.ok(!/(mon|tues|wednes|thurs|fri|satur|sun)day/i.test(joke), joke); assert.ok(!/\b(no|yes)\b[.,]/i.test(joke), `${words} ${joke}`); }
});
test('nobody jokes about a god, and nobody jokes with somebody who is grieving', async () => {
  touchy = 'yes'; let [calls, v] = await since(verdict); assert.ok(!calls.some(b => nameOf(b) === 'prism')); assert.equal(JSON.parse(calls.find(b => nameOf(b) === 'reply').messages.at(-1).content).joke, undefined); assert.match(v.replyEnglish, /^No, it isn’t that\./);
  touchy = 'sorry'; [calls, v] = await since(verdict); assert.ok(!calls.some(b => ['prism', 'reply'].includes(nameOf(b)))); assert.match(v.reply, /दुख हुआ/); assert.ok(!/hint/i.test(v.replyEnglish)); touchy = 'no';
});
test('our example jokes are short, end in a full stop and name no day', () => { assert.ok(EXAMPLES.length >= 12); for (const [guess, ...lines] of EXAMPLES) { assert.equal(lines.length, 3, guess); for (const line of lines) { assert.ok(line.split(' ').length <= 14, line); assert.match(line, /\.$/); assert.ok(!/day\b/i.test(line.replace(/every day|all day|a day/g, '')), line); } } assert.equal(inEnglish('', ''), 'No, it isn’t that. Please try again.'); });
test('words are asked for in the speaker’s own script, and in the language they said they would speak', async () => {
  await go(); assert.match(heard, /name="mode"\r\n\r\ntranscribe/); assert.match(heard, /name="language_code"\r\n\r\nunknown/);
  for (const [lang, asks] of [['ta', 'ta-IN'], ['od', 'od-IN'], ['xx', 'unknown'], ['constructor', 'unknown'], ['', 'unknown']]) { await (await send('&lang=' + lang)).text(); assert.ok(heard.includes(`name="language_code"\r\n\r\n${asks}\r\n`), lang); }
});
test('a typed guess is answered like any other, in the language of its letters, and is never kept', async () => {
  const type = (text, more = '') => POST(new Request('http://x/api/line-guess?keep=1&adult=1' + more, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': 'typist ' + asked.length }, body: typeof text === 'string' ? JSON.stringify({ text }) : JSON.stringify(text) })), lines = async r => (await r.text()).trim().split('\n').map(l => JSON.parse(l));
  heard = ''; const [first, second, ...rest] = await lines(await type('  ஒரு   படகு?  ')); assert.equal(heard, '', 'nobody listens to what was typed'); assert.deepEqual([first.heard.text, first.heard.lang, first.heard.words.map(w => w.text)], ['ஒரு படகு?', 'ta-IN', ['ஒரு', 'படகு?']]); assert.ok(first.heard.words.every(w => w.end > w.start)); assert.equal(second.verdict.lang, 'ta-IN'); assert.ok(second.verdict.reply); assert.equal(rest.length, 0, 'not kept, even when the page asks for it');
  assert.equal((await lines(await type('ek naav hai kya')))[0].heard.lang, 'hi-IN'); assert.equal((await lines(await type('a boat')))[0].heard.lang, 'en-IN'); assert.equal((await lines(await type('mayil', '&lang=ta')))[0].heard.lang, 'ta-IN'); assert.equal((await lines(await type('x'.repeat(999))))[0].heard.text.length, 160);
  assert.equal((await lines(await type('is it a BOAT?')))[1].verdict.english, '', 'English is not translated into English'); for (const none of ['', '  ?! ', {}, null, { text: null }]) assert.equal((await type(none)).status, 422, JSON.stringify(none));
});
test('a voice note is heard in the language the builder says it is in', async () => {
  const { POST: owner } = await import('../api/line-owner.js'), ask = async o => (await owner(new Request('http://x/api/line-owner', { method: 'POST', headers: { 'x-owner': 'correct%20horse%20battery' }, body: JSON.stringify(o) }))).json(), inLang = code => assert.ok(heard.includes(`name="language_code"\r\n\r\n${code}\r\n`), code);
  const { guess } = await ask({ do: 'note', sound: Buffer.from(clip).toString('base64'), type: 'audio/wav', adult: true, agreed: 'typed haan', hear: true }); inLang('unknown'); await ask({ id: guess.id, do: 'hear', again: true, lang: 'ta' }); inLang('ta-IN');
  await ask({ do: 'note', sound: Buffer.from(clip).toString('base64'), type: 'audio/wav', adult: true, agreed: 'typed haan', hear: true, lang: 'od' }); inLang('od-IN');
});
test('no guessing until the answer and the owner’s password are both set', async () => {
  for (const name of ['LINE_ANSWER', 'LINE_OWNER_PASSWORD']) { const was = process.env[name]; delete process.env[name]; assert.equal((await send()).status, 503); assert.equal((await (await GET(new Request('http://x/api/line-guess'))).json()).open, false); process.env[name] = was; } assert.equal((await (await GET(new Request('http://x/api/line-guess'))).json()).open, true);
});
test('silence is only silence', async () => { says = ''; const n = asked.length; assert.deepEqual(JSON.parse(await go()).heard.words, []); assert.equal(asked.length, n); says = 'x'; });
test('when Sarvam says that’s enough for this minute, there is still an answer, and the next guess asks for fewer jokes', async () => {
  const jokes = calls => calls.filter(b => nameOf(b) === 'jokes').length; busy = true; let [calls, v] = await since(verdict); assert.equal(jokes(calls), 5); assert.equal(v.right, false); assert.match(v.replyEnglish, /nowhere to park it/);
  busy = false; [calls, v] = await since(verdict); assert.equal(jokes(calls), 2); assert.ok(v.reply);
});
test('when Sarvam fails, the visitor hears that it will be later and no more', async () => { stand.close(); stand.closeAllConnections(); const text = await go(); assert.deepEqual(JSON.parse(text.trim()), { later: true }); });
