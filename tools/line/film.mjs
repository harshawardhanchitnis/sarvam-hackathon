// Makes the film from the voices in the book.
//
//   node tools/line/film.mjs --script <film.js> --out film.mp4                 all of it, 1080 x 1920 at 30 frames a second
//   node tools/line/film.mjs --script <film.js> --out look.jpg --still 12.5    one picture
//   node tools/line/film.mjs --script <film.js> --out part.mp4 --from 4 --to 9 --size 540x960
//
// Every picture is worked out from its moment, so slow machines still make smooth films, and several browsers can each
// make a part. The script says what happens: it exports cut(voices, extras), sound(cut, s, pcm) and open(tools).
import { execFile, execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { store } from '../../api/_store.js';
import { even } from '../../public/line/note.js';
import { all } from './book.mjs';
import { makeSound, RATE } from './film/sound.mjs';

const { values: o } = parseArgs({ options: { script: { type: 'string' }, out: { type: 'string', default: 'out/film.mp4' }, size: { type: 'string', default: '1080x1920' }, fps: { type: 'string', default: '30' }, from: { type: 'string' }, to: { type: 'string' }, still: { type: 'string', multiple: true }, jobs: { type: 'string', default: '3' }, extras: { type: 'string' }, silent: { type: 'boolean' }, quality: { type: 'string', default: '17' } } });
if (!o.script) { console.error('Which script? See the top of this file.'); process.exit(1); }
const ROOT = path.resolve(import.meta.dirname, '../..'), run = promisify(execFile), [W, H] = o.size.split('x').map(Number), fps = +o.fps, film = await import(pathToFileURL(path.resolve(o.script)).href), t0 = Date.now(), since = () => ((Date.now() - t0) / 1000).toFixed(0) + ' s';
let playwright; try { playwright = createRequire(import.meta.url)('playwright'); } catch { playwright = createRequire('/opt/node22/lib/node_modules/')('playwright'); }

const guesses = (await all()).filter(g => g.state === 'shown'), extras = o.extras ? JSON.parse(await readFile(o.extras, 'utf8')) : {}; if (!guesses.length) { console.error('There are no voices to show yet.'); process.exit(1); }
// A day in the settings may have a `clip` from a phone, with `from` and `to` in seconds. Its pictures are laid out for the page, and its sound is heard at the same moment.
const clips = path.join(ROOT, 'out', 'clips-' + process.pid), tidy = () => rm(clips, { recursive: true, force: true }); for (const [i, d] of (extras.days || []).entries()) if (d.clip) {
  const file = path.resolve(ROOT, d.clip), start = d.from || 0, about = JSON.parse((await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', file])).stdout), dir = path.join(clips, 'day' + i); d.seconds = Math.min(d.to || 1e9, +about.format.duration) - start; d.fps = fps; await mkdir(dir, { recursive: true });
  await run('ffmpeg', ['-loglevel', 'error', '-ss', String(start), '-t', String(d.seconds), '-i', file, '-vf', `fps=${fps},scale=900:-2`, '-q:v', '3', dir + '/%04d.jpg']); d.frames = (await readdir(dir)).sort().map(f => '/' + path.relative(ROOT, path.join(dir, f))); if (about.streams.some(s => s.codec_type === 'audio')) (extras.lines ||= {})['day' + i] ||= { sound: d.clip, from: start, seconds: d.seconds };
}
const voices = guesses.map(g => ({ id: g.id, lang: g.lang, text: g.text, english: g.english, name: g.name, practice: !!g.practice, right: !!g.right, seconds: g.seconds, words: g.words.map(([text, start, end]) => ({ text, start, end })), loud: [...Buffer.from(g.loud, 'base64')].map(v => v / 255), file: g.file }));
const told = voices.filter(v => v.right), open_ = voices.filter(v => !v.practice && guesses.find(g => g.id === v.id).right == null); if (told.length) console.warn(`${told.length} of these guesses are right: ${told.map(v => v.id).join(', ')}. They would give the secret away before its day.`); if (open_.length) console.warn(`Nobody has checked whether these are right: ${open_.map(v => v.id).join(', ')}. Please read them first.`);
const cut = film.cut(voices, extras), whole = cut.seconds, langs = new Set(voices.map(v => v.lang)); console.log(`${voices.length} voices in ${langs.size} languages, ${whole} seconds${(cut.order || voices).some(v => v.practice) ? '. PRACTICE VOICES: not for posting' : ''}`);

// ---------- pictures ----------
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css', json: 'application/json', woff2: 'font/woff2', jpg: 'image/jpeg', png: 'image/png' }, scriptUrl = '/' + path.relative(ROOT, path.resolve(o.script));
const server = createServer(async (q, s) => { const p = decodeURIComponent(q.url.split('?')[0]), give = (type, b) => { s.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'max-age=999' }); s.end(b); }; if (p === '/film.json') return give(TYPES.json, JSON.stringify({ width: W, height: H, script: scriptUrl })); if (p === '/film-data.json') return give(TYPES.json, JSON.stringify({ voices, extras })); const f = path.resolve(ROOT, '.' + p); if (!f.startsWith(ROOT + path.sep)) { s.writeHead(403); return s.end(); } try { give(TYPES[path.extname(f).slice(1)] || 'application/octet-stream', await readFile(f)); } catch { s.writeHead(404); s.end(); } });
await new Promise(r => server.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${server.address().port}/tools/line/film/page.html`;
async function open() { const b = await playwright.chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 400 } }); p.on('pageerror', e => { console.error('film page:', e.message); process.exitCode = 1; }); p.on('console', m => { if (m.type() === 'error') console.error('film page:', m.text()); }); await p.goto(url); await p.waitForFunction('window.ok', null, { timeout: 60000 }); return { b, p }; }

if (o.still) { const { b, p } = await open(); for (const [i, t] of o.still.entries()) { const f = o.still.length > 1 ? o.out.replace(/(\.\w+)$/, `-${String(i).padStart(2, '0')}$1`) : o.out; await mkdir(path.dirname(path.resolve(f)), { recursive: true }); await writeFile(f, Buffer.from(await p.evaluate(t => frame(t, .92), +t), 'base64')); } await b.close(); server.close(); await tidy(); console.log(o.still.length, 'pictures,', since()); process.exit(); }

const from = +(o.from ?? 0), to = Math.min(whole, +(o.to ?? whole)), first = Math.round(from * fps), last = Math.round(to * fps), dir = await mkdtemp(path.join(tmpdir(), 'film-')), out = path.resolve(o.out); await mkdir(path.dirname(out), { recursive: true });
async function part(k, a, b_) {
  const { b, p } = await open(), file = path.join(dir, `part-${k}.mp4`), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-crf', o.quality, '-preset', 'medium', '-g', String(fps * 2), '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-video_track_timescale', '30000', file], { stdio: ['pipe', 'inherit', 'inherit'] }), closed = new Promise((ok, no) => ff.on('close', c => c ? no(new Error('ffmpeg stopped: ' + c)) : ok()));
  for (let i = a; i < b_; i++) { const jpg = Buffer.from(await p.evaluate(t => frame(t), i / fps), 'base64'); if (!ff.stdin.write(jpg)) await new Promise(r => ff.stdin.once('drain', r)); if (++drawn % 300 === 0) console.log(`${drawn} of ${last - first} pictures, ${since()}`); }
  ff.stdin.end(); await closed; await b.close(); return file;
}
// ---------- sound ----------
async function sound() {
  if (o.silent) return null; const s = makeSound(whole), read = async (f, start = 0, long = 600) => { const { stdout } = await run('ffmpeg', ['-loglevel', 'error', '-ss', String(start), '-t', String(long), '-i', f, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { encoding: 'buffer', maxBuffer: 1 << 29 }); return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length)); };
  const pcm = new Map(); for (const v of voices) { const f = path.join(dir, v.id + path.extname(v.file)); await writeFile(f, await store.get(v.file)); pcm.set(v.id, await read(f)); } for (const [k, f] of Object.entries(extras.lines || {})) if (f.sound) pcm.set(k, even(await read(path.resolve(ROOT, f.sound), f.from, f.seconds)));
  film.sound(cut, s, pcm); const raw = path.join(dir, 'raw.f32'), wav = path.join(dir, 'sound.wav'); await writeFile(raw, Buffer.from(s.finish().buffer)); const input = ['-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', raw];
  const { stderr } = await run('ffmpeg', ['-hide_banner', ...input, '-af', 'loudnorm=I=-14:TP=-2.6:LRA=11:print_format=json', '-f', 'null', '-']), m = JSON.parse(stderr.slice(stderr.lastIndexOf('{'))); await run('ffmpeg', ['-y', '-loglevel', 'error', ...input, '-af', `loudnorm=I=-14:TP=-2.6:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,alimiter=limit=.70:attack=2:release=60:level=false`, '-ar', String(RATE), wav]); return wav;
}
let drawn = 0; const jobs = Math.max(1, Math.min(+o.jobs, Math.ceil((last - first) / 30))), edge = Array.from({ length: jobs + 1 }, (_, i) => first + Math.round((last - first) * i / jobs));
const [wav, ...parts] = await Promise.all([sound(), ...edge.slice(0, -1).map((a, k) => part(k, a, edge[k + 1]))]); server.close();
await writeFile(path.join(dir, 'parts.txt'), parts.map(f => `file '${f}'`).join('\n')); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'parts.txt'), ...(wav ? ['-ss', String(from), '-t', String(to - from), '-i', wav] : []), '-map', '0:v', ...(wav ? ['-map', '1:a', '-c:a', 'aac', '-b:a', '192k'] : []), '-c:v', 'copy', '-movflags', '+faststart', out]);
await rm(dir, { recursive: true, force: true }); await tidy(); const info = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,r_frame_rate:format=duration', '-of', 'compact', out]).toString().trim().replaceAll('\n', '  ');
console.log(`${out}  ${((await stat(out)).size / 1e6).toFixed(1)} MB, made in ${since()}\n${info}`); if (wav) { const { stderr } = await run('ffmpeg', ['-hide_banner', '-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-']); console.log('loudness', /I:\s+(-?[\d.]+ LUFS)/.exec(stderr.slice(stderr.lastIndexOf('Summary')))?.[1], ' peak', /Peak:\s+(-?[\d.]+ dBFS)/.exec(stderr.slice(stderr.lastIndexOf('Summary')))?.[1]); }
