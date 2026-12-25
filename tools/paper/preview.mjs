// Puts the page into one folder that can be opened from anywhere: node tools/paper/preview.mjs out/preview
// Used for private test links. There is no server behind it, so stories told there get a ready-made paper. It adds a "Backstage" page.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
const to = path.resolve(process.argv[2] || 'out/preview'),
  from = path.resolve('public/paper'),
  SKIP = /^(mp|_bench|laugh\.js|yamnet\.tflite|README\.md)$/;
await rm(to, { recursive: true, force: true });
await mkdir(path.join(to, 'shared'), { recursive: true });
for (const f of await readdir(from)) if (!SKIP.test(f)) await cp(path.join(from, f), path.join(to, f), { recursive: true });
for (const f of ['mic.js', 'check.js', 'band.js', 'clips.js']) await cp('public/shared/' + f, path.join(to, 'shared', f));
for (const f of await readdir(to))
  if (f.endsWith('.js')) {
    const p = path.join(to, f),
      s = await readFile(p, 'utf8');
    if (s.includes("'../shared/")) await writeFile(p, s.replaceAll("'../shared/", "'./shared/"));
  }
for (const kind of ['papers', 'clips'])
  for (const folder of await readdir(path.join(to, kind)).catch(() => [])) {
    const at = path.join(to, kind, folder),
      all = {};
    for (const f of await readdir(at)) all[f.replace('.mp3', '')] = await readFile(path.join(at, f), 'base64');
    await writeFile(at + '.json', JSON.stringify(all));
    await rm(at, { recursive: true });
  }
const loud = path.join(to, 'sound.js');
await writeFile(
  loud,
  (await readFile(loud, 'utf8'))
    .replace('const r = await fetch(what)', 'const r = (await window.unpack?.(what)) || (await fetch(what)')
    .replace('.catch(() => null);\n      if (!r?.ok)', '.catch(() => null));\n      if (!r?.ok)'),
);
const page = path.join(to, 'index.html'),
  about =
    'A game for the breakfast table. A 3D black and white newspaper lies in the morning light, and its stern Editor reads out odd news about a house. Nobody may laugh. When somebody does, colour bursts from his mouth and everyone laughs for one counted minute.';
const html = (await readFile(page, 'utf8')).replace(
  '</title>',
  `</title>\n<meta name="claude:search" content="${about}">\n<script>window.PREVIEW = true</script>`,
);
await writeFile(
  page,
  html.replaceAll('href="../shared/', 'href="shared/').replace('</body>', '  <script type="module" src="backstage.js"></script>\n</body>'),
);
await cp('tools/paper/backstage/backstage.js', path.join(to, 'backstage.js'));
await cp('out/candidates', path.join(to, 'backstage'), { recursive: true }).catch(() => {}); // the voices to choose from, when they have been recorded
await cp('out/stills', path.join(to, 'backstage'), { recursive: true }).catch(() => {}); // old and new side by side, when there are any
await cp('out/pairs.json', path.join(to, 'pairs.json')).catch(() => {}); // papers to compare, when there are any
console.log('ready in', to);
