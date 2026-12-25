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
test('big files that never change are kept by the browser, pages are not', async () => {
  assert.match((await get('/paper/yamnet.tflite')).headers.get('cache-control'), /immutable/); assert.match((await get('/line/fonts/anek-first.woff2')).headers.get('cache-control'), /immutable/);
  assert.doesNotMatch((await get('/line/page.js')).headers.get('cache-control') || '', /immutable/);
});
test('a wrong address gets a kind page', async () => { const r = await get('/nothing/here'); assert.equal(r.status, 404); assert.match(await r.text(), /Back to the start/); });
