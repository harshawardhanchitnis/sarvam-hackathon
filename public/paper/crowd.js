// The morning laughing club as lists of soft domes, for engrave.js. Stiff as an old staff photograph until it catches them.
import { SKIN, HAIR, WHISKER, WOOL, LINEN, BLACK, HAND, LEAF, SHADE, BLUSH, SILK } from './head.js';
export const FIELD = { w: 362, h: 104, fine: 0.68, screen: 0.86 }; // its lines are cut wider apart in its own units, so on paper they match his

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  mix = (a, b, k) => a + (b - a) * k;
// Yellow, red and blue ink, as many as a matchbox printer would pay for
const DYE = {
  white: [0, 0, 0],
  red: [1, 1, 0],
  blue: [0, 0, 1],
  pink: [0, 0.62, 0],
  yellow: [1, 0, 0],
  cream: [0.34, 0.1, 0],
  lilac: [0, 0.42, 0.42],
  hot: [0, 1, 0],
  steel: [0, 0.1, 0.6],
  teal: [0.35, 0, 1],
  orange: [1, 0.55, 0],
  violet: [0, 0.7, 0.8],
  green: [1, 0, 1],
};
// x and y between the feet, size, skin (0 light to 1 dark), hair, its lightness, clothes, extras: b bindi, g glasses, m moustache
const PEOPLE = [
  [40, 104, 0.92, 0.75, 'short', 0.2, 'white', 'm'],
  [97, 101, 0.9, 0.1, 'long', 0.2, 'red', 'bg'],
  [153, 102, 0.94, 0.6, 'turban', 'orange', 'blue', 'm'],
  [209, 101, 0.9, 0.2, 'grey', 1, 'pink', 'gb'],
  [265, 102, 0.92, 0.9, 'curly', 0.2, 'yellow', ''],
  [322, 102, 0.92, 0.5, 'bald', 1, 'cream', 'gm'],
  [16, 133, 1.16, 0.4, 'cap', 'violet', 'lilac', ''],
  [69, 135, 1.18, 0.2, 'bun', 0.2, 'hot', 'b'],
  [125, 136, 1.18, 0.75, 'grey', 1, 'steel', 'gm'],
  [181, 135, 1.2, 0.1, 'scarf', 'teal', 'teal', ''],
  [237, 136, 1.18, 0.4, 'curly', 0.2, 'orange', 'g'],
  [293, 135, 1.18, 0.6, 'long', 0.2, 'violet', 'b'],
  [347, 136, 1.18, 0.4, 'bun', 1, 'red', 'gb'],
];
export const CLUB = PEOPLE.map(([x, y, size]) => ({ x, y, size }));
export const MOVES = ['clap', 'sky', 'phone', 'belly']; // what the club does in its one minute

// Where a hand goes for each move, measured from between the feet. side: -1 or 1, clap: 1 when the palms meet.
const TO = {
  rest: side => [side * 15, -11],
  up: (side, t, i) => [side * (19 + 2.4 * Math.sin(t * 9 + i * 1.7 + side)), -61 + 2 * Math.cos(t * 9 + i)],
  clap: (side, t, i, clap) => [side * (1.6 + 13 * (1 - clap)), -30 - 5 * (1 - clap)],
  sky: (side, t, i, clap) => [side * (12 + 8 * Math.sin(t * 5 + i * 0.4)), -66 + 5 * clap],
  phone: (side, t, i) => (side > 0 ? [13, -54] : [-6 + Math.sin(t * 11 + i), -19]),
  belly: (side, t, i, clap) => [side * 6.4, -17 - 3 * clap],
};
const low = (side, t, i) => [side * (22 + 2 * Math.sin(t * 9 + i * 1.7 + side)), -43 + 2 * Math.cos(t * 9 + i)];
const TREES = [
  [12, 40, 26],
  [44, 50, 19],
  [318, 46, 21],
  [350, 36, 27],
  [90, 60, 14],
  [276, 60, 14],
].flatMap(([x, y, r], n) =>
  [
    [0, 0, 1],
    [-0.55, 0.2, 0.62],
    [0.55, 0.15, 0.66],
    [-0.25, -0.5, 0.6],
    [0.35, -0.45, 0.58],
    [0, 0.5, 0.7],
  ].map(([dx, dy, k], j) => ({
    x: x + dx * r,
    y: y + dy * r,
    rx: r * k,
    ry: r * k * 0.86,
    turn: n + j * 1.3,
    z: j * 1.5,
    rz: r * k * 0.7,
    of: LEAF,
    ink: DYE.green,
    tone: 1,
  })),
);

function person([px, py, size, dark, hair, hue, cloth, extra], i, { open: o, beat: b, strain: s, t, move, clap }) {
  const out = [],
    live = clamp(o * 1.4),
    shiver = Math.sin(t * 40 + i * 2.1) * s * 0.5,
    sway = o ? Math.sin(t * 5 + i) * 0.07 : 0,
    feet = [px + shiver, py - b * 5 * size],
    wear = { of: WOOL, ink: DYE[cloth], tone: /white|cream|yellow|pink/.test(cloth) ? 2.1 : 1.35 },
    skin = { ink: [1, mix(0.14, 0.52, dark), dark > 0.7 ? 0.14 : 0], tone: mix(1.04, 0.7, dark) };
  const put = (d, a, [ox, oy]) => {
    const c = Math.cos(a),
      n = Math.sin(a);
    out.push({
      ...d,
      x: ox + (d.x * c - d.y * n) * size,
      y: oy + (d.x * n + d.y * c) * size,
      rx: d.rx * size,
      ry: d.ry * size,
      z: d.z * size,
      rz: d.of > 29 ? d.rz : d.rz * size,
      turn: (d.turn || 0) + a,
    });
  };
  const body = d => put(d, sway, feet);
  // arms bend at the elbow
  const reach = 13;
  const arm = (side, [hx, hy], front) => {
    const sx = side * 11,
      sy = -33,
      dx = hx - sx,
      dy = hy - sy,
      d = Math.max(0.01, Math.hypot(dx, dy)),
      off = Math.sqrt(Math.max(0, reach * reach - (d * d) / 4)) * side,
      ex = sx + dx / 2 + ((dy < 0 ? -dy : dy) / d) * off,
      ey = sy + dy / 2 + (((dy < 0 ? 1 : -1) * dx) / d) * off * side,
      z = front ? 12 : -12;
    for (const [ax, ay, bx, by, w, lift] of [
      [sx, sy, ex, ey, 4.4, 0],
      [ex, ey, hx, hy, 3.6, 2],
    ])
      body({
        x: (ax + bx) / 2,
        y: (ay + by) / 2,
        rx: Math.hypot(bx - ax, by - ay) / 2 + w * 0.8,
        ry: w,
        turn: Math.atan2(by - ay, bx - ax),
        z: z + lift,
        rz: w,
        ...wear,
      });
    const a = Math.atan2(hy - ey, hx - ex),
      qx = hx + Math.cos(a) * 3.6,
      qy = hy + Math.sin(a) * 3.6;
    body({ x: qx, y: qy, rx: 4.6, ry: 4, turn: a, z: z + 5, rz: 4, of: HAND, ...skin });
    if (live > 0.5 && !front)
      for (const f of [-0.55, -0.1, 0.35])
        body({ x: qx + Math.cos(a + f) * 5.6, y: qy + Math.sin(a + f) * 5.6, rx: 3.6, ry: 1.25, turn: a + f, z: z + 6, rz: 2, of: HAND, ...skin });
    if (live > 0.5 && move === 'phone' && side > 0) body({ x: qx, y: qy - 3, rx: 6.4, ry: 2.6, turn: 1.85, z: z + 12, rz: 3, of: BLACK });
  };
  const to = size > 1 && move === 'up' ? low : TO[move] || TO.up, // the front row keeps its hands out of the faces behind
    front = move === 'clap' || move === 'belly';
  for (const side of [-1, 1]) {
    const a = TO.rest(side),
      c = to(side, t, i, clap);
    arm(side, [mix(a[0], c[0], live), mix(a[1], c[1], live)], front && live > 0.2);
  }
  body({ x: 0, y: -10, rx: 17.4, ry: 27, z: -8, rz: 14, ...wear });
  for (const m of [-1, 1]) body({ x: m * 8.6, y: -31, rx: 9.4, ry: 6.4, turn: m * 0.42, z: -4, rz: 9, ...wear });
  if (/red|hot|violet|orange/.test(cloth) && /long|bun/.test(hair))
    body({ x: 1, y: -22, rx: 17, ry: 4.6, turn: 0.72, bend: 0.12, z: 1, rz: 8, of: WOOL, ink: cloth === 'red' ? DYE.yellow : DYE.white, tone: 2 }); // the end of a sari
  else if (cloth !== 'teal' && cloth !== 'lilac')
    for (const m of [-1, 1]) body({ x: m * 3.4, y: -35, rx: 4.4, ry: 2, turn: m * 0.7, z: 6, rz: 3, of: LINEN, ink: DYE.white });

  // the head leans when they laugh
  const lean = sway - o * 0.16 * (i % 2 ? 1 : -1) + b * 0.05,
    at = [feet[0] - Math.sin(sway) * -54 * size, feet[1] - 54 * size],
    head = d => put(d, lean, at),
    full = clamp(s * 1.1) * (1 - clamp(o * 2)),
    jaw = o * 2;
  body({ x: 0, y: -40, rx: 4.8, ry: 6, z: -4, rz: 6, of: SKIN, melt: 2, ...skin });
  body({ x: 0.8, y: -39.5, rx: 6.4, ry: 3.4, z: 0, rz: 0.7, of: SHADE });
  head({ x: 0, y: -2, rx: 11.2, ry: 12, z: 0, rz: 10, of: SKIN, melt: 2, ...skin });
  head({ x: 0, y: 5 + jaw * 0.5, rx: 9.7, ry: 9.6 + jaw * 0.4, z: 0, rz: 9.4, of: SKIN, melt: 2.4, ...skin });
  for (const m of [-1, 1]) {
    head({
      x: m * (5.8 + full * 2),
      y: 4.4 - o * 0.8,
      rx: 4.4 + full * 2,
      ry: 3.9 + full * 1.8,
      z: 5,
      rz: 5.4 + full * 2,
      of: SKIN,
      melt: 1.6,
      ...skin,
    });
    head({ x: m * 11.4, y: 1, rx: 2.3, ry: 3.6, z: -4, rz: 3, of: SKIN, melt: 0.6, ...skin });
    if (o > 0.2 || s > 0.5) head({ x: m * 6.6, y: 4.4, rx: 3.6, ry: 3, z: 0, rz: Math.max(o, s) * 0.95, of: BLUSH });
  }
  head({ x: 0, y: 2.2, rx: 2.2, ry: 3.4, z: 8, rz: 5, of: SKIN, melt: 0.9, ...skin });

  const locks = { of: HAIR, tone: hue, ink: hue > 0.5 ? DYE.white : [0, 0, 0.3] };
  if (hair === 'long') head({ x: 0, y: 4, rx: 15.4, ry: 18.6, z: -14, rz: 10, ...locks });
  if (hair === 'bun') head({ x: 6.4, y: -15, rx: 6.8, ry: 6, turn: 0.5, z: -9, rz: 7, ...locks });
  if (/long|bun/.test(hair))
    for (const m of [-1, 1]) head({ x: m * 5.9, y: -10.2, rx: 7.8, ry: 4.6, turn: m * 0.42, bend: -0.16, z: 5.5, rz: 5, ...locks });
  if (/short|grey/.test(hair)) {
    head({ x: 0.6, y: -11.4, rx: 11.6, ry: 5.8, turn: -0.06, bend: -0.2, z: 5, rz: 6, ...locks });
    for (const m of [-1, 1]) head({ x: m * 10.6, y: -5, rx: 5, ry: 2.2, turn: 1.5, z: 4, rz: 4, ...locks });
  }
  if (hair === 'curly')
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * (0.93 + k * 0.1425);
      head({ x: Math.cos(a) * 11.4, y: -3.4 + Math.sin(a) * 10.6, rx: 5.1, ry: 4.4, turn: a + 1.2, z: 3 + (k % 2), rz: 5, ...locks });
    }
  if (hair === 'bald') for (const m of [-1, 1]) head({ x: m * 11, y: -2.4, rx: 5.2, ry: 2.8, turn: 1.45, z: 0, rz: 4, ...locks });
  if (hair === 'turban')
    for (const [y, rx, ry, a, z] of [
      [-17, 9.4, 4.2, 0.1, 2],
      [-13.6, 12.6, 4.6, -0.2, 4],
      [-10, 13.8, 4.6, 0.17, 6],
      [-7, 13.2, 3.4, -0.1, 7],
    ])
      head({ x: 0, y, rx, ry, turn: a, bend: -0.16, z, rz: 6, of: SILK, ink: DYE[hue], tone: 1.05 });
  if (hair === 'cap' || hair === 'scarf') {
    const knit = { of: hair === 'cap' ? WOOL : SILK, ink: DYE[hue], tone: hair === 'cap' ? 1.3 : 1 };
    head({ x: 0, y: 0, rx: 14.6, ry: 17, z: -8, rz: 9, ...knit });
    head({ x: 0, y: -12.6, rx: 12.6, ry: 5.4, bend: -0.22, z: 6, rz: 6, ...knit });
    head({ x: 0, y: 15, rx: 11, ry: 4.6, bend: 0.16, z: 3, rz: 5, ...knit });
    if (hair === 'cap') head({ x: 0, y: -19, rx: 3.8, ry: 3.8, z: 8, rz: 4, of: WHISKER });
    else body({ x: 0, y: -32, rx: 14, ry: 8, bend: 0.1, z: 2, rz: 6, ...knit });
  }
  if (extra.includes('m')) {
    const old = /grey|bald/.test(hair);
    for (const m of [-1, 1])
      head({
        x: m * 3.6,
        y: 5.2 - o * 0.7,
        rx: 4.4,
        ry: 1.8,
        turn: m > 0 ? 0.3 - o * 0.4 : Math.PI - 0.3 + o * 0.4,
        bend: m * 0.12,
        taper: 0.5,
        z: 11,
        rz: 3,
        of: old ? WHISKER : HAIR,
        tone: old ? 1 : 0.2,
        ink: [0, 0, 0],
      });
  }
  const joy = o > 0.25 || s > 0.85 ? 1 : 0;
  return {
    domes: out,
    size,
    box: [px - 30 * size, py - 82 * size, 60 * size, 90 * size],
    head: [Math.cos(lean), Math.sin(lean), ...at],
    eye: [joy ? 0 : 1 - s * 0.3, 1, 0.3 * Math.sin(i * 2.4), 0.3],
    mouth: o > 0.08 ? [5.4, 4.4 * o + 0.8, 8.4 + o * 1.6, o] : [0, 0, 0, shiver * 0.12],
    mood: [extra.includes('g') ? 1 : 0, joy, o, extra.includes('b') ? 1 : 0],
  };
}

// The same people one at a time, each standing in a cell of their own, for when they jump out of the photograph
export const CREW = { cols: 7, rows: 2, w: 76, h: 110, size: 1.18 };
export function crew(look, who) {
  const domes = [],
    people = [];
  for (const i of who) {
    const [, , , ...rest] = PEOPLE[i],
      x = ((i % CREW.cols) + 0.5) * CREW.w,
      y = (Math.floor(i / CREW.cols) + 1) * CREW.h - 2 - 8 * CREW.size,
      one = person([x, y, CREW.size, ...rest], i, { t: 0, strain: 0, move: 'up', clap: 0.5, ...look, ...look.of(i) });
    people.push({ ...one, from: domes.length, to: domes.length + one.domes.length });
    domes.push(...one.domes);
  }
  return { domes, people };
}

export function crowd(look) {
  const domes = [...TREES],
    people = [
      {
        park: true,
        box: [0, 0, FIELD.w, FIELD.h],
        from: 0,
        to: TREES.length,
        head: [1, 0, 0, 0],
        eye: [0, 0, 0, 0],
        mouth: [0, 0, 0, 0],
        mood: [-1, 0, 0, 0],
      },
    ]; // the park at sunrise comes first
  PEOPLE.forEach((q, i) => {
    if (look.away?.includes(i)) return; // out of the picture, and on the page
    const one = person(q, i, { t: 0, strain: 0, move: 'up', clap: 0.5, ...look, ...look.of(i) });
    people.push({ ...one, from: domes.length, to: domes.length + one.domes.length });
    domes.push(...one.domes);
  });
  return { domes, people };
}
