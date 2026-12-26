// After a guess: a picture of somebody's own words hanging from the line, ready to send to a friend. It is made on their own
// phone, from what is lying on the ground there, and it goes nowhere by itself.
//
//   const card = await photograph(stage, { canvas, roll, spots, picture, clock, again, text, english, place })    ->    { blob, text }
//
// text: what they said. Empty while nobody has written it down yet; then the picture says that a voice drew this.
// spots: what has to be in it, as [x, y] on the ground. picture: what stage.draw() needs. again: paints the page as it was before.
import { FONT, measure } from './words.js';
export const W = 1080, H = 1350, EDGE = 896, GROUND = { left: .08, right: .92, top: .07, bottom: .60 };          // the step begins at EDGE; the stretch lies inside GROUND
const QUESTION = 'क्या बन रहा है?', TITLE = 210, FAR = 500;

// Where to stand so that all the spots are on the ground, above the step.
export function stand(spots, roll) {
  const c = Math.cos(roll), s = Math.sin(roll), u = spots.map(([x, y]) => x * c + y * s), v = spots.map(([x, y]) => y * c - x * s), { left, right, top, bottom } = GROUND, [a, b, e, f] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)], x = (a + b) / 2, y = (e + f) / 2;
  return { x: x * c - y * s, y: x * s + y * c, span: Math.max(8.2, (b - a) / (right - left), (f - e) * W / H / (bottom - top)), tilt: 0, roll, px: left + right - 1, py: 1 - top - bottom };
}
const rows = (g, text, most) => { const out = []; for (const w of text.split(/\s+/)) { const last = out.at(-1); if (last && g.measureText(last + ' ' + w).width <= most) out[out.length - 1] = last + ' ' + w; else out.push(w); } return out; };

export async function photograph(stage, { canvas, roll, spots, picture, clock, again, text, english = '', place = '' }) {
  const { paint, words } = stage, card = document.createElement('canvas'), g = card.getContext('2d'); card.width = W; card.height = H; await words.ready(QUESTION + text); const now = clock(), was = [paint.width, paint.height], cam = stand(spots, roll), own = { x: FAR, y: 0, span: 10, tilt: 0, roll: 0, px: 0, py: 0 };          // the question lies on the stone, seen by a camera of its own, far from the page's heading
  // The ground, painted once at the size of the card. The page is painted again before anybody can see the difference.
  paint.resize(W, H); paint.setVoice(TITLE, '#fff6e6', 1.9); const [x, y] = paint.toFloor(own, W / 2, 962), title = words.put({ text: QUESTION, x, y, em: 590 / W * own.span / measure(QUESTION, .95, 0), voice: TITLE, come: now - 9, go: now + 99, loud: .95 });
  stage.draw(now, { ...picture, cam, own, stream: false, motes: 0, ledge: { way: [0, 1], at: EDGE, unit: 2 / 108 }, bowls: [{ x: 112, y: 1262, r: 56, full: .9, loud: 0, press: 0, shown: 1, ready: 0 }] });
  g.drawImage(canvas, 0, 0); words.drop(title); paint.resize(...was); again();
  // On the step: what was said, in its own letters, and the question handed on.
  const write = (s, x, y, font, colour, align = 'center') => { g.font = font + ' ' + FONT; g.fillStyle = colour; g.textAlign = align; g.shadowColor = '#0b0a0c'; for (const blur of [14, 5]) { g.shadowBlur = blur; g.fillText(s, x, y); } g.shadowBlur = 0; };
  let size = 56, lines; do { g.font = `700 ${size -= 4}px ${FONT}`; lines = rows(g, text ? '“' + text + '”' : 'I drew this with my voice.', 960); } while (lines.length > 2 && size > 34); g.direction = /[\u0600-\u06ff]/.test(text) ? 'rtl' : 'ltr';
  const top = (lines.length > 1 ? 1094 : 1118) + (english ? 0 : 12); lines.slice(0, 3).forEach((l, i) => write(l, W / 2, top + i * size * 1.2, `700 ${size}px`, '#fff4df')); g.direction = 'ltr'; if (english) write(rows(g, english, 1e9)[0], W / 2, top + (Math.min(3, lines.length) - 1) * size * 1.2 + 42, '500 30px', '#e9d8bd');
  write('What do you think it is?', 200, place ? 1256 : 1275, '700 36px', '#ffc02e', 'left'); if (place) write(place, 200, 1299, '500 28px', '#fff4df', 'left');
  const blob = await new Promise(ok => card.toBlob(ok, 'image/jpeg', .9)); return blob && { blob, text: `${text ? `My guess: “${text}”` : 'I drew this with my voice.'}\nWhat do you think it is?${place ? `\nhttps://${place}` : ''}` };
}
