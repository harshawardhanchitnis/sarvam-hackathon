// The Editor's head as a list of soft domes, for engrave.js. Lengths are in the drawing's own units: 84 across, 96 down.
// A dome: x, y its middle; rx, ry its size; turn; bend (ends up when above 0); taper (thinner towards its own right);
// z how high it stands, rz how far it bulges; of what it is made; melt how softly it joins the rest of the skin, or how light other stuff is.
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
  puff: null, // how full his cheeks are, left and right. null: as full as the strain makes them
  corner: [0, 0], // 0 to 1: a corner of the moustache that is getting away from him, left and right
  gulp: 0, // 0 to 1: a swallow
  brows: [0, 0], // how far each brow is up
  squint: 0, // 0 to 1
  tilt: 0, // of the head
  move: '',
  lead: 0,
  clap: 0,
};
export const SKIN = 1,
  HAIR = 2,
  WHISKER = 3,
  WOOL = 4,
  LINEN = 5,
  SILK = 6,
  BLACK = 7,
  BROW = 9,
  WATER = 13,
  HAND = 14,
  LEAF = 15,
  SHADE = 30,
  BLUSH = 31;
// How much yellow, red and blue ink each stuff takes before it is shaded
const INK = { [SKIN]: [1, 0.2, 0], [HAND]: [1, 0.2, 0], [WOOL]: [0, 1, 0.1], [SILK]: [1, 0.12, 0], [BROW]: [0, 0, 0.55], [WATER]: [0, 0, 0.75] };
export const inked = d => ({ ink: INK[d.of], tone: d.of === SKIN ? 1 : (d.melt ?? 1), ...d });
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  mix = (a, b, k) => a + (b - a) * k;

export function forms(f) {
  const { t, strain: s, open: o, beat: b, talk, round, look, blink, soft, corner, gulp, brows, squint, lead } = f,
    full = f.puff || [0, 0].map(() => clamp(s * 1.15) * (1 - clamp(o * 2))),
    shake = s * (1 - soft) * (1 - o),
    out = [];
  const cx = 42 + shake * 0.8 * Math.sin(t * 61) + look[0] * 0.8,
    cy = 48.5 + shake * 0.6 * Math.sin(t * 47 + 1) - b * 3.2 - o * 1.5 + soft * 2,
    turn = f.tilt - o * 0.12 + b * 0.05 + look[0] * 0.02 + soft * 0.05,
    co = Math.cos(turn),
    si = Math.sin(turn);
  const head = d => out.push({ ...inked(d), x: cx + d.x * co - d.y * si, y: cy + d.x * si + d.y * co, turn: (d.turn || 0) + turn }),
    body = d => out.push({ ...inked(d), x: 42 + (cx - 42) * 0.35 + d.x, y: 50 + (cy - 48.5) * 0.3 + d.y }),
    both = (put, d) => {
      put(d);
      put({ ...d, x: -d.x, turn: Math.PI - (d.turn || 0), bend: -(d.bend || 0) });
    }; // the mirror image: turned round, so a taper still points outwards, and a bend still points the same way up
  const mouth = Math.max(o, talk * 0.42 * (1 - round), round * 0.55),
    jaw = mouth * 4.6 + o * 1.6 - gulp * 0.8;

  // ---------- cardigan, shirt, bow tie
  body({ x: 0, y: 66, rx: 33, ry: 34, z: -46, rz: 20, of: WOOL });
  both(body, { x: 25, y: 53, rx: 21, ry: 15, turn: 0.42, z: -40, rz: 16, of: WOOL });
  body({ x: 0, y: 45, rx: 17, ry: 12, turn: Math.PI / 2, taper: 0.72, z: -25, rz: 4, of: LINEN });
  both(body, { x: 10.5, y: 47, rx: 16, ry: 2.6, turn: 1.98, bend: 0.05, z: -24, rz: 4, of: WOOL, melt: 1.35 });
  both(body, { x: 6.6, y: 34.5, rx: 7.2, ry: 3.4, turn: 0.62, taper: 0.3, z: -17, rz: 4, of: LINEN });
  const spin = Math.sin(t * 34) * 0.05 * shake + (o > 0.1 ? t * 15 * o : 0),
    cs = Math.cos(spin),
    sn = Math.sin(spin);
  for (const m of [-1, 1])
    body({ x: m * 6.4 * cs, y: 37.5 + m * 6.4 * sn, rx: 6.4, ry: 4.3, turn: spin + (m < 0 ? Math.PI : 0), taper: -0.42, z: -10, rz: 5, of: SILK });
  body({ x: 0, y: 37.5, rx: 2.5, ry: 2.9, turn: spin, z: -5, rz: 3, of: SILK, melt: 0.8 });

  // ---------- neck and head
  body({ x: 0, y: 30, rx: 12, ry: 13, z: -28, rz: 9, of: HAND, melt: 0.92 });
  body({ x: 0, y: 33.6 - gulp * 4.4, rx: 2.5 + gulp * 0.6, ry: 2.4, z: -21, rz: 3 + gulp * 1.5, of: HAND }); // it goes up when he swallows
  body({ x: 1.5, y: 29.5 + jaw * 0.6, rx: 14, ry: 6.4, z: 0, rz: 0.5, of: SHADE });
  both(head, { x: 25, y: 1.5, rx: 4.7, ry: 8.2, turn: 0.1, z: -13, rz: 6, of: SKIN, melt: 1 });
  both(head, { x: 25.4, y: 1.4, rx: 2.4, ry: 5, z: 0, rz: 0.6, of: SHADE });
  head({ x: 0, y: -7, rx: 23.4, ry: 24, z: -4, rz: 22, of: SKIN, melt: 4 });
  head({ x: 0, y: 11.5 + jaw * 0.5, rx: 21.4, ry: 22.4 + jaw * 0.45, z: -3, rz: 20, of: SKIN, melt: 6 });
  head({ x: 0, y: 28.4 + jaw, rx: 11.5, ry: 6.2, z: 3.5, rz: 8, of: SKIN, melt: 6 });
  for (const [i, m] of [-1, 1].entries()) {
    const p = full[i],
      up = o * 3.4 + squint * 1.4;
    head({
      x: m * (11.6 + p * 6.4 + o * 1.4),
      y: 10 - up + p * 4.4,
      rx: 9.4 + p * 5 + o * 1.6,
      ry: 7.4 + p * 6.4,
      z: 5 + p * 4,
      rz: 9.4 + p * 7 + o * 4,
      of: SKIN,
      melt: 5 - p * 1.6 - o * 1.4,
    });
    head({ x: m * 10, y: -10.2 - brows[i] * 1.5 - o * 2, rx: 10, ry: 4.2, turn: m * 0.08, z: 12.5, rz: 6, of: SKIN, melt: 3 });
    head({ x: m * 10.6, y: -2, rx: 7.4, ry: 5.6, z: 12.2, rz: 5.4, of: SKIN, melt: 2 });
    head({ x: m * 10.9, y: 5 - up * 0.6, rx: 7, ry: 2.4, turn: m * -0.06, z: 14.6, rz: 3, of: SKIN, melt: 1.5 });
    head({ x: m * 5.9, y: 10.4, rx: 3.3, ry: 3, z: 18, rz: 6, of: SKIN, melt: 1.4 });
    // where the light does not reach
    head({ x: m * 5, y: -5, rx: 2.8, ry: 4.4, z: 0, rz: 0.6, of: SHADE });
    head({ x: m * (9.4 + o * 1.5), y: 14.2 + o * 1.5, rx: 6.6, ry: 1.1, turn: m > 0 ? 1.0 : Math.PI - 1.0, z: 0, rz: 0.5 + o * 0.2, of: SHADE });
    if (soft < 0.6) head({ x: m * 10.6 + 0.8, y: 6.5, rx: 8.6, ry: 1.3, z: 0, rz: 0.42, of: SHADE });
    const red = clamp(s * 1.3 + o * 0.9 - 0.1);
    if (red > 0.02) head({ x: m * (14.6 + p * 5.4), y: 11.5 - up + p, rx: 7.4 + p * 5.4, ry: 6.2 + p * 5, z: 0, rz: red, of: BLUSH });
  }
  head({ x: 0, y: -1, rx: 3.4, ry: 11, z: 14, rz: 9.6, of: SKIN, melt: 2.4 });
  head({ x: 0, y: 8.8, rx: 6.6, ry: 5.8, z: 18.5, rz: 11.5, of: SKIN, melt: 1.8 });
  for (const m of [-1, 1]) head({ x: m * 3.4 + 0.3, y: 13.2, rx: 1.9, ry: 1.1, turn: m * -0.25, z: 0, rz: 1.1, of: SHADE });
  head({ x: 0.6, y: 14, rx: 7.6, ry: 2, z: 0, rz: 0.55, of: SHADE });
  const lip = clamp(mouth * 2.2 + Math.max(...corner) * 0.7); // his lower lip, out from behind the moustache
  if (lip > 0.02)
    head({ x: 0, y: 23 + lip * 1.6 + jaw * 1.1, rx: 4.6 + lip * 0.8 + o * 2, ry: 1.2 + lip * 0.8, z: 11 + lip * 2, rz: 3.8, of: SKIN, melt: 1.2 });
  head({ x: 0, y: 25.6 + lip * 1.6 + jaw * 1.1, rx: 5.4, ry: 1.2, z: 0, rz: 0.42 + lip * 0.1, of: SHADE });

  // ---------- hair, combed back since 1974
  head({ x: 0, y: -23.5, rx: 26.6, ry: 18.6, z: -14, rz: 22, of: HAIR, melt: 0.92 });
  both(head, { x: 23.6, y: -11.5, rx: 12, ry: 4.4, turn: 1.44, taper: 0.35, z: -4, rz: 8, of: HAIR, melt: 0.86 });
  for (const [x, y, rx, ry, a, bend, z] of [
    [-18.8, -21, 9.5, 3.6, -1.25, -0.1, 1],
    [-14.6, -26, 11.5, 3.8, -1.02, -0.16, 3],
    [-4, -27, 15.5, 3.9, -0.34, -0.3, 6.5],
    [6.6, -24.6, 17.5, 3.3, 0.24, -0.26, 7.5],
    [5.6, -28.8, 19.4, 3.7, 0.16, -0.27, 6],
    [4.6, -33.4, 19.6, 4, 0.1, -0.26, 3.4],
    [3, -38, 17.4, 4, 0.04, -0.24, 0],
  ])
    head({ x, y, rx, ry, turn: a, bend, taper: 0.34, z, rz: 7.6, of: HAIR });

  // ---------- brows do most of the acting
  for (const [i, m] of [-1, 1].entries()) {
    const up = o * 5 + s * 0.8 * Math.sin(t * 13) + brows[i] * 4.2 - look[1] * 1.1,
      stern = (1 - soft) * (1 - o) * 0.16 - soft * 0.22 - o * 0.1;
    head({
      x: m * 11.2,
      y: -14 - up,
      rx: 8.2,
      ry: 2.2,
      turn: m > 0 ? -stern : Math.PI + stern,
      bend: (m > 0 ? 1 : -1) * -0.13,
      taper: 0.38,
      z: 16.5,
      rz: 6,
      of: BROW,
      melt: 0.62,
    });
  }

  // ---------- a moustache with a will of its own
  for (const [i, m] of [-1, 1].entries()) {
    const lift = corner[i] * 0.42 + o * 0.62 + Math.sin(t * 53 + i * 2) * shake * 0.05 - soft * 0.12 - round * 0.06,
      a = 0.34 - lift;
    head({
      x: m * (10.4 - o * 0.6 - round * 1.2),
      y: 19.2 - lift * 5 - mouth * 0.8 + b * 0.6,
      rx: 13.4 - round * 1.4,
      ry: 5.3 - o * 0.6,
      turn: m > 0 ? a : Math.PI - a,
      bend: (m > 0 ? 1 : -1) * (0.13 + corner[i] * 0.1 + o * 0.1),
      taper: 0.62,
      z: 21.5,
      rz: 7,
      of: WHISKER,
    });
  }
  head({ x: 0, y: 16 - mouth * 0.6, rx: 3.4, ry: 2.3, z: 20, rz: 6, of: WHISKER, melt: 0.9 });

  // ---------- tears, sweat, and his hands
  if (o > 0.45)
    for (const m of [-1, 1])
      for (const p of [0, 0.5]) {
        const a = (t * 1.5 + p + (m > 0 ? 0.25 : 0)) % 1;
        head({
          x: m * (20.5 + a * 6),
          y: 1 + a * 24,
          rx: 2.9 * (1 - a * 0.3),
          ry: 1.9 * (1 - a * 0.3),
          turn: Math.PI / 2 - m * 0.2,
          taper: -0.4,
          z: 40,
          rz: 3,
          of: WATER,
        });
      }
  if (s > 0.45 && o < 0.1) {
    const a = (t * 0.8) % 1;
    head({ x: 20.6 + a * 1.4, y: -20 + a * 15, rx: 2.8, ry: 1.7, turn: Math.PI / 2, taper: -0.45, z: 40, rz: 3, of: WATER });
  }
  if (lead > 0.01) hands(f, d => out.push(inked(d)));

  const shut = clamp(Math.max(blink, squint * 0.62, soft * 0.4), -0.12, 1),
    joy = clamp(o * 1.6 + Math.max(0, s - 1.02) * 5);
  return {
    domes: out,
    head: [co, si, cx, cy],
    eye: [1 - shut, 1 - shut, look[0], look[1]],
    mouth: mouth > 0.03 ? [round > 0.05 ? mix(7.6, 4.6, round) : 7 + o * 7, 9.8 * mouth + o * 1.4, 22 + mouth * 5.4, o] : [0, 0, 0, 0],
    mood: [soft < 0.6 ? 1 : 0, joy, b * 1.4 + shake * 0.5 * Math.sin(t * 39), 0],
  };
}

// His hands, showing the club what to do. They come up from below the frame.
function hands({ t, beat, move, lead, clap }, put) {
  const down = (1 - lead) * 60;
  const hand = (x, y, turn, side, open, arm = 26) => {
    const co = Math.cos(turn),
      si = Math.sin(turn),
      at = d => put({ ...d, x: x + d.x * co - d.y * si, y: y + down + d.x * si + d.y * co, turn: (d.turn || 0) + turn });
    at({ x: 0, y: 12 + arm / 2, rx: arm / 2 + 5, ry: 7.4, turn: Math.PI / 2, z: 34, rz: 7, of: WOOL });
    at({ x: 0, y: 10.4, rx: 7, ry: 2.6, z: 38, rz: 5, of: LINEN });
    for (const k of [-1.5, -0.5, 0.5, 1.5]) {
      const lean = k * (open ? 0.21 : 0.05),
        long = 7.6 - Math.abs(k) * 0.9;
      at({
        x: k * 3 + Math.sin(lean) * long * 0.8,
        y: -5 - Math.cos(lean) * long * 0.8,
        rx: long,
        ry: 2.05,
        turn: -Math.PI / 2 + lean,
        taper: 0.14,
        z: 42 - Math.abs(k),
        rz: 3,
        of: HAND,
      });
    }
    at({ x: -side * 7.4, y: -1, rx: 5.6, ry: 2.2, turn: -Math.PI / 2 - side * (open ? 0.95 : 0.6), taper: 0.12, z: 43, rz: 3, of: HAND });
    at({ x: 0, y: 1, rx: 7.2, ry: 7.6, z: 41, rz: 5, of: HAND });
  };
  if (move === 'clap')
    for (const m of [-1, 1]) hand(42 + m * (4.6 + 18 * (1 - clap)), 88 - 5 * (1 - clap), m * (0.1 + 0.42 * (1 - clap)), m, clap < 0.5);
  if (move === 'sky')
    for (const m of [-1, 1])
      hand(42 + m * (33 + 2 * Math.sin(t * 5 + m)), 29 + 3 * Math.cos(t * 6 + m) - beat * 3, m * (0.16 + 0.14 * Math.sin(t * 5)), m, true, 84);
  if (move === 'phone') {
    put({ x: 68, y: 52 + down + beat * 1.5, rx: 13, ry: 4.4, turn: Math.PI / 2 + 0.12, z: 38, rz: 4, of: BLACK });
    hand(71, 64 + beat * 1.5, -0.2, -1, false, 40);
  }
  if (move === 'belly') for (const m of [-1, 1]) hand(42 + m * 21, 92 - beat * 2.4, -m * 0.95, m, false, 30);
  if (move === 'ear') hand(75, 50, -0.28, -1, false, 50);
}
