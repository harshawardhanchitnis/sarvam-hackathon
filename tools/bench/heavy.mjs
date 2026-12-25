// node tools/bench/heavy.mjs <page path> [seconds] [javascript to run after 1.5 s]
//
// How much work one frame of a page is. It draws without a graphics card, so the times are far longer than on a phone, but they grow and
// shrink with the work the phone would have to do. It prints the usual time of a frame for each picture size the page chose.
//   node tools/bench/heavy.mjs /paper/?sharp 12 "document.getElementById('go').click()"
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'),
  repo = process.env.REPO || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'),
  [, , where = '/paper/', secs = '12', then] = process.argv,
  port = 6900 + Math.floor(Math.random() * 90),
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-'));
const env = {
    ...process.env,
    PORT: port,
    DATA_DIR: process.env.DATA || data,
    SARVAM_API_KEY: '',
    SARVAM_MOCK: '1',
    LINE_ANSWER: 'a paper boat',
  },
  server = spawn('node', ['dev.mjs'], { cwd: repo, env, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => server.stdout.once('data', r));
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  browser = await chromium.launch({ args }),
  phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  page = await (await browser.newContext(phone)).newPage();
await page.addInitScript(() => {
  const seen = (window.__frames = []);
  let was = 0;
  const tick = t => {
    const size = Math.max(0, ...[...document.querySelectorAll('canvas')].map(c => c.width * c.height));
    if (was) seen.push([size, t - was]);
    was = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
await page.goto(`http://localhost:${port}${where}`, { waitUntil: 'load' });
await page.waitForTimeout(1500);
if (then) await page.evaluate(then);
await page.waitForTimeout(secs * 1000);
const by = Map.groupBy(await page.evaluate(() => window.__frames), ([size]) => size);
for (const [size, frames] of by) {
  if (frames.length < 5) continue;
  const ms = frames.map(f => f[1]).sort((a, b) => a - b)[frames.length >> 1],
    million = size / 1e6;
  console.log(
    `${where}  ${million.toFixed(2)} million points: ${ms.toFixed(0)} ms a frame, ${(ms / million).toFixed(0)} ms for each million (${frames.length} frames)`,
  );
}
await browser.close();
server.kill();
fs.rmSync(data, { recursive: true, force: true });
