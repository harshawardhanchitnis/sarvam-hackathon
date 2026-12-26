// node tools/bench/webkit.mjs <line|paper> [voice.wav] [folder for pictures]
//
// Plays one whole visit in WebKit, the engine inside Safari and every browser on an iPhone, and prints what the page said and any error.
// On the doorstep it makes a guess with the sound file as its voice. In the newspaper it plays that file as somebody laughing at 12 seconds.
// On Ubuntu:  apt-get install webkit2gtk-driver xvfb gstreamer1.0-plugins-good gstreamer1.0-plugins-bad gstreamer1.0-libav
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = process.env.REPO || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'),
  [, , which = 'line', voice, out] = process.argv,
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'webkit-')),
  base = 6100 + Math.floor(Math.random() * 90) * 10,
  [SITE, FRONT, DRIVER] = [base, base + 1, base + 2],
  screen = ':' + (base % 1000),
  started = [];
if (out) fs.mkdirSync(out, { recursive: true });
const wait = s => new Promise(r => setTimeout(r, s * 1000)),
  start = (command, args, env = {}) =>
    started.push(spawn(command, args, { cwd: repo, env: { ...process.env, ...env }, stdio: 'ignore', detached: true }));
const stop = why => {
  if (why) console.error('Stopped:', why.message || why);
  for (const { pid } of started) {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {} // it had already ended
  }
  fs.rmSync(data, { recursive: true, force: true });
  process.exit(why ? 1 : 0);
};
process.on('uncaughtException', stop).on('unhandledRejection', stop);

// The page is served through here, with one script in front of its own that notes every error and gives it a microphone.
const notes = `window.__notes = [];
const note = (kind, what) => __notes.push(kind + ': ' + String(what?.message || what).slice(0, 300));
addEventListener('error', e => note('error', e.message || 'could not load ' + (e.target?.src || e.target?.href)), true);
addEventListener('unhandledrejection', e => note('rejected', e.reason));
for (const kind of ['error', 'warn']) { const was = console[kind]; console[kind] = (...a) => { note(kind, a.join(' ')); was.apply(console, a); }; }
MediaDevices.prototype.getUserMedia = async () => {
  const ctx = new AudioContext(), to = ctx.createMediaStreamDestination(); ctx.resume();
  const sound = ${!!voice} && (await ctx.decodeAudioData(await (await fetch('/__voice')).arrayBuffer()));
  window.__speak = () => { ctx.resume(); const s = ctx.createBufferSource(); s.buffer = sound; s.connect(to); if (sound) s.start(); return true; };
  return to.stream;
};`;
const front = http.createServer((req, res) => {
  if (req.url === '/__notes.js') return res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(notes);
  if (req.url === '/__voice') return fs.createReadStream(voice).pipe(res);
  const pass = http.request({ port: SITE, path: req.url, method: req.method, headers: req.headers }, from => {
    if (!/text\/html/.test(from.headers['content-type'])) return from.pipe(res.writeHead(from.statusCode, from.headers));
    const parts = [],
      { 'content-length': _, ...head } = from.headers;
    from
      .on('data', d => parts.push(d))
      .on('end', () =>
        res
          .writeHead(from.statusCode, head)
          .end(Buffer.concat(parts).toString().replace('<head>', '<head><script src="/__notes.js"></script>')),
      );
  });
  return req.pipe(pass.on('error', () => res.writeHead(502).end()));
});
front.listen(FRONT);
start('Xvfb', [screen, '-screen', '0', '1400x1100x24']);
start('node', ['dev.mjs'], { PORT: SITE, DATA_DIR: data, SARVAM_API_KEY: '', SARVAM_MOCK: '1', LINE_ANSWER: 'a paper boat' });
start('WebKitWebDriver', ['--port=' + DRIVER], { DISPLAY: screen, LIBGL_ALWAYS_SOFTWARE: '1', WEBKIT_DISABLE_DMABUF_RENDERER: '1' });
await wait(2);

const ask = (method, at, body) =>
  new Promise((ok, no) => {
    const req = http.request({ port: DRIVER, path: at, method, headers: { 'Content-Type': 'application/json' } }, res => {
      let text = '';
      res
        .on('data', d => (text += d))
        .on('end', () => {
          const { value } = JSON.parse(text);
          if (value?.error) no(new Error(value.message || value.error));
          else ok(value);
        });
    });
    req.on('error', no).end(body && JSON.stringify(body));
  });
const binary = `/usr/lib/${process.arch === 'arm64' ? 'aarch64' : 'x86_64'}-linux-gnu/webkit2gtk-4.1/MiniBrowser`,
  options = { binary, args: ['--automation', '--autoplay-policy=allow'] },
  { sessionId, capabilities } = await ask('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': options } } }),
  at = '/session/' + sessionId,
  js = script => ask('POST', at + '/execute/sync', { script: 'return ' + script, args: [] }),
  mouse = actions =>
    ask('POST', at + '/actions', { actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions }] });
const click = async css => {
  const element = await ask('POST', at + '/element', { using: 'css selector', value: css });
  await ask('POST', `${at}/element/${Object.values(element)[0]}/click`, {});
};
let shots = 0;
const look = async what => {
  const said = await js(
    `[document.body.dataset.scene, ...['line', 'english', 'said', 'hold', 'hint', 'hintEnglish', 'micWord'].map(id => document.getElementById(id)?.innerText.trim())].filter(Boolean).join(' | ')`,
  );
  console.log(what.padEnd(16), said.replace(/\s+/g, ' ').slice(0, 220));
  if (out) fs.writeFileSync(path.join(out, `${which}-${++shots}.png`), Buffer.from(await ask('GET', at + '/screenshot'), 'base64'));
};
const VISITS = {
  async line() {
    await wait(4);
    await look('arrives');
    await click('#bowl');
    await wait(1);
    await click('.tick');
    await click('#openMic');
    await wait(3);
    await look('microphone open');
    const [x, y] = await js(
      `(r => [r.x + r.width / 2, r.y + r.height / 2].map(Math.round))(document.getElementById('bowl').getBoundingClientRect())`,
    );
    await mouse([
      { type: 'pointerMove', x, y, duration: 50 },
      { type: 'pointerDown', button: 0 },
    ]);
    await js('__speak()');
    await wait(4);
    await look('speaking');
    await mouse([{ type: 'pointerUp', button: 0 }]);
    for (const s of [2, 3, 6]) {
      await wait(s);
      await look('answered');
    }
  },
  async paper() {
    await wait(3);
    await look('arrives');
    await click('#go');
    await wait(12);
    await look('reading');
    if (voice) await js('__speak()');
    for (const s of [2, 3, 6]) {
      await wait(s);
      await look(voice ? 'after the laugh' : 'still reading');
    }
  },
};
await ask('POST', at + '/window/rect', { x: 0, y: 0, width: 1180, height: 860 });
await ask('POST', at + '/url', { url: `http://localhost:${FRONT}/${which}/` });
console.log('WebKit', capabilities.browserVersion);
await VISITS[which]();
const errors = await js('window.__notes');
console.log(errors.length ? [...new Set(errors)].join('\n') : 'no errors');
stop();
