// The picture to share: today's second edition, written by the family's own laughing.
//   const file = await frontPage({ paper, news, result })      a PNG, 1080 by 1350
//   await hand(file, words)                                    shares it, or saves it where sharing is not possible
import { WORDS } from './words.js';
import { HUE, dateIn, rubber } from './sheet.js';
import { proofs } from './engrave.js';
import { thing, WARM } from './things.js';

const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
function wrap(g, text, w) {
  const rows = [''];
  for (const q of text.split(/\s+/)) {
    const next = rows.at(-1) ? rows.at(-1) + ' ' + q : q;
    if (g.measureText(next).width > w && rows.at(-1)) rows.push(q);
    else rows[rows.length - 1] = next;
  }
  return rows;
}
function fitted(g, text, font, { w, h, most, lead }) {
  for (let z = most; ; z -= 2) {
    g.font = font(z);
    const rows = wrap(g, text, w);
    if (z < 24 || (rows.length * z * lead <= h && Math.max(...rows.map(r => g.measureText(r).width)) <= w)) return { z, rows };
  }
}

export async function frontPage({ paper, news, result }) {
  const lang = news.lang,
    L = WORDS[lang],
    W = 1080,
    H = 1350,
    c = canvas(W, H),
    g = c.getContext('2d'),
    head = z => `700 ${z}px "Head ${lang}", Head, sans-serif`,
    text = z => `400 ${z}px "Text ${lang}", Text, serif`,
    label = z => `600 ${z}px ${lang === 'mr' ? '' : `"Head ${lang}", `}Label, sans-serif`;
  await Promise.all([
    document.fonts.load('400 60px Mast', 'हँसना ही है'),
    document.fonts.load(head(40), news.headline + L.ha + '0123456789'),
    document.fonts.load(label(20), L.seconds + dateIn(lang, new Date())),
    document.fonts.load(text(20), 'Laughing'),
  ]).catch(() => {});
  const area = (x, y, w, h, hue) => {
      g.fillStyle = hue;
      g.fillRect(x, y, w, h);
    },
    put = (s, x, y, font, hue, align = 'left', w) => {
      g.font = font;
      g.fillStyle = hue;
      g.textAlign = align;
      g.fillText(s, x, y, w);
    };

  // the sun, with the seconds they laughed through still lit
  area(0, 0, W, H, '#f59a12');
  const rays = paper.S.rays;
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    g.fillStyle = rays[i] > 0.4 ? '#ffe04a' : i % 2 ? '#f59a12' : '#ee8f0e';
    g.beginPath();
    g.moveTo(W / 2, H / 2);
    g.arc(W / 2, H / 2, 1200, a + 0.006, a + Math.PI / 30 - 0.006);
    g.fill();
  }
  // the sheet, pinked top and bottom
  const x = 78,
    y = 62,
    w = W - x * 2,
    h = H - y * 2 - 62;
  g.save();
  g.shadowColor = 'rgba(60,20,0,.42)';
  g.shadowBlur = 46;
  g.shadowOffsetX = 12;
  g.shadowOffsetY = 26;
  g.fillStyle = HUE.cream;
  g.beginPath();
  g.moveTo(x, y);
  for (let i = 0; i <= w / 14; i++) g.lineTo(x + i * 14, y + (i % 2 ? 9 : 0));
  for (let i = Math.floor(w / 14); i >= 0; i--) g.lineTo(x + i * 14, y + h - (i % 2 ? 9 : 0));
  g.closePath();
  g.fill();
  g.restore();
  g.save();
  g.clip();
  area(x, y, w, 146, HUE.red);
  put('हँसना ही है', W / 2, y + 106, '400 104px Mast', HUE.cream, 'center');
  put(dateIn(lang, new Date()), x + 34, y + 183, label(23), HUE.deep, 'left', 330);
  put('LAUGHING IS THE WORKOUT', x + w - 34, y + 183, label(23), HUE.deep, 'right');
  const top = y + 204,
    tall = 398,
    half = 392;
  area(x, top, half, tall, HUE.deep);
  area(x + half, top, w, tall, HUE.sun);
  const pull = proofs(),
    plain = pull ? null : await import('./cast.js'), // the old drawings, for a browser without 3D
    picture = (name, look, w, h) => {
      const c = canvas(w, h);
      if (name === 'thing') thing(c.getContext('2d'), w, h, news.drawing || 'other', look);
      else if (!pull) plain[name === 'face' ? 'editor' : name](c.getContext('2d'), w, h, look);
      return pull ? pull(name, name === 'thing' ? { canvas: c, warm: WARM(news.drawing) } : look, w, h) : c;
    };
  const photo = (name, look, px, py, pw, ph) => {
    g.drawImage(picture(name, look, pw * 2, ph * 2), px, py, pw, ph);
    g.lineWidth = 4;
    g.strokeStyle = HUE.cream;
    g.strokeRect(px, py, pw, ph);
  };
  photo('face', { t: 0.33, open: 1, beat: 0.8 }, x + 34, top + 24, 306, 350);
  const right = x + half,
    rw = w - half,
    n = result.mine ? result.seconds : result.held;
  put(String(n), right + rw / 2, top + 284, head(300), HUE.red, 'center');
  put(result.mine ? L.seconds : 'seconds, straight face', right + rw / 2, top + 360, head(48), HUE.deep, 'center', rw - 40); // only seconds somebody really laughed are called that
  // the story, small, and the article their laughing wrote
  const low = top + tall;
  photo('thing', { t: 0.3, open: 1, beat: 0.6 }, x + 34, low + 26, 168, 168);
  const title = fitted(g, news.headline, head, { w: w - 34 * 2 - 168 - 28, h: 168, most: 58, lead: 1.1 });
  title.rows.forEach((r, i) => put(r, x + 34 + 168 + 28, low + 26 + title.z * 0.92 + i * title.z * 1.1, head(title.z), HUE.deep));
  const ph = 210,
    laughs = paper.S.laughs;
  let cx = x + 34,
    cy = low + 238;
  for (const q of laughs) {
    const z = 24 + q.z * 40;
    g.font = text(z);
    const ww = g.measureText(L.ha).width + 9;
    if (cx + ww > x + w - 30) {
      cx = x + 34;
      cy += 45;
    }
    if (cy > y + h - ph - 24) break;
    put(L.ha, cx, cy, text(z), q.hue);
    cx += ww;
  }
  // solid ink never covers old paper completely
  let seed = 5;
  const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = HUE.cream;
  for (let i = 0; i < 5200; i++) {
    g.globalAlpha = 0.12 + any() * 0.5;
    g.beginPath();
    g.arc(x + any() * w, y + any() * h, 0.4 + any() ** 7 * 2.6, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  g.restore();
  if (result.mine) {
    const seal = rubber(lang, { head, label }, 2.3);
    g.save();
    g.translate(x + w - 232, y + h - ph - 92);
    g.rotate(-0.14);
    g.drawImage(seal, -seal.width / 2, -seal.height / 2);
    g.restore();
  }
  const cp = picture('club', { t: 0.4, strain: 0, move: 'up', clap: 0, of: i => ({ open: 1, beat: ((i * 7) % 5) / 5 }) }, w * 2, w * 2 * (104 / 362));
  g.save();
  g.beginPath();
  g.rect(x, y + h - ph - 6, w, ph - 4);
  g.clip();
  g.drawImage(cp, x, y + h - ph - 46, w, w * (104 / 362));
  g.restore();
  put(
    result.by === 'editor' ? `We held out ${result.held} seconds. He laughed first.` : `We held out ${result.held} seconds. Then we laughed.`,
    W / 2,
    H - 58,
    '700 42px Head',
    HUE.deep,
    'center',
  );
  put('Hasna Mana Hai: the newspaper you may not laugh at', W / 2, H - 22, label(24), HUE.deep, 'center');
  return new Promise(r => c.toBlob(b => r(new File([b], 'hasna-mana-hai.png', { type: 'image/png' })), 'image/png'));
}
export async function hand(file, text) {
  // 'shared', 'saved', 'cancelled' or 'failed'
  const about = { files: [file], text };
  if (navigator.canShare?.(about))
    try {
      await navigator.share(about);
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return 'cancelled';
    }
  const inFrame =
    window.claude?.use && (await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(r, 1500))]).catch(() => null));
  if (inFrame) {
    try {
      await inFrame.save({ filename: file.name, data: file });
      return 'saved';
    } catch {
      return 'cancelled';
    }
  }
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return 'saved';
  } catch {
    return 'failed';
  }
}
