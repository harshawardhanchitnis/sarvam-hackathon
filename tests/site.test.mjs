// What every page is served with. dev.mjs reads the same rules as the live site.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

process.env.SARVAM_MOCK = '1';
const { server } = await import('../dev.mjs');
await new Promise(r => server.listen(0, r)); test.after(() => server.close());
const get = path => fetch(`http://localhost:${server.address().port}${path}`, { redirect: 'manual' });

test('pages may use the microphone and nothing else, and load only from here', async () => {
  for (const page of ['/line/', '/paper/', '/line/owner.html']) {
    const r = await get(page), policy = r.headers.get('content-security-policy'); assert.equal(r.status, 200, page);
    assert.match(policy, /default-src 'self'/); assert.doesNotMatch(policy, /https?:|script-src[^;]*'unsafe-(inline|eval)'/);
    assert.match(r.headers.get('permissions-policy'), /microphone=\(self\), camera=\(\)/); assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  }
  assert.match((await get('/line/owner.html')).headers.get('content-security-policy'), /frame-ancestors 'none'/);
});
test('no page has a script written into it, which the policy would block', () => {
  for (const dir of ['line', 'paper']) for (const f of readdirSync(new URL(`../public/${dir}/`, import.meta.url)).filter(f => f.endsWith('.html'))) {
    const html = readFileSync(new URL(`../public/${dir}/${f}`, import.meta.url), 'utf8');
    assert.deepEqual(html.match(/<script(?![^>]*\bsrc=)[^>]*>/g) || [], [], `${dir}/${f}`); assert.doesNotMatch(html, /\son[a-z]+="/, `${dir}/${f}`);
  }
});
test('big files are kept by the browser for a day, pages are not', async () => {
  for (const f of ['/paper/yamnet.tflite', '/line/fonts/anek-first.woff2']) assert.match((await get(f)).headers.get('cache-control'), /max-age=86400(?!.*immutable)/, 'a day, and not for ever: the names stay the same when the files change');
  assert.doesNotMatch((await get('/line/page.js')).headers.get('cache-control') || '', /max-age=[1-9]/);
});
test('a page can wake the server before it is needed, and nothing is made or paid for', async () => {
  for (const name of ['paper-print', 'paper-say', 'line-say']) { const r = await get('/api/' + name); assert.equal(r.status, 204, name); assert.equal(await r.text(), '', name); }
  assert.equal(typeof (await (await get('/api/line-guess')).json()).open, 'boolean');
});
test('a wrong address gets a kind page', async () => { const r = await get('/nothing/here'); assert.equal(r.status, 404); assert.match(await r.text(), /Back to the start/); });
