// Folders to one text file and back, for moving work between places that share nothing else.
//   node tools/pack.mjs pack out.json api public/line tools/line
//   node tools/pack.mjs unpack out.json where/
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
const TEXT = /\.(js|mjs|cjs|json|html|css|md|txt|svg|csv|sh|py|example)$|(^|\/)\.gitignore$/, SKIP = /(^|\/)(node_modules|\.git|\.data|\.env|out)(\/|$)/;
async function* walk(p) { if (SKIP.test(p)) return; const s = await stat(p); if (!s.isDirectory()) { yield p; return; } for (const f of (await readdir(p)).sort()) yield* walk(path.posix.join(p, f)); }
const [what, file, ...rest] = process.argv.slice(2);
if (what === 'pack') {
  const files = {}; for (const p of rest) for await (const f of walk(p)) { const b = await readFile(f); files[f] = TEXT.test(f) ? b.toString('utf8') : { base64: b.toString('base64') }; }
  await writeFile(file, JSON.stringify(files, null, 0)); console.log(Object.keys(files).length, 'files,', ((await stat(file)).size / 1e6).toFixed(2), 'MB');
} else if (what === 'unpack') {
  const to = path.resolve(rest[0] || '.'), files = JSON.parse(await readFile(file, 'utf8'));
  for (const [f, v] of Object.entries(files)) { const p = path.resolve(to, f); if (!p.startsWith(to + path.sep)) throw new Error('outside the folder: ' + f); await mkdir(path.dirname(p), { recursive: true }); await writeFile(p, typeof v === 'string' ? v : Buffer.from(v.base64, 'base64')); }
  console.log(Object.keys(files).length, 'files into', to);
} else console.log('pack or unpack');
