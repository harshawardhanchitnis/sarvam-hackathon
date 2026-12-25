// node tools/bench/bad-luck.mjs <line|paper> [case,case] [--deep] [--site https://...]
//
// Opens a page under 21 kinds of bad luck and says whether a visitor could still use it: no 3D, a server that is down or silent, blocked
// storage, no fonts, no microphone, letters half as big again, a graphics card that gives up. For each one it lists what can be pressed, and
// anything off the screen, covered, too small to tap or scrolling sideways, and every error. --deep also presses the first button and
// tells what the page says afterwards. Pictures go into the folder BENCH_OUT, if there is one.
//
// It needs Playwright. With axe-core installed as well, it checks accessibility in the two ordinary cases.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const need = createRequire(import.meta.url),
  { chromium } = need('playwright'),
  repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'),
  words = process.argv.slice(2),
  site = words.includes('--site') && words.splice(words.indexOf('--site'), 2)[1].replace(/\/$/, ''),
  deep = words.includes('--deep') && !!words.splice(words.indexOf('--deep'), 1),
  [name = 'paper', only] = words,
  out = process.env.BENCH_OUT;
let axe = null;
try {
  axe = fs.readFileSync(process.env.AXE || need.resolve('axe-core/axe.min.js'), 'utf8');
} catch {
  console.log('(axe-core is not installed, so accessibility is not checked)');
}

const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  FAKE = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
  phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  screen = (width, height, more) => ({ context: { ...more, viewport: { width, height } } }),
  abort = r => r.abort();

const CASES = {
  normal: {},
  desktop: screen(1440, 900),
  tiny: screen(320, 568, phone),
  sideways: screen(844, 390, phone),
  big: screen(2560, 1300),
  'no 3D': { args: ['--disable-gpu', '--disable-3d-apis', '--disable-webgl'] },
  'less motion': { context: { ...phone, reducedMotion: 'reduce' } },
  'more contrast': { context: { ...phone, forcedColors: 'active' } },
  'server down': { route: [/\/api\//, r => r.fulfill({ status: 500, body: 'no' })] },
  'server silent': { route: [/\/api\//, () => new Promise(() => {})] },
  offline: { route: [/\/api\//, abort] },
  'no fonts': { route: [/\.woff2/, abort] },
  'slow fonts': { route: [/\.woff2/, r => setTimeout(() => r.continue().catch(() => {}), 9000)] },
  'no sounds': { route: [/\.(mp3|wav)/, abort] },
  'no detector': { route: [/\.(tflite|wasm)/, abort] },
  'no storage': {
    init: () => {
      for (const k of ['localStorage', 'sessionStorage'])
        Object.defineProperty(window, k, {
          get() {
            throw new DOMException('blocked', 'SecurityError');
          },
        });
    },
  },
  'no audio': {
    init: () => {
      delete window.AudioContext;
      delete window.webkitAudioContext;
    },
  },
  'no microphone': {
    init: () => {
      Object.defineProperty(navigator, 'mediaDevices', { value: undefined });
    },
  },
  'big letters': { css: 'html { font-size: 150% }' },
  'lost 3D': {
    wait: 4500,
    after: () => {
      for (const c of document.querySelectorAll('canvas'))
        (c.getContext('webgl2') || c.getContext('webgl'))?.getExtension('WEBGL_lose_context')?.loseContext();
    },
  },
  '3D comes back': {
    wait: 1200,
    after: async () => {
      for (const c of document.querySelectorAll('canvas')) {
        const x = (c.getContext('webgl2') || c.getContext('webgl'))?.getExtension('WEBGL_lose_context');
        if (!x) continue;
        x.loseContext();
        await new Promise(r => setTimeout(r, 900));
        x.restoreContext();
      }
    },
  },
};

// Runs in the page: everything that can be pressed, and what is wrong with it
function look() {
  const shown = e => {
      const s = getComputedStyle(e),
        r = e.getBoundingClientRect();
      return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.1 && r.width > 1 && r.height > 1 && !e.closest('[inert]');
    },
    name = e => (e.getAttribute('aria-label') || e.textContent || e.id).trim().slice(0, 22),
    box = e => (e.labels?.[0] || e).getBoundingClientRect(), // a tick box is as large as its words
    front = document.querySelector('dialog:modal') || document, // while a question is open, nothing behind it can be pressed
    buttons = [...front.querySelectorAll('button, a[href], select, input')].filter(shown),
    outside = e => box(e).right > innerWidth + 1 || box(e).left < -1 || box(e).bottom > innerHeight + 1 || box(e).top < -1,
    hidden = e => {
      const r = box(e),
        t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return t && !e.contains(t) && !t.contains(e) && ![...(e.labels || [])].some(l => l.contains(t));
    };
  return {
    buttons: buttons.map(name),
    outside: buttons.filter(outside).map(name),
    covered: buttons.filter(e => !outside(e) && hidden(e)).map(name),
    small: buttons.filter(e => box(e).width < 40 || box(e).height < 40).map(name),
    wide: document.documentElement.scrollWidth > innerWidth + 1,
  };
}
// Runs in the page: the words a visitor reads right now
function says() {
  const at = [...document.querySelectorAll('h1, #line, #tellSay, #how, #heard, #status, [role=status], [aria-live]')];
  const seen = at.filter(
    e => getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.1 && e.getBoundingClientRect().width > 1,
  );
  return seen
    .map(e => e.textContent.trim().slice(0, 46))
    .filter(Boolean)
    .slice(0, 3)
    .join(' / ');
}

async function visit(title, k, home) {
  const browser = await chromium.launch({ args: [...(k.args || GL), ...FAKE] }),
    faults = [];
  try {
    const context = await browser.newContext({ ...(k.context || phone), permissions: ['microphone'] }),
      page = await context.newPage();
    page.on('pageerror', e => faults.push('error thrown: ' + e.message.slice(0, 140)));
    page.on('console', m => {
      if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|INFO: Created/.test(m.text()))
        faults.push('error: ' + m.text().slice(0, 140));
    });
    if (k.route) await page.route(...k.route);
    if (k.init) await page.addInitScript(k.init);
    await page.goto(`${home}/${name}/`, { waitUntil: 'domcontentloaded' });
    if (k.css) await page.addStyleTag({ content: k.css }).catch(() => {});
    await page.waitForTimeout(4500);
    const story = new Set();
    if (deep) {
      await page
        .locator('button:visible')
        .first()
        .click({ timeout: 4000 })
        .catch(() => faults.push('the first button could not be pressed'));
      for (let i = 0; i < 5; i++) {
        await page.waitForTimeout(2200);
        story.add(await page.evaluate(says));
      }
    }
    if (k.after) {
      await page.evaluate(k.after);
      await page.waitForTimeout(k.wait);
    }
    if (out)
      await page.screenshot({
        path: path.join(out, `${name}-${title.replaceAll(' ', '-')}${deep ? '-deep' : ''}.jpg`),
        type: 'jpeg',
        quality: 78,
      });
    const seen = await page.evaluate(look);
    if (!seen.buttons.length) faults.push('nothing to press');
    if (seen.wide) faults.push('it scrolls sideways');
    for (const what of ['outside', 'covered', 'small']) if (seen[what].length) faults.push(`${what}: ${seen[what].join(', ')}`);
    if (axe && ['normal', 'desktop'].includes(title)) {
      await page.evaluate(axe);
      const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
        found = await page.evaluate(
          async t => (await window.axe.run(document, { runOnly: t })).violations.map(v => `${v.impact}: ${v.help} (${v.nodes.length})`),
          tags,
        );
      faults.push(...found.map(f => 'accessibility, ' + f));
    }
    console.log(
      [
        `${faults.length ? '✗' : '✓'} ${title.padEnd(14)} ${seen.buttons.join(' | ').slice(0, 110)}`,
        ...(deep ? [[...story].join(' → ').slice(0, 420)] : []),
        ...faults,
      ].join('\n      '),
    );
  } catch (e) {
    faults.push(e.message);
    console.log(`✗ ${title}: ${e.message.slice(0, 200)}`);
  } finally {
    await browser.close();
  }
  return !faults.length;
}

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-')),
  port = 5000 + Math.floor(Math.random() * 900);
let server = null;
if (!site) {
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    PORT: port,
    DATA_DIR: data,
    SARVAM_MOCK: '1',
    LINE_ANSWER: 'a paper boat',
    LINE_OWNER_PASSWORD: 'correct horse',
  };
  server = spawn('node', ['dev.mjs'], { cwd: process.env.REPO || repo, env, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => server.stdout.once('data', r));
}
const todo = Object.entries(CASES).filter(([t]) => !only || only.split(',').includes(t)),
  all = todo.length;
let good = 0;
const work = async () => {
  while (todo.length) if (await visit(...todo.shift(), site || `http://localhost:${port}`)) good++;
};
await Promise.all([work(), work(), work()]);
server?.kill();
fs.rmSync(data, { recursive: true, force: true });
console.log(`${good} of ${all} cases are fine`);
process.exit(good === all ? 0 : 1);
