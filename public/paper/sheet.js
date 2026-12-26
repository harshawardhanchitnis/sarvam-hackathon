// Typesetting. Lays out one edition, in any of 11 languages, as a front page: where every word goes, the bare page once in
// ink and once in colour, and one picture holding every word for the graphics card to cut from.
import { WORDS, LOCALE } from './words.js';

export const PAGE = { w: 390, h: 664, crease: 332 };
export const AT = {
  editor: { x: 14, y: 88, w: 178, h: 203.4 },
  head: { x: 205, y: 87, w: 171, h: 164 },
  workout: { x: 205, y: 256, w: 171, h: 48 },
  thing: { x: 14, y: 322, w: 110, h: 110 },
  text: { x: 136, y: 321, w: 240, h: 146 },
  weather: { x: 14, y: 480, w: 176, h: 52 },
  correction: { x: 200, y: 480, w: 176, h: 52 },
  club: { x: 14, y: 543, w: 362, h: 104 },
};
export const HUE = {
  red: '#e23a26',
  sun: '#fbbd23',
  aqua: '#12a39b',
  blue: '#2447b8',
  pink: '#f06aa6',
  cream: '#fff3d8',
  violet: '#6a1fa8',
  ink: '#1c1a17',
  deep: '#201a5e',
};
// Each language sets its own letters first, then Hindi and English for whatever else a story holds.
const facesOf = lang => ({
  mast: z => `400 ${z}px Mast, serif`,
  head: z => `700 ${z}px "Head ${lang}", Head, sans-serif`,
  text: z => `400 ${z}px "Text ${lang}", Text, serif`,
  slant: z => `italic 400 ${z}px "Text ${lang}", Text, serif`,
  label: z => `600 ${z}px ${lang === 'mr' ? '' : `"Head ${lang}", `}Label, sans-serif`,
});
const HAS = [HUE.red, HUE.blue, HUE.pink, HUE.aqua, HUE.deep, HUE.red],
  HOS = [HUE.deep, HUE.red],
  DROPS = [HUE.red, HUE.aqua, HUE.pink, HUE.blue],
  PETALS = ['#f59a12', '#fbbd23', '#e8641b'];

// Browsers have no Punjabi or Odia calendar of their own to rely on.
const CALENDAR = {
  pa: ['ਐਤਵਾਰ ਸੋਮਵਾਰ ਮੰਗਲਵਾਰ ਬੁੱਧਵਾਰ ਵੀਰਵਾਰ ਸ਼ੁੱਕਰਵਾਰ ਸ਼ਨਿੱਚਰਵਾਰ', 'ਜਨਵਰੀ ਫ਼ਰਵਰੀ ਮਾਰਚ ਅਪ੍ਰੈਲ ਮਈ ਜੂਨ ਜੁਲਾਈ ਅਗਸਤ ਸਤੰਬਰ ਅਕਤੂਬਰ ਨਵੰਬਰ ਦਸੰਬਰ'],
  or: ['ରବିବାର ସୋମବାର ମଙ୍ଗଳବାର ବୁଧବାର ଗୁରୁବାର ଶୁକ୍ରବାର ଶନିବାର', 'ଜାନୁଆରୀ ଫେବୃଆରୀ ମାର୍ଚ୍ଚ ଅପ୍ରେଲ ମଇ ଜୁନ ଜୁଲାଇ ଅଗଷ୍ଟ ସେପ୍ଟେମ୍ବର ଅକ୍ଟୋବର ନଭେମ୍ବର ଡିସେମ୍ବର'],
};
export const dateIn = (lang, d) => {
  const c = CALENDAR[lang]?.map(q => q.split(' '));
  return c
    ? `${c[0][d.getDay()]}, ${d.getDate()} ${c[1][d.getMonth()]}`
    : d.toLocaleDateString(LOCALE[lang] || 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
};

const sheetOf = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
};
const ruler = sheetOf(1, 1).getContext('2d');
const wide = (text, font) => {
  // for letters one unit tall. Measured large, because some screens round every small letter to a whole pixel
  ruler.font = font(100);
  return ruler.measureText(text).width / 100;
};

// The browser fetches a typeface only when asked for letters it has. Never waits longer than `most` milliseconds.
// only: just these faces, when a page cannot wait for all of them
export function fonts(lang, text, most = 4000, only = ['mast', 'head', 'text', 'slant', 'label']) {
  const FONT = facesOf(lang),
    all = Promise.all(
      [
        ['mast', 'हँसना मना है'],
        ['head', text],
        ['text', text],
        ['slant', text],
        ['label', text + dateIn(lang, new Date()) + ' गृह संस्करण'],
      ]
        .filter(([k]) => only.includes(k))
        .map(([k, t]) => document.fonts.load(FONT[k](20), t + ' ha 0123456789')),
    );
  return Promise.race([all, new Promise(r => setTimeout(r, most))]).catch(() => {});
}

const sized = (words, font) => words.map(([q, part]) => [q, part, wide(q, font)]);
function lines(words, space, w) {
  // words: [[text, part, width], ...]. Gives [[{ q, part, x, w }, ...], ...]
  const out = [[]];
  let x = 0;
  for (const [q, part, ww] of words) {
    if (x + ww > w && x > 0) {
      out.push([]);
      x = 0;
    }
    out.at(-1).push({ q, part, x, w: ww });
    x += ww + space;
  }
  return out;
}
const tall = (text, font, z) => {
  ruler.font = font(z);
  const m = ruler.measureText(text);
  return [m.actualBoundingBoxAscent / z, m.actualBoundingBoxDescent / z];
};
// The largest size at which the words fit the box. Leading follows the letters: Malayalam and Telugu need more than Hindi.
function fit(words, font, { w, h, most, least, air }) {
  if (!words.length) return { z: most, lead: most, rows: [], up: most };
  const [up, down] = tall(words.map(q => q[0]).join(' '), font, 40),
    lead = Math.max(up + down, 0.9) + air,
    one = sized(words, font),
    space = wide(' ', font);
  for (let z = most; ; z -= 0.5) {
    const rows = lines(one, space, w / z),
      widest = Math.max(...rows.flat().map(q => q.w));
    if (z <= least || (((rows.length - 1) * lead + up + down) * z <= h && widest <= w / z)) {
      for (const q of rows.flat()) ((q.x *= z), (q.w *= z));
      return { z, lead: lead * z, rows, up: up * z, down: down * z };
    }
  }
}
const split = (text, part) =>
  (text || '')
    .split(/\s+/)
    .filter(Boolean)
    .map(q => [q, part]);

// A word longer than the column at this size is broken, as papers do: between letters that stand by themselves, never inside one.
// The scripts of the south break without a hyphen.
const BROKEN = 20,
  JOINS = /[\u094d\u09cd\u0a4d\u0acd\u0b4d\u0c4d\u0ccd\u0d4d\u200d]$/;
export function pieces(word, size, w, hyphen = '-') {
  const total = size(word);
  if (total <= w || !Intl.Segmenter) return [word]; // an old browser prints it small, as before
  const letters = [];
  for (const { segment: g } of new Intl.Segmenter().segment(word))
    if (letters.length && (JOINS.test(letters.at(-1)) || /^[\u0d7a-\u0d7f\p{P}]/u.test(g))) letters[letters.length - 1] += g;
    else letters.push(g);
  const n = Math.ceil(total / (w - size(hyphen || ' ') * 1.2)),
    out = [''];
  for (const g of letters) {
    if (out.length < n && out.at(-1) && size(out.at(-1) + g) > (total / n) * 1.06) out.push('');
    out[out.length - 1] += g;
  }
  return out.map((q, i) => (i < out.length - 1 ? q + hyphen : q));
}

export function typeset(news, lang, k, date = new Date()) {
  const L = WORDS[lang] || WORDS.en,
    FONT = facesOf(lang),
    words = [],
    W = PAGE.w,
    H = PAGE.h;
  const set = (f, font, x, y, w, { hue = HUE.deep, kind = 'body', centre } = {}) => {
    f.rows.forEach((row, i) => {
      const last = row.at(-1),
        pad = centre && last ? (w - last.x - last.w) / 2 : 0;
      for (const q of row) words.push({ q: q.q, part: q.part, kind, font: font(f.z * k), x: x + pad + q.x, y: y + f.up + i * f.lead, z: f.z, hue });
    });
    return y + f.up + (f.rows.length - 1) * f.lead + (f.down || 0);
  };
  const one = (text, part, font, z) => {
    const rows = lines(sized(split(text, part), font), wide(' ', font), 9e3);
    for (const q of rows.flat()) ((q.x *= z), (q.w *= z));
    return { z, lead: z, up: 0, rows };
  };

  set(one('हँसना मना है', 'mast', FONT.mast, 47), FONT.mast, 60, 45, W - 120, { hue: HUE.cream, kind: 'mast', centre: true });
  // the headline takes the room its English line leaves
  const head = AT.head,
    deck = news.deck ? fit(split(news.deck, 'deck'), FONT.slant, { w: head.w, h: 48, most: 13, least: 11, air: 0.2 }) : null,
    deckH = deck ? deck.lead * deck.rows.length + 7 : 0;
  const whole = split(news.headline, 'headline'),
    broken = whole.flatMap(([q, part]) =>
      pieces(q, t => wide(t, FONT.head), head.w / BROKEN, /^(ta|te|kn|ml)$/.test(lang) ? '' : '-').map(t => [t, part]),
    ),
    title = fit(broken, FONT.head, { w: head.w, h: head.h - deckH, most: 42, least: broken.length > whole.length ? BROKEN : 15, air: 0.03 }),
    end = set(title, FONT.head, head.x, head.y, head.w, { kind: 'head' });
  if (deck) set(deck, FONT.slant, head.x, end + 7, head.w, { kind: 'deck' });
  // the story, then two small boxes
  const story = ['lead', 'statement_setup', 'statement_punch', 'expert_setup', 'expert_punch'].flatMap(p => split(news[p], p)),
    t = AT.text;
  const body = fit(story, FONT.text, { w: t.w, h: t.h, most: 15.5, least: 8.5, air: 0.2 });
  set(body, FONT.text, t.x, t.y, t.w);
  const label = L.correction.replace(/[.*+?]/g, ''),
    plain = (news.correction_setup || '').replace(new RegExp('^\\s*(?:' + label + '|A correction|Correction)\\s*[।.:]\\s*', 'i'), '');
  for (const [box, text] of [
    [AT.weather, split(news.weather, 'weather')],
    [AT.correction, [...split(plain, 'correction_setup'), ...split(news.correction_punch, 'correction_punch')]],
  ])
    set(fit(text, FONT.text, { w: box.w - 16, h: box.h - 18.5, most: 13, least: 8, air: 0.12 }), FONT.text, box.x + 8, box.y + 15.5, box.w - 16, {
      hue: HUE.cream,
    });

  return {
    words,
    body,
    ...atlas(words, L, lang, k, FONT),
    grey: page(news, L, lang, k, date, false, FONT),
    tint: page(news, L, lang, k, date, true, FONT),
  };
}

// A word on its card, cut into its letters where they stand. In most Indian scripts a letter is a whole cluster, so ask the browser.
const segments = window.Intl?.Segmenter && new Intl.Segmenter('hi', { granularity: 'grapheme' });
export function letters(w, k) {
  const parts = segments ? [...segments.segment(w.q)].map(q => q.segment) : [w.q],
    c = w.card,
    [u0, v0, u1, v1] = c.uv;
  ruler.font = w.font;
  let from = 0,
    text = '';
  return parts.map((q, i) => {
    text += q;
    const to = i === parts.length - 1 ? c.w : Math.min(c.w, c.l + ruler.measureText(text).width),
      cut = { uv: [mixed(u0, u1, from / c.w), v0, mixed(u0, u1, to / c.w), v1], pw: (to - from) / k, ph: c.ph },
      at = w.x0 - c.pw / 2 + (from + to) / 2 / k;
    from = to;
    return { ...w, q, card: cut, w: cut.pw, x0: at, X: w.X + at - w.x0 };
  });
}
const mixed = (a, b, u) => a + (b - a) * u;

// The stamp at the end: a tick, today's workout and the date, on a label so it can be read over a page full of laughing.
export function rubber(lang, FONT, k, date = new Date()) {
  const L = WORDS[lang] || WORDS.en,
    W = 164,
    H = 66,
    c = sheetOf(W * k, H * k),
    g = c.getContext('2d');
  g.scale(k, k);
  g.translate(W / 2, H / 2);
  g.strokeStyle = g.fillStyle = HUE.violet;
  g.lineJoin = g.lineCap = 'round';
  for (const [inset, thick] of [
    [2.5, 3],
    [7, 1],
  ]) {
    g.lineWidth = thick;
    g.beginPath();
    g.roundRect(-W / 2 + inset, -H / 2 + inset, W - inset * 2, H - inset * 2, 8 - inset * 0.6);
    g.stroke();
  }
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(-65, 0);
  g.lineTo(-57, 9);
  g.lineTo(-44, -12);
  g.stroke();
  g.textAlign = 'center';
  const z = Math.min(25, 104 / wide(L.workout[0], FONT.head)),
    [up, down] = tall(L.workout[0], FONT.head, 40);
  g.font = FONT.head(z);
  g.fillText(L.workout[0], 17, -5 + ((up - down) * z) / 2);
  g.font = FONT.label(10.5);
  g.fillText(dateIn(lang, date), 17, 21, 104);
  g.globalCompositeOperation = 'destination-out';
  let seed = 11;
  const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    g.globalAlpha = 0.25 + any() * 0.75;
    g.beginPath();
    g.arc((any() - 0.5) * W, (any() - 0.5) * H, 0.25 + any() ** 5 * 2.4, 0, 7);
    g.fill();
  } // old rubber: the ink has not taken everywhere
  g.globalAlpha = 0.94;
  g.globalCompositeOperation = 'destination-over';
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.roundRect(-W / 2 + 2.5, -H / 2 + 2.5, W - 5, H - 5, 6.5);
  g.fill();
  return c;
}

// One picture with every word in white, the coloured "ha"s, digits and drops of ink, packed in shelves.
function atlas(words, L, lang, k, FONT) {
  const size = k,
    wideness = 2048,
    cards = [],
    add = (text, font, more = {}) => {
      ruler.font = font;
      const m = ruler.measureText(text),
        k = more.k || size,
        pad = 3 + (more.edge || 0),
        l = m.actualBoundingBoxLeft + pad,
        r = m.actualBoundingBoxRight + pad,
        a = m.actualBoundingBoxAscent + pad,
        d = m.actualBoundingBoxDescent + pad;
      const c = { text, font, l, a, w: Math.ceil(l + r), h: Math.ceil(a + d), dx: (r - l) / 2 / k, dy: (d - a) / 2 / k, ...more };
      cards.push(c);
      return c;
    };
  for (const w of words) w.card = add(w.q, w.font);
  const has = HAS.map(hue => add(L.ha, FONT.head(44 * k), { hue, edge: 5 * k })),
    hos = HOS.map(hue => add(L.ho, FONT.head(50 * k), { hue, edge: 5 * k }));
  const digit = z => Object.fromEntries('0123456789:'.split('').map(q => [q, add(q, FONT.head(z * k))])),
    big = digit(150),
    mid = digit(38),
    small = digit(18);
  // the loudest ones, as big as a hand
  const b = Math.min(k, 2),
    giant = [HUE.red, HUE.blue, HUE.pink].map(hue => add(L.ha, FONT.head(150 * b), { hue, edge: 10 * b, k: b })),
    call = add(L.ho, FONT.head(104 * b), { hue: HUE.deep, edge: 7 * b, k: b });
  const ho = add(L.ho, FONT.head(33 * k)),
    ha = add(L.ha, FONT.head(33 * k)),
    laugh = add(L.ha, FONT.text(24 * k)),
    drops = DROPS.map(hue => ({ drop: true, hue, w: Math.ceil(18 * k), h: Math.ceil(18 * k) })),
    petals = PETALS.map(hue => ({ petal: true, hue, w: Math.ceil(15 * k), h: Math.ceil(20 * k) })),
    seal = rubber(lang, FONT, k),
    stamp = { seal, w: seal.width, h: seal.height };
  cards.push(...drops, ...petals, stamp);
  cards.sort((a, b) => b.h - a.h);
  let x = 2,
    y = 2,
    shelf = 0;
  for (const c of cards) {
    if (x + c.w > wideness - 2) {
      x = 2;
      y += shelf + 2;
      shelf = 0;
    }
    c.x = x;
    c.y = y;
    x += c.w + 2;
    shelf = Math.max(shelf, c.h);
  }
  const picture = sheetOf(wideness, y + shelf + 2),
    g = picture.getContext('2d');
  g.lineJoin = 'round';
  for (const c of cards) {
    c.uv = [c.x / picture.width, c.y / picture.height, (c.x + c.w) / picture.width, (c.y + c.h) / picture.height];
    c.pw = c.w / (c.k || k);
    c.ph = c.h / (c.k || k);
    if (c.seal) {
      g.drawImage(c.seal, c.x, c.y);
      continue;
    }
    if (c.drop) {
      g.fillStyle = c.hue;
      g.beginPath();
      g.arc(c.x + c.w / 2, c.y + c.h / 2, c.w * 0.46, 0, 7);
      g.fill();
      continue;
    }
    if (c.petal) {
      // marigold: a broad petal with a frilled end
      g.save();
      g.translate(c.x + c.w / 2, c.y + c.h * 0.95);
      g.scale(c.w * 0.46, c.h * 0.9);
      g.fillStyle = c.hue;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-0.5, -0.2, -1.1, -0.6, -0.9, -0.88);
      g.quadraticCurveTo(-0.68, -1.04, -0.45, -0.92);
      g.quadraticCurveTo(-0.2, -1.08, 0, -0.94);
      g.quadraticCurveTo(0.25, -1.08, 0.45, -0.92);
      g.quadraticCurveTo(0.72, -1.02, 0.9, -0.86);
      g.bezierCurveTo(1.1, -0.6, 0.5, -0.2, 0, 0);
      g.fill();
      g.restore();
      continue;
    }
    g.font = c.font;
    if (c.edge) {
      g.lineWidth = c.edge * 1.8;
      g.strokeStyle = HUE.cream;
      g.strokeText(c.text, c.x + c.l, c.y + c.a);
    }
    g.fillStyle = c.hue || '#fff';
    g.fillText(c.text, c.x + c.l, c.y + c.a);
  }
  return { picture, card: { has, hos, giant, call, big, mid, small, ho, ha, laugh, drops, petals, stamp } };
}

// The page without its news. bright: how it looks after somebody has laughed.
function page(news, L, lang, k, date, bright, FONT) {
  const W = PAGE.w,
    H = PAGE.h,
    c = sheetOf(W * k, H * k),
    g = c.getContext('2d'),
    ink = bright ? HUE.deep : HUE.ink;
  g.scale(k, k);
  g.textBaseline = 'alphabetic';
  let seed = 5;
  const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const area = (x, y, w, h, hue) => {
      g.fillStyle = hue;
      g.fillRect(x, y, w, h);
    },
    rule = (y, h = 0.6, x = 14, w = W - 28) => area(x, y, w, h, ink);
  const type = (text, font, z, x, y, { hue = ink, align = 'left', w } = {}) => {
    g.font = font(z);
    g.fillStyle = hue;
    g.textAlign = align;
    g.fillText(text, x, y, w);
  };
  const frame = b => {
    g.lineWidth = 1;
    g.strokeStyle = ink;
    g.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
  };

  area(0, 0, W, H, bright ? HUE.cream : '#ddd8cc');
  if (bright) {
    area(0, 0, W, 58, HUE.red);
    area(0, 76, 198, 236, HUE.deep);
    area(198, 76, W - 198, 236, HUE.sun);
    area(0, 474, 195, 63, HUE.pink);
    area(195, 474, W - 195, 63, HUE.blue);
    area(0, 537, W, H - 537, HUE.aqua);
  } else {
    g.save();
    g.translate(W, 0);
    g.scale(-1, 1);
    g.globalAlpha = 0.045;
    g.fillStyle = '#000';
    for (let y = 96; y < H - 30; y += 11) for (let col = 0; col < 3; col++) if (any() > 0.12) g.fillRect(20 + col * 122, y, 60 + any() * 48, 5);
    g.globalAlpha = 0.05;
    g.fillRect(120, 20, 170, 26);
    g.restore();
  } // the back page shows through
  for (let i = 0; i < 2200; i++) area(any() * W, any() * H, 0.6 + any() * 5, 0.55, any() < 0.5 ? 'rgba(60,50,38,.07)' : 'rgba(255,255,255,.13)');

  if (!bright) {
    rule(58, 1.8);
    rule(61.4);
    rule(76);
    rule(312);
    area(198, 84, 0.6, 222, ink);
    rule(474);
    rule(537);
    frame(AT.weather);
    frame(AT.correction);
    frame(AT.workout);
  } else type('हँसना ही है', FONT.mast, 47, W / 2, 45, { hue: HUE.cream, align: 'center' });
  type(dateIn(lang, date), FONT.label, 9.6, 14, 71.6, { w: 118 });
  type(L.price, FONT.label, 9.6, W - 14, 71.6, { align: 'right', w: 118 });
  type(bright ? L.must : L.strap, FONT.label, 9.8, W / 2, 71.6, { align: 'center', w: 140 });
  type('गृह', FONT.label, 10, W - 14, 28, { align: 'right', hue: bright ? HUE.cream : ink });
  type('संस्करण', FONT.label, 10, W - 14, 40, { align: 'right', hue: bright ? HUE.cream : ink });

  const soft = bright ? HUE.cream : ink;
  type(bright ? L.editorAfter : L.editor, FONT.slant, 11, AT.editor.x, 304, { hue: soft, w: AT.editor.w });
  const thing = news.object ? L.file + ': ' + news.object : L.file;
  type(thing, FONT.slant, 10.4, AT.thing.x, AT.thing.y + AT.thing.h + 12, { w: AT.thing.w });
  type(bright ? L.clubAfter : L.club, FONT.slant, 11, AT.club.x, 658, { hue: soft, w: AT.club.w });
  const o = AT.workout;
  if (!bright) {
    const small = (text, box, top, most) => {
      const say = fit(split(text), FONT.text, { w: box.w - 16, h: box.h - top - 2, most, least: 8, air: 0.16 });
      say.rows.forEach((row, i) => row.forEach(q => type(q.q, FONT.text, say.z, box.x + 8 + q.x, box.y + top + say.up + i * say.lead)));
    };
    type(L.workout[0], FONT.label, 11.5, o.x + 8, o.y + 15, { w: o.w - 16 });
    small(L.workout[1], o, 19, 11);
    type(L.weather, FONT.label, 11, AT.weather.x + 8, AT.weather.y + 12.6);
    if (news.weather === null) small(L.forecast, AT.weather, 16, 12.5); // null: this paper has none, so the box says what it always says
    type(L.correction, FONT.label, 11, AT.correction.x + 8, AT.correction.y + 12.6);
  } else {
    type(L.workout[0], FONT.label, 13, o.x, 96, { w: o.w });
    type(L.seconds, FONT.head, 22, o.x, 300, { hue: HUE.red, w: o.w });
  }
  return c;
}
