// node take.mjs <name> <page path> <css WxH> <scale> <fps> <script.json> [only these shots, such as 1,2]
//
// Films one of the pages picture by picture and records its own sound. The page's clock stands still between two pictures (clock.js), so a
// slow computer still makes a smooth film. It writes <name>-1.mp4, <name>-2.mp4 and so on, and <name>.wav with all of the sound.
// The script is { shots: [[from, to], ...], steps: [{ at, run }], watch }, in seconds of the page's own time.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'),
  here = path.dirname(fileURLToPath(import.meta.url)),
  repo = path.resolve(here, '../..');
const [, , name, where, size, scale, fps, script, only] = process.argv,
  [w, h] = size.split('x').map(Number),
  film = JSON.parse(fs.readFileSync(script, 'utf8')),
  port = 7000 + Math.floor(Math.random() * 900),
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'take-'));
const { steps, epoch = Date.UTC(2026, 11, 27, 3, 0) } = film,
  shots = film.shots.map(([a, b], i) => ({ n: i + 1, a, b })).filter(s => !only || only.split(',').includes(String(s.n))),
  last = Math.max(...shots.map(s => s.b)),
  seconds = only ? last : film.seconds || last;
const srv = spawn('node', ['dev.mjs'], {
  cwd: process.env.REPO || repo,
  env: {
    ...process.env,
    PORT: port,
    DATA_DIR: process.env.DATA || dir,
    SARVAM_API_KEY: '',
    SARVAM_MOCK: '1',
    LINE_ANSWER: 'a paper boat',
    LINE_OWNER_PASSWORD: 'correct horse',
  },
  stdio: ['ignore', 'pipe', 'inherit'],
});
const bye = c => {
  srv.kill();
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(c);
};
process.on('SIGTERM', () => bye(1));
if (Math.round(w * scale) % 2 || Math.round(h * scale) % 2) {
  console.log('the picture needs even sides');
  bye(1);
}
const X264 = [
  '-c:v',
  'libx264',
  '-preset',
  'medium',
  '-crf',
  process.env.CRF || '15',
  '-pix_fmt',
  'yuv420p',
  '-color_primaries',
  'bt709',
  '-color_trc',
  'bt709',
  '-colorspace',
  'bt709',
  '-vf',
  'scale=in_range=full:out_range=tv:out_color_matrix=bt709',
];
const open = n => {
  const ff = spawn(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', fps, '-c:v', 'mjpeg', '-i', '-', ...X264, `${name}-${n}.mp4`],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  ff.stdin.on('error', () => {});
  return {
    put: async shot => {
      if (!ff.stdin.write(shot)) await new Promise(r => ff.stdin.once('drain', r));
    },
    end: () =>
      new Promise((r, no) => {
        ff.once('close', c => (c ? no(Error('ffmpeg gave up')) : r()));
        ff.stdin.end();
      }),
  };
};
srv.stdout.once('data', async () => {
  try {
    const b = await chromium.launch({
        args: [
          '--use-gl=angle',
          '--use-angle=swiftshader',
          '--enable-unsafe-swiftshader',
          '--autoplay-policy=no-user-gesture-required',
          '--force-color-profile=srgb',
        ],
      }),
      c = await b.newContext({
        viewport: { width: w, height: h },
        deviceScaleFactor: +scale,
        isMobile: w < 700,
        hasTouch: w < 700,
        locale: 'en-IN',
        timezoneId: 'Asia/Kolkata',
      }),
      p = await c.newPage();
    p.on('pageerror', e => console.log('ERR', e.message));
    p.on('console', m => m.type() === 'error' && console.log('log', m.text().slice(0, 200)));
    await p.addInitScript(
      `window.__film = ${JSON.stringify({ seconds, seed: film.seed || 7, epoch })};` + fs.readFileSync(path.join(here, 'clock.js'), 'utf8'),
    );
    await p.goto(`http://localhost:${port}${where}`, { waitUntil: 'load' });
    const todo = [...steps].sort((a, b) => a.at - b.at),
      N = Math.round(last * fps),
      T = Date.now();
    let made = 0,
      now = null,
      was = '';
    for (let i = 1; i <= N; i++) {
      const at = i / fps,
        ms = at * 1000,
        shot = shots.find(s => at > s.a + 1e-6 && at <= s.b + 1e-6),
        near = shot || shots.some(s => at > s.a - 0.4 && at <= s.a);
      while (todo.length && todo[0].at * 1000 <= ms) {
        const r = await p.evaluate(todo.shift().run);
        if (r !== undefined) console.log(`${at.toFixed(2)} s`, String(r).slice(0, 200));
      }
      await p.evaluate(
        ([x, blind]) => {
          window.__blind = blind;
          return window.__step(x);
        },
        [ms, !near],
      );
      if (film.watch) {
        const v = await p.evaluate(film.watch);
        if (v !== was) console.log(`${at.toFixed(2)} s |`, (was = v));
      }
      if (shot) {
        if (!now) now = open(shot.n);
        await now.put(await p.screenshot({ type: 'jpeg', quality: 96, scale: 'device', animations: 'allow', caret: 'initial' }));
        made++;
        if (at > shot.b - 0.5 / fps) {
          await now.end();
          console.log(`shot ${shot.n} done, ${made} pictures, ${((Date.now() - T) / 1000).toFixed(0)} s`);
          now = null;
        }
      }
      if (i % (fps * 10) === 0) console.log(`${at} s, ${made} pictures, ${((Date.now() - T) / 1000).toFixed(0)} s spent`);
    }
    if (now) await now.end();
    const snd = await p.evaluate(() => window.__sound());
    await b.close();
    if (snd) {
      const pcm = Buffer.concat(snd.parts.map(x => Buffer.from(x, 'base64'))),
        quiet = Buffer.alloc(Math.round((snd.born / 1000) * 48000) * 4),
        all = Buffer.concat([quiet, pcm]),
        head = Buffer.alloc(44);
      head.write('RIFF', 0);
      head.writeUInt32LE(36 + all.length, 4);
      head.write('WAVEfmt ', 8);
      head.writeUInt32LE(16, 16);
      head.writeUInt16LE(1, 20);
      head.writeUInt16LE(2, 22);
      head.writeUInt32LE(48000, 24);
      head.writeUInt32LE(192000, 28);
      head.writeUInt16LE(4, 32);
      head.writeUInt16LE(16, 34);
      head.write('data', 36);
      head.writeUInt32LE(all.length, 40);
      fs.writeFileSync(name + (only ? '-w' + only.replaceAll(',', '') : '') + '.wav', Buffer.concat([head, all]));
    }
    console.log('done', `${((Date.now() - T) / 1000).toFixed(0)} s`);
    bye(0);
  } catch (e) {
    console.log('BROKE', e.stack);
    bye(1);
  }
});
