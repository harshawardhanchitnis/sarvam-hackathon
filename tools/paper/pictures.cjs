// Makes the app's icons, and the picture shown when somebody shares the link, from the page itself.
//   npm run dev, then: node tools/paper/pictures.cjs        needs Playwright and ffmpeg; the pictures are kept in the repository
// The larger icons are then brought down to 64 or 96 colours with any picture tool, which makes them five times smaller.
const { chromium } = require('playwright'),
  { execFileSync } = require('child_process'),
  fs = require('fs'),
  to = 'public/paper/img/',
  at = (process.env.AT || 'http://localhost:3000') + '/paper/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

  // half of him is still in black and white, and half has gone
  const p = await b.newPage();
  await p.goto(at + 'fonts/OFL.txt');
  const icon = size =>
    p.evaluate(async size => {
      const pull = (await import('/paper/engrave.js')).proofs(),
        c = document.createElement('canvas'),
        g = c.getContext('2d'),
        near = 1.22, // closer to his face than on the page
        face = (look, colour) => {
          const f = document.createElement('canvas');
          f.width = f.height = size;
          f.getContext('2d').drawImage(
            pull('face', look, size * near * 2, (size * near * 2 * 96) / 84, colour),
            size * (0.5 - near / 2),
            -size * 0.17,
            size * near,
            (size * near * 96) / 84,
          );
          return f;
        };
      c.width = c.height = size;
      g.drawImage(face({}, false), 0, 0);
      g.beginPath();
      g.moveTo(size * 0.56, 0);
      g.lineTo(size, 0);
      g.lineTo(size, size);
      g.lineTo(size * 0.44, size);
      g.clip();
      g.drawImage(face({ open: 0.9, beat: 0.4, t: 0.4 }, true), 0, 0);
      return c.toDataURL('image/png');
    }, size);
  for (const [name, size] of [
    ['icon-512', 512],
    ['icon-192', 192],
    ['icon-180', 180],
    ['icon-48', 48],
  ])
    fs.writeFileSync(`${to}${name}.png`, Buffer.from((await icon(size)).split(',')[1], 'base64'));

  // the card: the opening screen at the moment he nearly laughs
  const q = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await q.goto(at + '?sharp');
  await q.waitForFunction(() => window.__paper?.paper.words.length);
  await q.addStyleTag({
    content:
      '#boards, #cover > :not(.big) { display: none !important; } main > section { bottom: 200px !important; left: 0 !important; width: 480px !important; } #cover .big { font-size: 104px !important; line-height: .92 !important; }',
  });
  await q.evaluate(() => {
    const { paper, now } = __paper;
    now.scene = 'card';
    window.dispatchEvent(new Event('resize'));
  });
  await q.waitForTimeout(900);
  await q.evaluate(() => {
    const { paper } = __paper;
    paper.space({ left: 452, right: 18, top: 14, bottom: 14 });
    paper.hold(1);
    for (let i = 0; i < 90; i++) paper.step(1 / 60);
    paper.slip();
    paper.glide('leak', 96, 0.3);
    for (let i = 0; i < 26; i++) paper.step(1 / 60);
    paper.draw();
  });
  await q.screenshot({ path: to + 'card.png' });
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', to + 'card.png', '-q:v', '3', to + 'card.jpg']);
  fs.unlinkSync(to + 'card.png');
  for (const f of fs.readdirSync(to)) console.log(f, fs.statSync(to + f).size);
  await b.close();
})();
