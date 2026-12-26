// Records the ready-made papers and his stock lines in Bulbul's voice, so a visitor never waits for them or uses credits.
//   node tools/paper/record.mjs                  what it would cost, and nothing else
//   node tools/paper/record.mjs go [hi en ...]   records what is missing in those languages (all of them if none is named)
// Needs a Sarvam key and ffmpeg. Files go to public/paper/papers/<paper>-<language>/ and public/paper/clips/<language>/, and are listed
// in public/paper/recorded.js. To change a voice: pick it in api/paper-say.js, delete that language's folders, and run this again.
// But keep cough, laugh, breaks, hoho, youWin and youLaughed: Sarvam's latest TTS model performed those, and this tool cannot. Tamil, Telugu,
// Kannada, Malayalam and Odia have the Hindi hoho too: read out by Bulbul it sounded like "oho".
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { say, MOCK } from '../../api/_sarvam.js';
import { voiceOf, STOCK, stockText } from '../../api/paper-say.js';
import { NEWS } from '../../public/paper/news.js';
import { LINES, LANGS } from '../../public/paper/words.js';

const [go, ...only] = process.argv.slice(2),
  at = new URL('../../public/paper/', import.meta.url),
  jobs = [];
for (const n of NEWS)
  for (const lang of Object.keys(n).filter(k => n[k]?.headline && (!only.length || only.includes(k))))
    for (const line of LINES) {
      const file = new URL(`papers/${n.id}-${lang}/${line}.mp3`, at);
      if (!existsSync(file)) jobs.push({ file, lang, line, text: n[lang][line] });
    }
for (const lang of LANGS.filter(l => !only.length || only.includes(l)))
  for (const line of STOCK) {
    const file = new URL(`clips/${lang}/${line}.mp3`, at);
    if (!existsSync(file)) jobs.push({ file, lang, line, text: stockText(line, lang) });
  }
const letters = jobs.reduce((a, j) => a + j.text.length, 0);
console.log(`${jobs.length} lines, ${letters} characters, about ₹${(letters / 500).toFixed(0)}`);
if (go !== 'go') process.exit();
if (MOCK) {
  console.log('There is no Sarvam key, so nothing was recorded.');
  process.exit(1);
}

// silence at both ends goes: the pauses belong to the page
const TRIM =
  'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse';
const one = async j => {
  await mkdir(new URL('.', j.file), { recursive: true });
  const wav = await say(j.text, voiceOf(j.lang, j.line));
  await writeFile(
    j.file,
    execFileSync('ffmpeg', ['-loglevel', 'error', '-i', 'pipe:0', '-af', TRIM, '-ac', '1', '-b:a', '56k', '-f', 'mp3', 'pipe:1'], {
      input: wav,
      maxBuffer: 1e8,
    }),
  );
};
let done = 0;
await Promise.all(
  [0, 1, 2].map(async () => {
    for (let j; (j = jobs.shift());) {
      await one(j).then(
        () => done++,
        e => console.log(j.file.pathname.split('/paper/').pop(), e.message),
      );
      await new Promise(r => setTimeout(r, 200)); // Sarvam takes 150 requests a minute
    }
  }),
);
console.log(done, 'recorded');
const whole = Object.fromEntries(
  NEWS.flatMap(n =>
    Object.keys(n)
      .filter(k => n[k]?.headline && LINES.every(l => existsSync(new URL(`papers/${n.id}-${k}/${l}.mp3`, at))))
      .map(k => [`${n.id}-${k}`, true]),
  ),
);
const list = new URL('recorded.js', at);
const clips = Object.fromEntries(
  LANGS.map(l => [l, [...STOCK, 'cough', 'laugh'].filter(n => existsSync(new URL(`clips/${l}/${n}.mp3`, at)))]).filter(([, names]) => names.length),
);
const table = o =>
  `{\n${Object.entries(o)
    .map(([k, v]) => `  ${/^\w+$/.test(k) ? k : `'${k}'`}: ${JSON.stringify(v).replaceAll('"', "'").replaceAll(',', ', ')},\n`)
    .join('')}}`;
await writeFile(
  list,
  (await readFile(list, 'utf8'))
    .replace(/export const RECORDED = [^;]*;/, `export const RECORDED = ${table(whole)};`)
    .replace(/export const CLIPS = [^;]*;/, `export const CLIPS = ${table(clips)};`),
);
console.log(Object.keys(whole).length, 'whole papers recorded');
