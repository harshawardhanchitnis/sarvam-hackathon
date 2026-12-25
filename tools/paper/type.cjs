// Casts the metal type on the press: mirrored letters from all ten scripts, as a picture of heights (white is raised).
//   npm run dev, then: node tools/paper/type.cjs        needs Playwright, and is run once; the picture is kept in the repository
const { chromium } = require('playwright'),
  fs = require('fs');
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage();
  await p.goto((process.env.AT || 'http://localhost:3000') + '/paper/fonts/fonts.css');
  await p.setContent('<link rel="stylesheet" href="/paper/fonts/fonts.css">');
  const data = await p.evaluate(async () => {
    const rows = ['अ क हा ৰ ল', 'ஹ தி ആ ക', 'హా న ಹಾ ಕ', 'હા ખ ਹਾ ਕ', 'ହା କ আ হা', 'ह भ தூ ழ', 'ळ ഹാ జ ಜ', 'A n g ম ঙ'],
      size = 512,
      c = document.createElement('canvas');
    c.width = c.height = size;
    const face = [' ', ...['bn', 'ta', 'te', 'kn', 'ml', 'gu', 'pa', 'or'].map(l => `"Head ${l}", `)].join('').trim() + ' Head';
    await document.fonts.load('700 40px ' + face, rows.join('') + 'abc');
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, size, size);
    g.translate(size, 0);
    g.scale(-1, 1);
    g.fillStyle = '#fff';
    g.textBaseline = 'alphabetic';
    g.font = '700 50px ' + face;
    const step = size / rows.length;
    rows.forEach((row, i) => {
      const all = row.split(' '),
        wide = all.map(q => g.measureText(q).width),
        gap = (size - wide.reduce((a, w) => a + w, 0)) / all.length;
      let x = gap / 2 + (i % 2) * 6 - 3;
      all.forEach((q, k) => {
        g.fillText(q, x, i * step + step * 0.7);
        x += wide[k] + gap;
      });
    });
    const soft = document.createElement('canvas');
    soft.width = soft.height = size;
    const s = soft.getContext('2d');
    s.filter = 'blur(1.3px)';
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) s.drawImage(c, dx, dy);
    return soft.toDataURL('image/webp', 0.86);
  });
  fs.writeFileSync('public/paper/img/type.webp', Buffer.from(data.split(',')[1], 'base64'));
  console.log(fs.statSync('public/paper/img/type.webp').size, 'bytes');
  await b.close();
})();
