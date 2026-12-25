// The people printed on the page, drawn in colour every frame. The shader turns them into printer's dots.
//
//   editor(g, w, h, face)     the man who must not laugh. face: see REST below
//   club(g, w, h, face)       the morning laughing club. face.of(i) gives { open, beat } for each person
import { clamp, mix, oval, shape, line, stroke, backdrop } from './draw.js';

export const REST = {
  t: 0, // seconds, for trembling and tears
  strain: 0, // 0 to 1.2: how hard he is holding it in
  open: 0, // 0 to 1: laughing out loud
  beat: 0, // 0 to 1: this beat of the laugh
  talk: 0, // 0 to 1: how loud he is reading right now
  round: 0, // 0 to 1: lips made round, for "ho ho"
  look: [0, 0], // where he looks, -1 to 1 each way
  blink: 0, // 1 is shut
  soft: 0, // 1: glasses off, and sorry
  move: '', // the exercise he is leading: one of MOVES. Or 'ear': a hand behind his ear, listening
  lead: 0, // 0 to 1: how far his hands have come up to do it
  clap: 0, // 1 when the palms meet
};

// ---------- the Editor, in an 84 by 96 frame ----------
const INK = '#221c1b',
  SKIN = '#b9744a',
  SKIN_LIT = '#d99a6c',
  SKIN_DARK = '#935634',
  HAIR = '#c9c6c4',
  HAIR_LIT = '#eceae6',
  HAIR_DARK = '#8d8988';
export function editor(g, W, H, face) {
  const { t, strain: s, open: o, beat: b, talk, round, look, soft, move, lead, clap } = { ...REST, ...face };
  backdrop(g, 'wall', W, H, q => {
    q.scale(W / 84, H / 96);
    const wall = q.createRadialGradient(36, 34, 6, 42, 46, 68);
    wall.addColorStop(0, '#c9f3ea');
    wall.addColorStop(1, '#4fbdb3');
    q.fillStyle = wall;
    q.fillRect(0, 0, 84, 96);
  });
  g.setTransform(W / 84, 0, 0, H / 96, 0, 0);
  const puff = clamp(s * 1.15) * (1 - clamp(o * 2)),
    tremble = s * (1 - soft);
  g.translate(42 + tremble * 0.9 * Math.sin(t * 61) + look[0] * 0.8, 50 + tremble * 0.7 * Math.sin(t * 47 + 1) - b * 3.6 - o * 1.5 + soft * 2);

  // cardigan, shirt, and a bow tie that spins when he goes
  g.save();
  g.rotate(-o * 0.03);
  shape(g, 'M-47 60 C-43 41 -27 36 -10 31 L10 31 C27 36 43 41 47 60 Z', '#7d2447');
  shape(g, 'M-10 30 L-19 35 L-2 60 L2 60 L19 35 L10 30 Z', '#5d1734');
  shape(g, 'M-9.5 29 L-14 35 L0 54 L14 35 L9.5 29 Z', '#fff6e2');
  line(g, 'M-28 43 L-30 60 M28 43 L30 60', 1.2, '#5d1734');
  for (const y of [51, 57]) oval(g, 0, y, 1.3, 1.3, '#f3c14b');
  shape(g, 'M20 45 h9 v8 h-9 Z', '#641a3a');
  line(g, 'M23 41 L23.6 46 M26 40 L26.2 46', 1.7, '#f3c14b');
  g.translate(0, 36.5);
  g.rotate(Math.sin(t * 34) * 0.05 * s + (o > 0.1 ? t * 15 * o : 0));
  shape(g, 'M0 0 L-10 -5.2 Q-11.6 0 -10 5.2 Z M0 0 L10 -5.2 Q11.6 0 10 5.2 Z', '#f0a81c');
  oval(g, 0, 0, 2.7, 2.7, '#c97f0a');
  g.restore();

  g.rotate(-o * 0.13 + b * 0.05 + look[0] * 0.02 + soft * 0.05 + (move === 'ear' ? lead * 0.1 : 0));
  oval(g, 0, 27, 10.5, 9, SKIN_DARK);
  for (const m of [-1, 1]) {
    oval(g, m * 25.5, 1, 5.2, 8, SKIN);
    oval(g, m * 26, 1.5, 2.5, 4.6, SKIN_DARK);
  }

  // head, with cheeks that fill with air
  oval(g, 0, o * 2, 24 + puff * 1.5, 31 + o * 3.2, SKIN);
  for (const m of [-1, 1]) oval(g, m * 12, 15 + o * 2, 12.5, 12.5, SKIN);
  oval(g, -7, -10, 13, 11, SKIN_LIT);
  oval(g, -6, 5, 10, 10, SKIN_LIT);
  const red = clamp(s * 1.6 + o * 1.4 - 0.2);
  for (const m of [-1, 1]) {
    oval(
      g,
      m * (15 + puff * 5.5),
      13 + puff,
      7.5 + puff * 6.4,
      6.8 + puff * 5.6,
      `rgb(${mix(193, 230, red)},${mix(122, 92, red)},${mix(80, 66, red)})`,
    );
    if (puff > 0.2) oval(g, m * (16 + puff * 5) - 2, 10, 3 * puff, 2.2 * puff, '#ffcfb0');
  }
  if (s > 0.55 && o < 0.1) line(g, 'M19 -15 q2.4 -2.2 1 -5 q3 .6 3.6 -3.4', 1.2 * clamp((s - 0.55) * 4), SKIN_DARK); // a vein nobody has seen before

  // hair, combed back since 1974
  shape(
    g,
    'M-25.5 -1 C-31 -34 -14 -43 4 -41.5 C27 -40 31 -20 25.5 -1 C22.5 -4 21 -13 18 -20.5 C8 -25.5 -6 -24 -15 -17.5 C-19 -14 -21.5 -6 -25.5 -1 Z',
    HAIR,
  );
  shape(g, 'M-13 -19 C-10 -32 4 -39 21 -32 C8 -33 -3 -29 -8 -21 Z', HAIR_LIT);
  line(g, 'M-16 -20 C-13 -32 -5 -38 5 -39 M2 -23.6 C6 -31 14 -33 22 -28 M-22 -11 C-24 -20 -21 -29 -15 -33', 0.9, HAIR_DARK);

  // brows do most of the acting
  const up = o * 6 + s * 2.8 * (0.6 + 0.4 * Math.sin(t * 13)) - look[1] * 1.2,
    stern = (1 - soft) * (1 - o) * 1.6,
    lift = Math.max(0, talk - 0.45) * 2.4;
  for (const m of [-1, 1])
    line(
      g,
      `M${m * 18} ${-10 - up + stern * 0.2 + soft * 3 - (m < 0 ? lift : 0)} Q${m * 11.5} ${-14.2 - up - o * 2 - (m < 0 ? lift : 0)} ${m * 4.4} ${-9.4 - up * 0.5 + stern - o * 3 - soft * 3.6}`,
      4.3,
      '#5b5654',
    );

  // eyes
  const shut = clamp(Math.max(o * 1.5 + s * 0.72, soft * 0.42, face.blink || 0)),
    ex = look[0] * 2.4,
    ey = look[1] * 1.7;
  for (const m of [-1, 1]) {
    const x = m * 11;
    if (soft < 0.6) {
      g.fillStyle = 'rgba(255,255,255,.30)';
      g.beginPath();
      g.roundRect(x - 8.6, -7 + b, 17.2, 14, 3.4);
      g.fill();
    }
    if (shut > 0.8) {
      line(g, o > 0.2 || s > 0.8 ? `M${x - 5.2} 2 Q${x} -4.4 ${x + 5.2} 2` : `M${x - 5} .6 Q${x} 2.6 ${x + 5} .6`, 2.3, INK);
      continue;
    }
    oval(g, x, 0, 5.4, 4.8 * (1 - shut * 0.85), '#fff');
    oval(g, x + ex, ey * (1 - shut) + 0.3, 2.4, 2.8 * (1 - shut * 0.75), INK);
    oval(g, x + ex - 0.8, ey * (1 - shut) - 0.7, 0.75, 0.75 * (1 - shut), '#fff');
    line(g, `M${x - 6} ${-2 + shut * 2.4} Q${x} ${-6 + shut * 5} ${x + 6} ${-2 + shut * 2.4}`, 1.9, INK);
    if (s < 0.3 || soft) line(g, `M${x - 4} 6.4 Q${x} 7.8 ${x + 4} 6.4`, 0.8, SKIN_DARK);
  }
  // glasses: thick, square, and off when he is sorry
  if (soft < 0.6) {
    const y = b * 1.6 + s * 0.5 * Math.sin(t * 39);
    g.strokeStyle = INK;
    g.lineWidth = 2.5;
    g.lineJoin = 'round';
    for (const m of [-1, 1]) {
      g.beginPath();
      g.roundRect(m * 11 - 8.6, -7 + y, 17.2, 14, 3.4);
      g.stroke();
      line(g, `M${m * 19.6} ${-2.4 + y} L${m * 25.6} -3.4`, 2, INK);
    }
    line(g, `M-2.6 ${-1.6 + y} Q0 ${-3.6 + y} 2.6 ${-1.6 + y}`, 2.4, INK);
    line(g, `M-16.6 ${3 + y} L-11 ${-4.6 + y} M7.4 ${2 + y} L11.4 ${-3.6 + y}`, 1, 'rgba(255,255,255,.55)');
  }
  oval(g, 0, 9, 5, 5.2, SKIN_DARK);
  oval(g, -0.6, 7.6, 4.2, 4.6, SKIN);
  oval(g, -1.4, 6, 1.9, 1.9, SKIN_LIT);

  // mouth under a moustache with a will of its own
  const wide = Math.max(o, talk * 0.36 * (1 - round), round * 0.55);
  if (wide > 0.05) {
    const w = round > 0.05 ? mix(8, 4.6, round) : 8 + o * 5.4,
      h = 10.8 * wide,
      y = 22 + o * 2.6;
    oval(g, 0, y + h * 0.2, w, h, '#5d0d18');
    if (o > 0.15) {
      g.save();
      g.beginPath();
      g.ellipse(0, y + h * 0.2, w, h, 0, 0, 7);
      g.clip();
      g.fillStyle = '#fffdf4';
      g.fillRect(-w, y - h * 0.95, w * 2, h * 0.62);
      g.restore();
    }
    oval(g, 0, y + h * 0.82, w * 0.55, h * 0.32, '#ef7480');
  } else {
    let d = '';
    for (let i = -8; i <= 8; i++)
      d += `${i > -8 ? 'L' : 'M'}${i * (1 - puff * 0.4)} ${23 - soft * Math.cos(i / 5) * 1.6 + Math.sin(i * 1.3 + t * 34) * s * 1.7}`;
    line(g, d, 2.2, '#5a2418');
  }
  const z = Math.sin(t * 53) * s * 1.9 + b * 2,
    corner = 18.6 - o * 4 + soft * 2;
  shape(
    g,
    `M0 13 C-6 9.6 -15 10.4 -21.5 ${corner - z} C-16 ${21.6 - o * 2} -7 ${21.4 - o * 3} 0 ${18.4 - o} C7 ${21.4 - o * 3} 16 ${21.6 - o * 2} 21.5 ${corner + z} C15 10.4 6 9.6 0 13 Z`,
    HAIR_LIT,
  );
  line(
    g,
    `M-2 14.6 C-7 13 -13 14 -17.6 ${corner - z - 0.6} M2 14.6 C7 13 13 14 17.6 ${corner + z - 0.6} M-3 17 C-8 16.4 -11 17.4 -14 19 M3 17 C8 16.4 11 17.4 14 19`,
    0.8,
    HAIR_DARK,
  );

  if (o > 0.45)
    for (const m of [-1, 1])
      for (const p of [0, 0.5]) {
        const a = (t * 1.5 + p + (m > 0 ? 0.25 : 0)) % 1;
        oval(g, m * (20 + a * 5), 3 + a * 22, 2 * (1 - a * 0.4), 2.9 * (1 - a * 0.4), '#3aa8f0');
      }
  if (s > 0.45 && o < 0.1) {
    const a = (t * 0.8) % 1;
    oval(g, 21, -20 + a * 14, 1.8, 2.7, '#3aa8f0');
  }
  if (soft > 0.6) {
    // glasses in his hand
    g.save();
    g.translate(17, 38);
    g.rotate(-0.35);
    g.strokeStyle = INK;
    g.lineWidth = 2.2;
    for (const m of [-1, 1]) {
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.beginPath();
      g.roundRect(m * 8 - 6.6, -5, 13.2, 10, 3);
      g.fill();
      g.stroke();
    }
    line(g, 'M-1.4 -1 Q0 -2.4 1.4 -1', 2, INK);
    g.restore();
    shape(g, 'M27 60 C24 50 20 45 21 40 C22 36 27 37 28 41 C33 42 38 48 38 60 Z', SKIN);
    line(g, 'M23 42 Q26 44 27 48 M27 41 Q30 43 31 47', 1, SKIN_DARK);
  }
  if (lead > 0.01) leading(g, move, lead, clap, t, b);
}
// His hands, showing the club what to do. They come up from below the frame.
function leading(g, move, lead, clap, t, b) {
  const down = (1 - lead) * 60,
    sleeve = '#7d2447',
    cuff = '#fff6e2';
  const hand = (x, y, turn, side, open, arm = 26) => {
    // a palm with four fingers and a thumb, at the end of a sleeve
    g.save();
    g.translate(x, y + down);
    g.rotate(turn);
    line(g, `M0 ${arm} L0 9`, 13, sleeve);
    line(g, 'M0 10 L0 8.6', 12, cuff);
    for (const [wider, tone] of [
      [1.5, SKIN_DARK],
      [0, SKIN],
    ]) {
      oval(g, 0, 0, 6.6 + wider / 2, 7.6 + wider / 2, tone);
      for (const f of [-1.5, -0.5, 0.5, 1.5]) line(g, `M${f * 2.9} -3 L${f * (open ? 4.9 : 3.1)} ${-13.5 + Math.abs(f) * 1.6}`, 3.5 + wider, tone);
      line(g, `M${-side * 4.6} 1 L${-side * (open ? 11 : 8)} ${-4.6}`, 3.6 + wider, tone);
    }
    line(g, 'M-3.6 1.6 Q0 4 3.8 1', 0.9, SKIN_DARK);
    g.restore();
  };
  if (move === 'clap') for (const m of [-1, 1]) hand(m * (4.6 + 18 * (1 - clap)), 42 - 5 * (1 - clap), m * (0.1 + 0.42 * (1 - clap)), m, clap < 0.5);
  if (move === 'sky')
    for (const m of [-1, 1])
      hand(m * (33 + 2 * Math.sin(t * 5 + m)), -17 + 3 * Math.cos(t * 6 + m) - b * 3, m * (0.16 + 0.14 * Math.sin(t * 5)), m, true, 84);
  if (move === 'phone') {
    g.save();
    g.translate(27.5, 4 + down + b * 1.5);
    g.rotate(0.12);
    g.fillStyle = INK;
    g.beginPath();
    g.roundRect(-4.6, -12, 9.2, 23, 2.6);
    g.fill();
    g.restore();
    line(g, `M47 ${58 + down} L34 ${17 + down}`, 13, sleeve);
    oval(g, 32, 8 + down + b * 1.5, 6.8, 8, SKIN, 0.3);
    for (const f of [0, 1, 2, 3]) line(g, `M33 ${3 + f * 4.4 + down + b * 1.5} L24.6 ${2 + f * 4.4 + down + b * 1.5}`, 3.4, SKIN);
  }
  if (move === 'ear') {
    // the palm sits behind the ear, so the ear is drawn once more on top of it
    line(g, `M46 ${60 + down} L36 ${17 + down}`, 13.5, sleeve);
    line(g, `M36.6 ${19 + down} L35.7 ${15.6 + down}`, 12.4, cuff);
    for (const [wider, tone] of [
      [1.5, SKIN_DARK],
      [0, SKIN],
    ]) {
      oval(g, 32.6, 5 + down, 6.6 + wider / 2, 9 + wider / 2, tone, -0.2);
      for (const [x, y] of [
        [24.6, -11.6],
        [28.6, -13.8],
        [32.6, -13],
        [36, -9.6],
      ])
        line(g, `M${31.6 + (x - 30) * 0.6} ${1 + down} Q${x + 4.4} ${y + 6 + down} ${x} ${y + down}`, 3.7 + wider, tone); // curved, to catch every word
    }
    oval(g, 25.5, 1, 5.2, 8, SKIN);
    oval(g, 26, 1.5, 2.5, 4.6, SKIN_DARK);
  }
  if (move === 'belly') for (const m of [-1, 1]) hand(m * 9, 43 - b * 4, m * -1.05, m, false);
}

// ---------- the club, in a 362 by 104 frame. Stiff as an old staff photograph until it catches them ----------
const PEOPLE = [
  // x, feet, size, skin, hair, hair colour, clothes, extras: b bindi, g glasses, m moustache
  [40, 104, 0.92, '#8f5530', 'short', '#1d1412', '#f4f4ee', 'm'],
  [97, 101, 0.9, '#d39a6b', 'long', '#241512', '#e2443b', 'bg'],
  [153, 102, 0.94, '#9c5d36', 'turban', '#f07b1d', '#2f5fd0', 'mb'],
  [209, 101, 0.9, '#c98a5b', 'grey', '#ececec', '#ef6fae', 'gb'],
  [265, 102, 0.92, '#7d4828', 'curly', '#1d1412', '#f6c026', ''],
  [322, 102, 0.92, '#a9683f', 'bald', '#d8d8d8', '#e9e4d2', 'gm'],
  [16, 133, 1.16, '#b87345', 'cap', '#5a3a86', '#8e6cc4', ''],
  [69, 135, 1.18, '#c98a5b', 'bun', '#2a1a16', '#f0538f', 'b'],
  [125, 136, 1.18, '#8f5530', 'grey', '#f3f3f3', '#4b7be5', 'gm'],
  [181, 135, 1.2, '#d39a6b', 'scarf', '#17938c', '#17938c', ''],
  [237, 136, 1.18, '#b87345', 'curly', '#241512', '#f59a1c', 'g'],
  [293, 135, 1.18, '#9c5d36', 'long', '#1d1412', '#8a53c9', 'b'],
  [347, 136, 1.18, '#b87345', 'bun', '#efefef', '#e8463c', 'gb'],
];
export const CLUB = PEOPLE.map(([x, y, size]) => ({ x, y, size }));
export const MOVES = ['clap', 'sky', 'phone', 'belly']; // what the club does in its one minute

// Where a hand goes for each move, measured from between the feet. side: -1 or 1, clap: 1 when the palms meet.
const HAND = {
  rest: side => [side * 15, -11],
  up: (side, t, i) => [side * (19 + 2.4 * Math.sin(t * 9 + i * 1.7 + side)), -61 + 2 * Math.cos(t * 9 + i)],
  clap: (side, t, i, clap) => [side * (1.6 + 13 * (1 - clap)), -30 - 5 * (1 - clap)],
  sky: (side, t, i, clap) => [side * (12 + 8 * Math.sin(t * 5 + i * 0.4)), -66 + 5 * clap],
  phone: (side, t, i) => (side > 0 ? [13, -54] : [-6 + Math.sin(t * 11 + i), -19]),
  belly: (side, t, i, clap) => [side * 6.4, -17 - 3 * clap],
};
function arm(g, side, [hx, hy], sleeve, skin, hand) {
  const sx = side * 11,
    sy = -33,
    dx = hx - sx,
    dy = hy - sy,
    d = Math.max(0.01, Math.hypot(dx, dy)),
    reach = 12.6,
    off = Math.sqrt(Math.max(0, reach * reach - (d * d) / 4)) * side,
    ex = sx + dx / 2 + ((dy < 0 ? -dy : dy) / d) * off,
    ey = sy + dy / 2 + (((dy < 0 ? 1 : -1) * dx) / d) * off * side;
  stroke(g, 6.8, sleeve, sx, sy, ex, ey, hx, hy);
  const a = Math.atan2(hy - ey, hx - ex),
    px = hx + Math.cos(a) * 3.4,
    py = hy + Math.sin(a) * 3.4;
  oval(g, px, py, 4, 4.4, skin);
  if (hand === 'open') for (const f of [-0.5, 0, 0.5]) stroke(g, 1.8, skin, px, py, px + Math.cos(a + f) * 7.4, py + Math.sin(a + f) * 7.4);
  if (hand === 'phone') {
    g.save();
    g.translate(px, py - 3);
    g.rotate(0.3);
    g.fillStyle = '#17161a';
    g.beginPath();
    g.roundRect(-2.6, -6, 5.2, 12, 1.4);
    g.fill();
    g.restore();
  }
}
function person(g, [x, y, size, skin, hair, hue, cloth, extra], i, { open: o, beat: b, strain: s, t, move, clap }) {
  const live = clamp(o * 1.4),
    shiver = Math.sin(t * 40 + i * 2.1) * s * 0.5,
    ink = '#1d1210',
    to = HAND[move] || HAND.up;
  g.save();
  g.translate(x + shiver, y - b * 5 * size);
  g.scale(size, size);
  g.rotate(o ? Math.sin(t * 5 + i) * 0.07 : 0);
  const arms = () => {
    for (const side of [-1, 1]) {
      const a = HAND.rest(side),
        c = to(side, t, i, clap);
      arm(
        g,
        side,
        [mix(a[0], c[0], live), mix(a[1], c[1], live)],
        cloth,
        skin,
        live > 0.5 && (to === HAND.up || to === HAND.sky) ? 'open' : live > 0.5 && move === 'phone' && side > 0 ? 'phone' : '',
      );
    }
  };
  const front = move === 'clap' || move === 'belly';
  if (!front) arms();
  shape(g, 'M-17 12 C-18 -22 -17 -38 -5 -39 L5 -39 C17 -38 18 -22 17 12 Z', cloth);
  oval(g, 0, -40, 4.6, 5, skin);
  if (front) arms();
  g.translate(0, -54);
  g.rotate(-o * 0.16 * (i % 2 ? 1 : -1) + b * 0.05);
  if (hair === 'long') oval(g, 0, 2, 15.5, 18, hue);
  if (hair === 'bun') oval(g, 6, -15, 6.5, 6, hue);
  if (hair === 'curly')
    for (let k = 0; k < 7; k++) {
      const a = Math.PI * (1 + k / 6);
      oval(g, Math.cos(a) * 11.5, -2 + Math.sin(a) * 11.5, 5.6, 5.6, hue);
    }
  oval(g, 0, 0, 11.6, 14 + o * 1.4, skin);
  for (const m of [-1, 1]) oval(g, m * 11.6, 1, 2.2, 3.4, skin);
  if (/short|grey|long|bun/.test(hair)) shape(g, 'M-12 0 C-14 -18 14 -18 12 0 C10 -8 4 -9 0 -8.6 C-4 -9 -10 -8 -12 0 Z', hue);
  if (hair === 'bald') for (const m of [-1, 1]) oval(g, m * 11, -2, 2.6, 5, hue);
  if (hair === 'turban') {
    shape(g, 'M-13.5 -3 C-17 -22 17 -22 13.5 -3 C8 -9 -8 -9 -13.5 -3 Z', hue);
    line(g, 'M-12 -7 Q0 -20 12 -9 M-10 -12 Q2 -20 11 -13', 1.3, 'rgba(0,0,0,.28)');
  }
  if (hair === 'cap' || hair === 'scarf') {
    const cap = hair === 'cap';
    g.fillStyle = hue;
    g.beginPath();
    g.ellipse(0, cap ? -1 : 1, 14.2, 16.8, 0, 0, 7);
    g.moveTo(9, 2);
    g.ellipse(0, 1.8, 9, 11, 0, 0, 7, true);
    g.fill('evenodd');
    if (cap) oval(g, 0, -18, 3.4, 3.4, '#fff');
  }
  const shut = o > 0.3 || s > 0.8;
  for (const m of [-4.4, 4.4]) shut ? line(g, `M${m - 2.4} .4 Q${m} -2.6 ${m + 2.4} .4`, 1.5, ink) : oval(g, m, -0.6, 1.3, 1.6, ink);
  if (o > 0.2 || s > 0.5) for (const m of [-7, 7]) oval(g, m, 4.6, 2.8, 2.2, '#ec6a50');
  for (const m of [-1, 1]) stroke(g, 1.5, ink, m * 6.6, -4.6 - o * 2.4, m * 2.4, -4.4 - o * 2.4);
  if (extra.includes('g')) {
    g.strokeStyle = ink;
    g.lineWidth = 1.1;
    for (const m of [-4.4, 4.4]) {
      g.beginPath();
      g.arc(m, -0.4, 3.7, 0, 7);
      g.stroke();
    }
    line(g, 'M-.8 -.4 L.8 -.4', 1.1, ink);
  }
  if (extra.includes('b')) oval(g, 0, -6, 1.5, 1.5, '#d8142a');
  if (o > 0.08) {
    oval(g, 0, 7.4 + o, 5.2, 4.6 * o + 0.6, '#6d0f1b');
    g.fillStyle = '#fff';
    g.fillRect(-3.8, 4.6 + o, 7.6, 1.7 * o);
  } else stroke(g, 1.5, '#5a2418', -3.6, 7.4 + shiver, 3.6, 7.4 - shiver);
  if (extra.includes('m'))
    shape(g, `M0 3.2 Q-5 2.2 -7 ${6 - o * 1.4} Q-3 6 0 5 Q3 6 7 ${6 - o * 1.4} Q5 2.2 0 3.2 Z`, /grey|bald/.test(hair) ? '#e6e6e6' : ink);
  g.restore();
}
// face: { t, strain, move, clap, of(i) -> { open, beat } }
export function club(g, W, H, face) {
  backdrop(g, 'park', W, H, q => {
    q.scale(W / 362, H / 104);
    const sky = q.createLinearGradient(0, 0, 0, 90);
    sky.addColorStop(0, '#ffe9b8');
    sky.addColorStop(1, '#ffc98a');
    q.fillStyle = sky;
    q.fillRect(0, 0, 362, 104);
    oval(q, 181, 66, 42, 42, '#fff6dc');
    for (const [x, y, r] of [
      [12, 40, 26],
      [44, 48, 20],
      [318, 44, 22],
      [350, 36, 28],
      [90, 56, 15],
      [276, 56, 15],
    ])
      oval(q, x, y, r, r, '#5fb06a');
    q.fillStyle = '#93cf7c';
    q.fillRect(0, 74, 362, 40);
  });
  g.setTransform(W / 362, 0, 0, H / 104, 0, 0);
  PEOPLE.forEach((p, i) => person(g, p, i, { ...face, ...face.of(i) }));
}
