// Turns a spoken word into flour letters that hang from the line, and then fall into it.
//
//   const words = openWords(paint, shape, { px: 72 });
//   await words.ready('कुछ Something');                    // the fonts these letters need
//   words.put({ text, d, em, voice, come, go, right, loud, slow, from: 'hand' | 'line' })     // hangs from the line
//   words.put({ text, x, y, em, ... })                                                        // lies straight on the bare floor
//   words.put({ text, d, leaf: { x, y, right }, ... })                                        // stands out from the line at d (see hang.js)
//
// `wind` carries a word off when it goes, letter by letter from where the wind comes from, instead of letting it fall into the line. `slots` is how many words can be about at once.
// Indian scripts are written hanging from a headline. Here the kolam line is that headline: it runs through the top
// stroke of Devanagari, Bangla and Gurmukhi, and just above the letters of every other script.
import { NEVER } from './powder.js';
const SEG = 18, GRAINS = 640, PAD = 12, WINDS = 26;                       // WINDS: how fast it goes, in floor units a second
export const FONT = 'Anek, "Noto Sans", system-ui, sans-serif';
const SCRIPTS = [[/[\u0900-\u097f]/, 'क', 1], [/[\u0980-\u09ff]/, 'ক', 1], [/[\u0a00-\u0a7f]/, 'ਕ', 1], [/[\u0a80-\u0aff]/, 'ક'], [/[\u0b00-\u0b7f]/, 'କ'], [/[\u0b80-\u0bff]/, 'க'], [/[\u0c00-\u0c7f]/, 'క'], [/[\u0c80-\u0cff]/, 'ಕ'], [/[\u0d00-\u0d7f]/, 'ക'], [/[\u0600-\u08ff]/, 'ا'], [/[A-Z]/, 'H'], [/[bdfhkl]/, 'h'], [/./, 'x']];
export const script = text => SCRIPTS.find(([re]) => re.test(text)) || SCRIPTS.at(-1);
// How it was said sets the letters: louder is heavier, slower is wider.
let wide = null; const canWiden = () => { if (wide === null) { const g = document.createElement('canvas').getContext('2d'); g.font = '700 expanded 31px serif'; wide = /31px/.test(g.font); } return wide; };                // a browser that can't read the width would drop the whole font
export const face = (px, loud = .5, slow = 0) => `${Math.round(560 + 240 * Math.min(1, Math.max(0, loud)))} ${slow > .33 && canWiden() ? slow > .66 ? 'expanded ' : 'semi-expanded ' : ''}${px}px ${FONT}`;

let ruler; const widths = new Map();
export function measure(text, loud, slow) {                            // width in ems
  const key = face(100, loud, slow) + text, had = widths.get(key); if (had) return had;
  ruler ||= document.createElement('canvas').getContext('2d'); ruler.font = face(100, loud, slow); const w = ruler.measureText(text).width / 100; if (widths.size > 4000) widths.clear(); widths.set(key, w); return w;
}

export function openWords(paint, shape, { px = 72, slots = 56 } = {}) {
  const size = paint.glyphSize, sheet = document.createElement('canvas'), g = sheet.getContext('2d', { willReadFrequently: true }), tall = Math.ceil(px * 1.95) + PAD * 2;
  let slot = 0, sx = 0, sy = 0, seed = 1, spare = 0, until = -1e9; const live = [], loaded = new Set(), SPARE = 12000; let grains = slots * GRAINS * 2;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  paint.room(slots * SEG * 6, grains + SPARE);
  return {
    live, get until() { return until; },                               // nothing is in the air after this
    setShape(s) { shape = s; live.length = 0; spare = 0; paint.room(slots * SEG * 6, grains + SPARE); },
    hold(n) { slots = n; grains = slots * GRAINS * 2; slot = 0; live.length = 0; spare = 0; paint.room(slots * SEG * 6, grains + SPARE); },          // room for this many words at once
    // Grains that belong to no word, 12 numbers each, as in powder.js.
    loose(data) { const n = Math.min(SPARE, data.length / 12); if (spare + n > SPARE) spare = 0; for (let i = 0; i < n; i++) until = Math.max(until, data[i * 12 + 8] + data[i * 12 + 9]); paint.putGrains(grains + spare, data.subarray(0, n * 12)); spare += n; },
    // A stream from above onto one spot: how a dot is put down.
    pour({ x, y, r = .18, from, to, voice, high = 3.2, many = 2600, fine = 1 }) {
      const put = new Float32Array(many * 12); for (let i = 0; i < many; i++) { const u = rnd(), a = rnd() * 6.283, d = Math.sqrt(rnd()) * r * (.35 + .75 * u), X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d, fall = .30 + rnd() * .12; put.set([X, Y, X, Y, high * (.8 + rnd() * .4), (.010 + .016 * rnd() ** 2) * fine, rnd(), 0, from + (to - from) * u - fall, fall, 0, voice], i * 12); } this.loose(put);
    },
    ready(text) { const need = [...new Set(text)].join(''); if (loaded.has(need)) return Promise.resolve(); return Promise.all([560, 800].map(w => document.fonts.load(`${w} 40px Anek`, need))).then(() => { loaded.add(need); widths.clear(); }, () => {}); },

    // d: where its middle goes on the line. em: letter size on the floor. right: the way the reader sees as rightwards.
    // come, go: when it is poured, and when it starts to fall into the line.
    put({ text, d, x, y, em = .62, voice = 0, come, go = NEVER, right = [1, 0], loud = .5, slow = 0, from = 'hand', rush = 1, wind = null, lean = .5, way: upright = 0, leaf = null }) {
      const [, ref, headline] = script(text); g.font = face(px, loud, slow); const m = g.measureText(text), wide = Math.min(size - 2, Math.ceil(m.width) + PAD * 2), k = em / px;
      if (sheet.width < wide || sheet.height !== tall) { sheet.width = Math.max(sheet.width, wide); sheet.height = tall; }
      g.font = face(px, loud, slow); g.fillStyle = '#000'; g.fillRect(0, 0, wide, tall); g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = g.lineCap = 'round'; g.lineWidth = px * .035; g.textBaseline = 'alphabetic';
      const top = g.measureText(ref).actualBoundingBoxAscent, base = PAD + px * .50 + top; g.strokeText(text, PAD, base); g.fillText(text, PAD, base);
      const img = g.getImageData(0, 0, wide, tall).data, ink = new Uint8Array(wide * tall); for (let i = 0; i < ink.length; i++) ink[i] = img[i * 4];
      if (sx + wide > size) { sx = 0; sy += tall; } if (sy + tall > size) { sx = 0; sy = 0; }
      paint.glyph(sx, sy, wide, tall, ink); const u0 = sx / size, v0 = sy / size, du = wide / size, dv = tall / size; sx += wide;

      // Along the line, at even steps, the way the words are read. `hang` is how far below the line the letters' top sits.
      const free = !!leaf || d === undefined, at0 = leaf || { x, y, right }, W = wide * k, mid = free ? null : shape.at(d), way = free ? 1 : upright || (mid.tx * right[0] + mid.ty * right[1] >= 0 ? 1 : -1), hang = headline ? px * .045 : -px * .10, spots = []; let ax = 0, ay = 0;
      for (let i = 0; i <= SEG; i++) { const e = (i / SEG - .5) * W, q = free ? { x: at0.x + at0.right[0] * e, y: at0.y + at0.right[1] * e, tx: at0.right[0], ty: at0.right[1] } : shape.at(d + way * e); spots.push([q.x, q.y, q.tx * way, q.ty * way]); ax += q.tx * way; ay += q.ty * way; }
      const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al;
      for (const s of spots) { let x = s[2] * lean + ax * (1 - lean), y = s[3] * lean + ay * (1 - lean); const l = Math.hypot(x, y) || 1; s[4] = x / l; s[5] = y / l; }  // letters lean with the curve, but not as far
      const place = (u, y) => { const f = Math.max(0, Math.min(SEG - 1e-3, u * SEG)), i = Math.floor(f), q = f - i, a = spots[i], b = spots[i + 1], at = j => a[j] + (b[j] - a[j]) * q, down = (y - PAD - px * .50 - hang) * k, stem = leaf && shape.at(d + (u - .5) * W * .3); return [at(0) - at(5) * down, at(1) + at(4) * down, stem ? stem.x : at(0), stem ? stem.y : at(1)]; };
      const quad = new Float32Array(SEG * 6 * 12), when = u => come + u * .16 * rush, lag = wind ? W * (ax * wind[0] + ay * wind[1]) / WINDS : 0, late = new Float32Array(GRAINS);
      for (let i = 0, o = 0; i < SEG; i++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) {
        const u = (i + a) / SEG, [qx, qy] = place(u, b * tall), s = spots[i + a]; quad.set([qx, qy, u0 + du * u, v0 + dv * b, when(u), go + (u - .5) * lag, wind ? u + 8 : u, voice, s[4], s[5], -s[5], s[4]], o); o += 12;
      }
      paint.putWord(slot * SEG * 6, quad);

      // Grains that carry it: down from the hand (or up out of the line), and later into the line.
      const fly = new Float32Array(GRAINS * 2 * 12); let n = 0;
      for (let t = 0; t < GRAINS * 14 && n < GRAINS; t++) {
        const X = Math.floor(rnd() * wide), Y = Math.floor(rnd() * tall); if (ink[Y * wide + X] < 130) continue;
        const u = X / wide, [px_, py_, lx, ly] = place(u, Y), id = rnd(), s = .009 + .015 * rnd() ** 2, jx = (rnd() - .5) * .10, jy = (rnd() - .5) * .10, up = from === 'line', far = up ? .42 : .26;
        fly.set([up ? lx + jx : px_, up ? ly + jy : py_, px_, py_, up ? .22 + rnd() * .3 : .5 + rnd() * .5, s, id, 0, when(u) + id * .16 - far * .86, far, up ? 1 : 0, voice], n * 24);
        const blown = 1.6 + 9 * rnd() ** 1.8, [ex, ey] = wind ? [px_ + wind[0] * blown, py_ + wind[1] * blown + (rnd() - .5) * 1.4] : free && !leaf ? [px_ + right[0] * (1.1 + rnd() * 1.6) * em, py_ + right[1] * em + (rnd() - .72) * em] : [lx + jx, ly + jy];                          // into the line, or off on the wind
        late[n] = wind ? (u - .5) * lag + id * .16 : u * .18 + id * .42; fly.set([px_, py_, ex, ey, .10 + rnd() * .22, s, id, 0, go + late[n], wind ? .28 + rnd() * .44 : .34 + rnd() * .22, wind ? 2 : 1, voice], n * 24 + 12); n++;
      }
      for (; n < GRAINS; n++) { fly[n * 24 + 8] = -NEVER; fly[n * 24 + 9] = 1; fly[n * 24 + 20] = -NEVER; fly[n * 24 + 21] = 1; }
      paint.putGrains(slot * GRAINS * 2, fly);
      const w = { slot, text, d, W, way, voice, come, go, place, wide, tall, fly, quad, lag, late }; live[slot] = w; slot = (slot + 1) % slots; if (go < NEVER) until = Math.max(until, go + 1.4); else until = Math.max(until, come + 1.5); return w;
    },
    // Take back a word that hasn't come yet.
    drop(w) { if (live[w.slot] !== w) return; live[w.slot] = null; for (let i = 5; i < w.quad.length; i += 12) w.quad[i] = -NEVER; for (let i = 8; i < w.fly.length; i += 12) { w.fly[i] = -NEVER; w.fly[i + 1] = 1; } paint.putWord(w.slot * SEG * 6, w.quad); paint.putGrains(w.slot * GRAINS * 2, w.fly); },
    // Let go of a word earlier or later than was planned.
    release(w, at) {
      if (live[w.slot] !== w) return; w.go = at; until = Math.max(until, at + 1.4);
      for (let i = 5; i < w.quad.length; i += 12) w.quad[i] = at + (w.quad[i + 1] % 8 - .5) * w.lag;
      for (let i = 0; i < GRAINS; i++) if (w.fly[i * 24 + 21] !== 1) w.fly[i * 24 + 20] = at + w.late[i];
      paint.putWord(w.slot * SEG * 6, w.quad); paint.putGrains(w.slot * GRAINS * 2, w.fly);
    },
  };
}
