// Things that several people share. On your own computer they are files in .data/. The live site keeps them in a private
// Vercel Blob store, so nobody can open one by its address. Reads there skip the cache: what was taken down is gone at once.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(process.env.DATA_DIR || '.data');
const at = name => { if (!/^[\w-]+(\/[\w-]+)*(\.\w+)?$/.test(name)) throw new Error('bad name: ' + name); return path.join(ROOT, name); };
const files = {
  async put(name, value) { const f = at(name); await mkdir(path.dirname(f), { recursive: true }); await writeFile(f, value instanceof Uint8Array ? value : JSON.stringify(value)); },
  async get(name) { try { const b = await readFile(at(name)); return name.endsWith('.json') ? JSON.parse(b) : b; } catch (e) { if (e.code === 'ENOENT') return null; throw e; } },
  async list(folder) { try { return (await readdir(at(folder))).sort().map(f => folder + '/' + f); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } },
  async remove(name) { await rm(at(name), { force: true }); },
};
const LOCKED = { access: 'private' }, blob = () => import('@vercel/blob');
const live = {
  async put(name, value) { at(name); const raw = value instanceof Uint8Array; await (await blob()).put(name, raw ? Buffer.from(value) : JSON.stringify(value), { ...LOCKED, allowOverwrite: true, addRandomSuffix: false, cacheControlMaxAge: 60, contentType: raw ? 'application/octet-stream' : 'application/json' }); },
  async get(name) { at(name); const r = await (await blob()).get(name, { ...LOCKED, useCache: false }); if (!r) return null; const b = Buffer.from(await new Response(r.stream).arrayBuffer()); return name.endsWith('.json') ? JSON.parse(b) : b; },
  async list(folder) { at(folder); const { list } = await blob(), names = []; let cursor; do { const r = await list({ prefix: folder + '/', cursor }); names.push(...r.blobs.map(b => b.pathname)); cursor = r.hasMore ? r.cursor : null; } while (cursor); return names.filter(n => !n.slice(folder.length + 1).includes('/')).sort(); },
  async remove(name) { at(name); await (await blob()).del(name); },
};
const none = Object.fromEntries(Object.keys(files).map(k => [k, async () => { throw new Error('no store is connected to the live site'); }]));
export const store = process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID ? live : process.env.VERCEL ? none : files;
