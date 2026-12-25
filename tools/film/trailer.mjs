// node trailer.mjs <out folder> [W=960x540] [scale=2] : the newspaper's trailer, from the page as it is now.
//   1. plays the round once without filming it, and notes when he says what and where the band's beat falls
//   2. films only the shots below, several at a time
//   3. joins them with the page's own sound: cut.py
// The page may change its pauses, its jokes or its voices. The shots are named after what happens, so this keeps working.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)),
  [, , folder = 'out', size = '960x540', scale = '2', only = ''] = process.argv,
  FPS = 30,
  BEAT = 60 / 144,
  START = 3.2;
fs.mkdirSync(folder, { recursive: true });
const run = (cmd, args, log) =>
  new Promise((ok, no) => {
    const p = spawn(cmd, args, { cwd: here, env: process.env }),
      out = [];
    for (const s of [p.stdout, p.stderr])
      s.on('data', d => {
        out.push(d);
        if (log) fs.appendFileSync(log, d);
      });
    p.on('close', c =>
      c ? no(new Error(`${args.join(' ')}\n${Buffer.concat(out).toString().slice(-1500)}`)) : ok(Buffer.concat(out).toString()),
    );
  });
const round = f => Math.round(f * FPS) / FPS;

// A round with a microphone that hears nobody while he reads, and somebody laughing along for the whole minute afterwards
const EAR = `(() => { const n = window.__paper.now, ear = { ready: true, silent: false, laughing: false, seconds: 0, level: .1, learn() {}, learned() {}, deaf() {}, close() {} }; n.mic = { stream: null, close() {} }; n.ear = window.__ear = ear; })()`;
const WATCH = `(() => { const t = i => (document.getElementById(i)?.textContent || '').trim().replace(/\\s+/g, ' '), s = document.body.dataset.scene; return s + ' | ' + (s === 'club' ? t('move') : s === 'end' ? t('result') : t('line') + ' | ' + t('english')); })()`;
const laughs = (from, to) => {
  const out = [];
  let t = from,
    seed = 5;
  const some = (a, b) => {
    seed = (seed * 16807) % 2147483647;
    return a + ((b - a) * seed) / 2147483647;
  };
  while (t < to) {
    const on = some(1.4, 3.2),
      off = some(0.25, 0.6);
    out.push(
      { at: +t.toFixed(2), run: `window.__ear.laughing = true; window.__ear.level = ${some(0.06, 0.14).toFixed(3)}` },
      { at: +(t + on).toFixed(2), run: 'window.__ear.laughing = false' },
    );
    t += on + off;
  }
  return out;
};
const write = (name, { seconds, shots, steps }) => {
  const f = path.join(folder, name);
  fs.writeFileSync(f, JSON.stringify({ seconds, shots, steps, watch: WATCH }));
  return path.resolve(f);
};
const GO = [
  { at: START - 0.4, run: EAR },
  { at: START, run: `document.getElementById('go').click()` },
];

// 1. When does what happen?
const known = path.join(folder, 'times.json');
let times = fs.existsSync(known) && JSON.parse(fs.readFileSync(known, 'utf8'));
if (!times) {
  const ask = Array.from({ length: 40 }, (_, i) => ({
    at: 45 + i,
    run: `(() => { const c = window.__paper.count, s = window.__paper.now.sound?.ctx; return c?.m?.when && document.body.dataset.scene === 'club' ? 'BEAT0 ' + (c.m.when(0) + performance.now() / 1000 - s.currentTime).toFixed(4) : undefined; })()`,
  }));
  const said = await run(
    'node',
    [
      'take.mjs',
      path.resolve(folder, 'times'),
      '/paper/?sharp',
      '480x270',
      '1',
      '30',
      write('times-script.json', { seconds: 86, shots: [[84.8, 84.9]], steps: [...GO, ...ask] }),
    ],
    path.join(folder, 'times.txt'),
  );
  const events = [...said.matchAll(/^([\d.]+) s \| (\w+) \| (.*)$/gm)].map(([, at, scene, text]) => ({ at: +at, scene, text })),
    beat = +said.match(/BEAT0 ([\d.]+)/)?.[1];
  if (!beat) throw new Error('the band never began:\n' + said.slice(-1500));
  times = { events, beat };
  fs.writeFileSync(known, JSON.stringify(times, null, 1));
}
const at = (words, n = 0) => {
    const e = times.events.filter(e => e.text.includes(words) || e.scene === words)[n];
    if (!e) throw new Error('nobody says: ' + words);
    return e.at;
  },
  after = w => {
    const i = times.events.findIndex(e => e.at === at(w));
    return times.events[i + 1].at;
  },
  beat = n => times.beat + n * BEAT;
console.log(times.events.map(e => `${e.at.toFixed(2)}  ${e.scene}  ${e.text}`).join('\n') + `\nfirst beat ${times.beat}`);

// 2. The shots
const { shots: plan } = await import('./shots.mjs'),
  shots = plan({ at, after, beat, START }).map(([a, b]) => [round(a), round(b)]),
  long = shots.reduce((s, [a, b]) => s + b - a, 0);
console.log(
  shots.map(([a, b], i) => `shot ${i + 1}: ${a.toFixed(2)} to ${b.toFixed(2)}, ${(b - a).toFixed(1)} s`).join('\n'),
  `\n${long.toFixed(1)} s in all`,
);
if (only === 'plan') process.exit(0);
const last = shots.at(-1)[1],
  script = write('film-script.json', { seconds: last + 1, shots, steps: [...GO, ...laughs(times.beat - 0.8, times.beat + 60)] });
const jobs = Array.from({ length: +(process.env.JOBS || 3) }, () => ({ n: [], work: 0 })),
  work = ([a, b]) => (b - a) * (b > at('He broke first') ? 1.6 : 1) + b * 0.02;
for (const [i, s] of shots.map((s, i) => [i, s]).sort((x, y) => work(y[1]) - work(x[1]))) {
  const j = jobs.sort((x, y) => x.work - y.work)[0];
  j.n.push(i + 1);
  j.work += work(s);
}
const T = Date.now();
await Promise.all(
  jobs
    .filter(j => j.n.length)
    .map(j =>
      run(
        'node',
        ['take.mjs', path.resolve(folder, 'shot'), '/paper/?sharp', size, scale, String(FPS), script, j.n.sort((a, b) => a - b).join(',')],
        path.join(folder, `job-${j.n[0]}.txt`),
      ),
    ),
);
console.log(`filmed in ${((Date.now() - T) / 60000).toFixed(1)} minutes`);

// 3. Together
console.log(
  await run('python3', [
    '-I',
    'cut.py',
    path.resolve(folder, 'master.mp4'),
    path.resolve(folder, 'shot'),
    JSON.stringify(shots.map(([a, b], i) => [i + 1, a, b])),
    '.04',
    '0',
  ]),
);
await run('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  '-i',
  path.join(path.resolve(folder), 'master.mp4'),
  '-c:v',
  'libx264',
  '-preset',
  'slow',
  '-crf',
  process.env.SMALL || '21',
  '-pix_fmt',
  'yuv420p',
  '-c:a',
  'copy',
  '-movflags',
  '+faststart',
  path.join(path.resolve(folder), 'trailer.mp4'),
]);
console.log('trailer.mp4', (fs.statSync(path.join(folder, 'trailer.mp4')).size / 1e6).toFixed(1), 'MB');
