// Fetches the newspaper's typefaces from Google Fonts and writes public/paper/fonts/, with one stylesheet.
//   NODE_USE_ENV_PROXY=1 node tools/paper/get-fonts.mjs
//
// Mast, Head, Text and Label hold Hindi and English. Every other language has its own Head and Text, such as "Head ta",
// used in front of those: scripts share a few signs, the full stop "।" among them, and each must come from its own face.
// The browser fetches a file only when the page has its letters. All of these faces are under the SIL Open Font License 1.1.
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';

const TO = new URL('../../public/paper/fonts/', import.meta.url);
const ANEK = [
  ['bn', 'bengali', 'Bangla'],
  ['ta', 'tamil', 'Tamil'],
  ['te', 'telugu', 'Telugu'],
  ['kn', 'kannada', 'Kannada'],
  ['ml', 'malayalam', 'Malayalam'],
  ['gu', 'gujarati', 'Gujarati'],
  ['pa', 'gurmukhi', 'Gurmukhi'],
  ['or', 'oriya', 'Odia'],
];
const TIRO = [
  ['mr', 'devanagari', 'Devanagari Marathi'],
  ['bn', 'bengali', 'Bangla'],
  ['ta', 'tamil', 'Tamil'],
  ['te', 'telugu', 'Telugu'],
  ['kn', 'kannada', 'Kannada'],
  ['pa', 'gurmukhi', 'Gurmukhi'],
];
const NOTO = [
  ['gu', 'gujarati', 'Gujarati'],
  ['ml', 'malayalam', 'Malayalam'],
  ['or', 'oriya', 'Oriya'],
];

const WANT = [
  // our name, our style, Google's family and axis, the parts of it we keep
  ['Mast', '400 normal', 'Rozha One', '', ['devanagari', 'latin']],
  ['Head', '700 normal', 'Khand', ':wght@700', ['devanagari', 'latin']],
  ...ANEK.map(([lang, part, name]) => ['Head ' + lang, '700 normal', 'Anek ' + name, ':wdth,wght@80,800', [part]]),
  ['Text', '400 normal', 'Tiro Devanagari Hindi', '', ['devanagari', 'latin']],
  ['Text', '400 italic', 'Tiro Devanagari Hindi', ':ital@1', ['devanagari', 'latin']],
  ...TIRO.flatMap(([lang, part, name]) => [
    ['Text ' + lang, '400 normal', 'Tiro ' + name, '', [part]],
    ['Text ' + lang, '400 italic', 'Tiro ' + name, ':ital@1', [part]],
  ]),
  ...NOTO.map(([lang, part, name]) => ['Text ' + lang, '400 normal', 'Noto Serif ' + name, ':wght@400', [part]]),
  ['Label', '600 normal', 'Mukta', ':wght@600', ['devanagari', 'latin']],
];
const AGENT = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' };

await mkdir(TO, { recursive: true });
for (const f of await readdir(TO)) if (f.endsWith('.woff2')) await rm(new URL(f, TO));
let css = '/* Made by tools/paper/get-fonts.mjs. Every face here is under the SIL Open Font License 1.1: see OFL.txt. */\n',
  total = 0;
for (const [name, style, family, axis, parts] of WANT) {
  const sheet = await (
    await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}${axis}&display=swap`, { headers: AGENT })
  ).text();
  for (const part of parts) {
    const face = sheet.split('/* ').find(s => s.startsWith(part + ' */'));
    if (!face) throw new Error(`${family} has no ${part}`);
    const url = face.match(/url\((\S+?)\)/)[1],
      range = face.match(/unicode-range: ([^;]+);/)[1],
      [weight, slope] = style.split(' ');
    const file = `${name.split(' ')[0]}-${name.split(' ')[1] || part}${slope === 'italic' ? '-italic' : ''}.woff2`.toLowerCase(),
      bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
    if (bytes.toString('latin1', 0, 4) !== 'wOF2') throw new Error('not a font: ' + url);
    await writeFile(new URL(file, TO), bytes);
    total += bytes.length;
    css += `/* ${family} */\n@font-face { font-family: "${name}"; font-weight: ${weight}; font-style: ${slope}; font-display: swap; src: url(${file}) format('woff2'); unicode-range: ${range}; }\n`;
    if (name.startsWith('Text ') && NOTO.some(q => name.endsWith(q[0])))
      css += css.slice(css.lastIndexOf('@font-face')).replace('font-style: normal', 'font-style: italic'); // no slanted cut exists: stand upright
    console.log(file.padEnd(32), (bytes.length / 1024).toFixed(0).padStart(4), 'KB ', family);
  }
}
await writeFile(new URL('fonts.css', TO), css);
console.log('total', (total / 1024).toFixed(0), 'KB');
