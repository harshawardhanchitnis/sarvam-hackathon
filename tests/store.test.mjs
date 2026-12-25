import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

async function works(store) {
  assert.equal(await store.get('line/g1.json'), null);
  await store.put('line/g1.json', { text: 'चाय?', state: 'waiting' }); await store.put('line/g1.mp3', new Uint8Array([1, 2, 255])); await store.put('line/g2.json', {}); await store.put('line-shown.json', []);
  assert.deepEqual(await store.get('line/g1.json'), { text: 'चाय?', state: 'waiting' }); assert.deepEqual([...await store.get('line/g1.mp3')], [1, 2, 255]);
  await store.put('line/g1.json', { state: 'shown' }); assert.deepEqual(await store.get('line/g1.json'), { state: 'shown' }, 'a second write replaces the first');
  assert.deepEqual(await store.list('line'), ['line/g1.json', 'line/g1.mp3', 'line/g2.json']); assert.deepEqual(await store.list('nothing'), []);
  await store.remove('line/g1.mp3'); await store.remove('line/g1.mp3'); assert.equal(await store.get('line/g1.mp3'), null, 'gone means gone');
  for (const bad of ['../secret', '/etc/passwd', 'line/../../x']) await assert.rejects(() => store.get(bad), /bad name/);
}
const fresh = async (env, tag) => { const was = { ...process.env }; for (const k of ['VERCEL', 'BLOB_READ_WRITE_TOKEN', 'BLOB_STORE_ID', 'DATA_DIR']) delete process.env[k]; Object.assign(process.env, env); const { store } = await import('../api/_store.js?' + tag); return [store, () => { for (const k of Object.keys(env)) delete process.env[k]; Object.assign(process.env, was); }]; };

test('keeps things in files on your own computer', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'store-')), [store, back] = await fresh({ DATA_DIR: dir }, 'files'); try { await works(store); } finally { back(); await rm(dir, { recursive: true }); }
});
test('says so when the live site has no store', async () => { const [store, back] = await fresh({ VERCEL: '1' }, 'none'); back(); await assert.rejects(() => store.put('line/g1.json', {}), /no store is connected/); });

// A stand-in for Vercel Blob that forgets nothing, pages two at a time, and refuses anything that isn't private.
const there = await import('@vercel/blob').then(() => true, () => false);
test('keeps things in a private store on the live site', { skip: !there && 'run npm install first' }, async () => {
  const kept = new Map(), real = globalThis.fetch, asked = [], reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const about = name => ({ url: `https://teststore.private.blob.vercel-storage.com/${name}`, downloadUrl: '', pathname: name, contentType: kept.get(name)?.type, contentDisposition: '', etag: '"1"', size: kept.get(name)?.bytes.length, uploadedAt: new Date().toISOString() });
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(input.url || input), head = new Headers(init.headers), how = init.method || 'GET'; asked.push(how + ' ' + url.host); assert.match(head.get('authorization') || '', /^Bearer vercel_blob_rw_teststore_/);
    if (url.host === 'teststore.private.blob.vercel-storage.com') { assert.equal(url.searchParams.get('cache'), '0', 'reads skip the cache'); const it = kept.get(decodeURIComponent(url.pathname.slice(1))); return it ? new Response(it.bytes, { headers: { 'content-type': it.type, 'content-length': String(it.bytes.length), 'last-modified': new Date().toUTCString() } }) : new Response('', { status: 404 }); }
    assert.equal(url.host, 'vercel.com'); if (url.pathname.endsWith('/delete')) { for (const u of JSON.parse(init.body).urls) kept.delete(u); return reply(null); }
    if (how === 'PUT') { const name = url.searchParams.get('pathname'); assert.equal(head.get('x-vercel-blob-access'), 'private'); if (kept.has(name)) assert.equal(head.get('x-allow-overwrite'), '1'); assert.notEqual(head.get('x-add-random-suffix'), '1'); kept.set(name, { bytes: Buffer.from(await new Response(init.body).arrayBuffer()), type: head.get('x-content-type') }); return reply(about(name)); }
    const all = [...kept.keys()].sort().filter(n => n.startsWith(url.searchParams.get('prefix') || '')), from = +(url.searchParams.get('cursor') || 0); return reply({ blobs: all.slice(from, from + 2).map(about), hasMore: from + 2 < all.length, cursor: String(from + 2) });
  };
  const [store, back] = await fresh({ VERCEL: '1', BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_teststore_notarealsecret' }, 'live'); try { await works(store); assert.ok(asked.length > 12); } finally { back(); globalThis.fetch = real; }
});
