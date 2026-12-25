// npx vercel build --prod && node tools/bench/built.mjs [port]
//
// Runs the site from what Vercel built, not from the source: its own routes and headers, and each function alone in an empty folder, so a file or
// a package that was left out of a function is missed here and not on the live site. Settings come from your shell; with none it is the site as
// it is right after the first deployment.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..', process.env.BUILT || '.vercel/output'),
  { routes } = JSON.parse(fs.readFileSync(path.join(out, 'config.json'), 'utf8')),
  alone = fs.mkdtempSync(path.join(os.tmpdir(), 'built-')),
  functions = new Map();
process.env.VERCEL = '1';
process.on('exit', () => fs.rmSync(alone, { recursive: true, force: true }));
for (const stop of ['SIGINT', 'SIGTERM']) process.on(stop, () => process.exit(0));

const api = path.join(out, 'functions/api');
for (const folder of fs.readdirSync(api).filter(f => f.endsWith('.func'))) {
  const to = path.join(alone, folder);
  fs.cpSync(path.join(api, folder), to, { recursive: true, dereference: true });
  const { handler } = JSON.parse(fs.readFileSync(path.join(to, '.vc-config.json'), 'utf8'));
  functions.set('/api/' + folder.slice(0, -5), pathToFileURL(path.join(to, handler)).href);
}
const TYPES = {
  html: 'text/html; charset=utf-8',
  js: 'application/javascript; charset=utf-8',
  mjs: 'application/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  woff2: 'font/woff2',
  wasm: 'application/wasm',
};
const file = name => {
  const at = path.join(out, 'static', path.normalize(name));
  return [at, path.join(at, 'index.html')].find(f => fs.statSync(f, { throwIfNoEntry: false })?.isFile());
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`),
    name = decodeURIComponent(url.pathname),
    head = { 'Cache-Control': 'public, max-age=0, must-revalidate' };
  for (const r of routes) {
    if (r.handle === 'filesystem') break;
    if (!r.src || !new RegExp(r.src).test(name)) continue;
    Object.assign(head, r.headers);
    if (r.status) return res.writeHead(r.status, head).end();
  }
  try {
    const where = functions.get(name);
    if (where) {
      const handler = (await import(where))[req.method];
      if (!handler) return res.writeHead(405).end();
      const body = /GET|HEAD/.test(req.method) ? undefined : Readable.toWeb(req),
        answer = await handler(new Request(url, { method: req.method, headers: req.headers, body, duplex: 'half' }));
      res.writeHead(answer.status, { ...head, ...Object.fromEntries(answer.headers) });
      return answer.body ? await pipeline(Readable.fromWeb(answer.body), res) : res.end();
    }
    const found = file(name) || file('404.html'),
      size = fs.statSync(found).size,
      part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ''),
      [from, to] = part ? [+part[1], +(part[2] || size - 1)] : [0, size - 1];
    head['Content-Type'] = TYPES[path.extname(found).slice(1)] || 'application/octet-stream';
    head['Content-Length'] = to - from + 1;
    if (part) head['Content-Range'] = `bytes ${from}-${to}/${size}`;
    res.writeHead(file(name) ? (part ? 206 : 200) : 404, head);
    return req.method === 'HEAD' ? res.end() : await pipeline(fs.createReadStream(found, { start: from, end: to }), res);
  } catch (e) {
    if (e.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error(name, e);
    if (!res.headersSent) res.writeHead(500);
    return res.end();
  }
});
server.listen(+process.argv[2] || 3000, () =>
  console.log(`http://localhost:${server.address().port}   ${functions.size} functions, ${routes.length} routes`),
);
