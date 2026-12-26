// npm run dev: serves public/ and runs api/*.js the way the live site does. Nothing to install.
import http from 'node:http';
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), PUBLIC = path.join(HERE, 'public');
if (existsSync(path.join(HERE, '.env'))) process.loadEnvFile(path.join(HERE, '.env'));
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', txt: 'text/plain; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', ico: 'image/x-icon', woff2: 'font/woff2', wasm: 'application/wasm', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm' };

// The same headers as on the live site, from vercel.json, so that a page they would break is noticed here first.
const RULES = JSON.parse(readFileSync(path.join(HERE, 'vercel.json'), 'utf8')).headers.map(r => [new RegExp('^' + r.source.replace(/\)\.\(/g, ')\\.(') + '$'), r.headers]);
const headers = pathname => Object.fromEntries(RULES.flatMap(([re, list]) => (re.test(pathname) ? list : [])).map(h => [h.key, h.value]));

async function api(req, res, url) {
  const name = url.pathname.slice(5).replace(/\/$/, ''), file = path.join(HERE, 'api', name + '.js');
  if (!/^[a-z][\w-]*$/.test(name) || !existsSync(file)) { res.writeHead(404).end('no such function'); return; }
  const handler = (await import(pathToFileURL(file).href + '?' + (await stat(file)).mtimeMs))[req.method];
  if (!handler) { res.writeHead(405).end(); return; }
  const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : Readable.toWeb(req);
  const sent = Object.entries(req.headers).filter(([k]) => !/^(connection|transfer-encoding|keep-alive|upgrade|expect)$/.test(k)).map(([k, v]) => [k, String(v)]);
  const answer = await handler(new Request(url, { method: req.method, headers: sent, body, duplex: 'half' }));
  res.writeHead(answer.status, { ...headers(url.pathname), ...Object.fromEntries(answer.headers) });
  if (answer.body) await pipeline(Readable.fromWeb(answer.body), res); else res.end();
}
async function page(req, res, url) {
  if (url.pathname === '/') { res.writeHead(307, { Location: '/line/' + url.search }).end(); return; }   // as vercel.json does
  let file = path.join(PUBLIC, path.normalize(decodeURIComponent(url.pathname)));
  if (file !== PUBLIC && !file.startsWith(PUBLIC + path.sep)) { res.writeHead(403).end(); return; }
  let s = await stat(file).catch(() => null);
  if (s?.isDirectory()) {
    if (!url.pathname.endsWith('/')) { res.writeHead(307, { Location: url.pathname + '/' + url.search }).end(); return; }
    file = path.join(file, 'index.html'); s = await stat(file).catch(() => null);
  }
  let status = 200;
  if (!s) { file = path.join(PUBLIC, '404.html'); s = await stat(file); status = 404; }
  const head = { 'Content-Type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes', ...headers(url.pathname) };
  const part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  const from = part ? +part[1] : 0, to = part && part[2] ? Math.min(+part[2], s.size - 1) : s.size - 1;
  if (part && from >= s.size) { res.writeHead(416, { 'Content-Range': `bytes */${s.size}` }).end(); return; }
  res.writeHead(part && status === 200 ? 206 : status, { ...head, 'Content-Length': Math.max(0, to - from + 1), ...(part && { 'Content-Range': `bytes ${from}-${to}/${s.size}` }) });
  if (req.method === 'HEAD' || !s.size) { res.end(); return; }
  await pipeline(createReadStream(file, { start: from, end: to }), res);
}
export const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try { await (url.pathname.startsWith('/api/') ? api : page)(req, res, url); } catch (e) {
    if (e.code === 'ERR_STREAM_PREMATURE_CLOSE') return;             // the page went away mid-answer
    console.error(e); if (!res.headersSent) res.writeHead(500); res.end();
  }
});
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { MOCK } = await import('./api/_sarvam.js');
  server.listen(+process.env.PORT || 3000, () => console.log(`http://localhost:${server.address().port}   ${MOCK ? 'practice answers: no Sarvam key' : 'using Sarvam'}`));
}
