// The object the story is about, as a news photo. It has a face, and it is trying to stay serious too.
//   thing(g, w, h, name, { t, strain, open, beat })
import { clamp, oval, shape, line, box } from './draw.js';

const INK = '#1d1716',
  PALE = '#fff3dc'; // dark things have pale faces, or the dots would swallow them
function face(g, x, y, z, { t = 0, strain: s = 0, open: o = 0, beat: b = 0 }, ink = INK) {
  g.save();
  g.translate(x + Math.sin(t * 43 + x) * s * 0.5, y - b * 2);
  g.scale(z, z);
  for (const m of [-1, 1]) {
    if (o > 0.3 || s > 0.8) line(g, `M${m * 8 - 3.6} 1 Q${m * 8} -3.6 ${m * 8 + 3.6} 1`, 2.2, ink);
    else {
      oval(g, m * 8, 0, 2.1, 2.5 * (1 - s * 0.5), ink);
      line(g, `M${m * 8 - 3.4} ${-4.6 + s * 1.2} h6.8`, 1.6, ink);
    }
    if (o > 0.2 || s > 0.4) oval(g, m * 13.5, 6, 3.6, 2.6, 'rgba(236,90,74,.75)');
  }
  if (o > 0.08) {
    oval(g, 0, 9 + o * 3, 6.6, 6.2 * o + 0.5, '#5d0d18');
    g.fillStyle = '#fff';
    g.fillRect(-4.6, 5.4 + o * 2, 9.2, 2 * o);
    oval(g, 0, 12 + o * 4, 3.6, 2 * o, '#ef7480');
  } else {
    let d = '';
    for (let i = -5; i <= 5; i++) d += `${i > -5 ? 'L' : 'M'}${i} ${9 + Math.sin(i * 1.5 + t * 33) * s * 1.6}`;
    line(g, d, 1.9, ink);
  }
  g.restore();
}
const back = (g, a, floor) => {
  g.fillStyle = a;
  g.fillRect(-2, -2, 104, 104);
  if (floor) {
    g.fillStyle = floor;
    g.fillRect(-2, 74, 104, 30);
  }
};

// Each is drawn in a 100 by 100 frame. f is how the object feels.
const DRAW = {
  lift(g, f) {
    back(g, '#f2d9a6', '#c98d54');
    box(g, 18, 10, 64, 74, 3, '#7c8b99');
    box(g, 23, 20, 54, 64, 1, '#2f3a45');
    const w = 25 - f.open * 9 * (0.6 + f.beat * 0.4);
    box(g, 23, 20, w + 1.4, 64, 1, '#cfd8df');
    box(g, 77 - w - 1.4, 20, w + 1.4, 64, 1, '#cfd8df');
    line(g, `M50 22 V82`, 1.2, '#7c8b99');
    box(g, 40, 12.4, 20, 5.6, 1, '#231f20');
    shape(g, 'M47 17 l3 -3.6 l3 3.6 Z', '#ff6a3d');
    box(g, 87, 40, 7, 15, 2, '#efe8da');
    oval(g, 90.5, 45, 1.8, 1.8, '#e23a26');
    oval(g, 90.5, 50.4, 1.8, 1.8, INK);
    face(g, 50, 44, 1.15, f);
  },
  food(g, f) {
    back(g, '#ffd98c', '#e2724f');
    shape(g, 'M22 20 L70 14 L78 18 L78 84 L30 88 L22 84 Z', '#e8a62c');
    shape(g, 'M70 14 L78 18 L78 84 L70 82 Z', '#b97a14');
    box(g, 26, 26, 40, 12, 2, '#d8361f');
    for (const [x, y] of [
      [34, 74],
      [46, 77],
      [57, 73],
      [40, 69],
      [52, 68],
    ]) {
      oval(g, x, y, 5, 3.4, '#fbe3a0', 0.4);
      oval(g, x, y, 1.6, 1, '#c98d2c');
    }
    face(g, 46, 48, 1.12, f);
  },
  drink(g, f) {
    // cutting chai, in the glass it comes in
    back(g, '#7fb9b6', '#a4552f');
    const sip = Math.sin(f.t * 9) * (f.strain * 0.8 + f.beat * 2.4);
    for (const x of [38, 50, 62]) line(g, `M${x + Math.sin(f.t * 1.7 + x) * 1.5} 22 q-5 -5 0 -9 t0 -9`, 2.2, 'rgba(255,255,255,.8)');
    oval(g, 53, 87, 27, 4.6, 'rgba(60,24,12,.45)');
    shape(g, 'M25 27 L75 27 L68 87 Q50 91 32 87 Z', '#f2fbfa');
    shape(g, `M28 ${37 + sip} Q50 ${37 - sip} 72 ${37 - sip} L66.4 80 Q50 83.4 33.6 80 Z`, '#e0a05f');
    for (const x of [-15, -5, 5, 15]) line(g, `M${50 + x * 1.18} 71 L${50 + x} 85`, 1.7, 'rgba(120,60,24,.55)');
    line(g, 'M31.5 42 L36 76', 3, 'rgba(255,255,255,.65)');
    oval(g, 50, 27, 25, 4.8, '#dcefee');
    oval(g, 50, 27.6, 22, 3.5, '#b9d6d6');
    line(g, 'M25 27 L32 87 M75 27 L68 87', 1.6, '#8fb3b4');
    face(g, 50, 53, 1.18, f);
  },
  cooker(g, f) {
    back(g, '#d9643f', '#6e3524');
    box(g, 18, 42, 62, 42, 8, '#dfe5ea');
    box(g, 14, 36, 70, 9, 4, '#8d99a2');
    box(g, 78, 50, 20, 8, 3, '#2a2526');
    box(g, 60, 26, 36, 7, 3, '#2a2526');
    shape(g, 'M24 36 Q49 18 74 36 Z', '#eef2f5');
    const j = f.strain + f.open;
    g.save();
    g.translate(48 + Math.sin(f.t * 50) * j, 22 - j * 4);
    box(g, -5, -7, 10, 11, 3, '#2a2526');
    g.restore();
    if (j > 0.3) for (const m of [-1, 1]) line(g, `M${48 + m * 8} 14 q${m * 6} -6 ${m * 14} -5`, 2.4, 'rgba(255,255,255,.9)');
    face(g, 49, 60, 1.2, f);
  },
  fridge(g, f) {
    back(g, '#f7e08d', '#d99334');
    box(g, 26, 6, 48, 82, 5, '#e9f0f3');
    g.fillStyle = '#9fb0ba';
    g.fillRect(26, 34, 48, 2);
    box(g, 66, 16, 3.4, 13, 1.7, '#75868f');
    box(g, 66, 42, 3.4, 20, 1.7, '#75868f');
    box(g, 32, 14, 9, 9, 1, '#e23a26');
    oval(g, 48, 20, 4, 4, '#f8b71c');
    face(g, 47, 54, 1.15, f);
  },
  footwear(g, f) {
    back(g, '#cfe6b8', '#7a9a55');
    g.save();
    g.translate(50, 54);
    g.rotate(-0.12);
    shape(g, 'M-40 14 C-44 -4 -22 -12 0 -10 C22 -14 44 -8 42 10 C40 24 18 20 0 20 C-18 24 -36 28 -40 14 Z', '#2f62b8');
    shape(g, 'M-38 10 C-40 -4 -20 -9 0 -8 C20 -11 40 -6 39 8 C36 18 16 15 0 15 C-18 18 -34 22 -38 10 Z', '#f3f0e6');
    line(g, 'M24 2 C10 -26 -8 -20 -22 -8 M24 2 C12 22 -8 20 -20 14', 6, '#e23a26');
    oval(g, 25, 2, 3.4, 3.4, '#b3220f');
    g.restore();
    face(g, 42, 52, 0.95, f);
  },
  clothes(g, f) {
    back(g, '#ffd3e4', '#d9578f');
    line(g, 'M0 14 H100', 1.6, '#6b5a55');
    for (const x of [32, 68]) box(g, x - 1.6, 9, 3.2, 11, 1, '#b9853f');
    shape(g, 'M30 16 L42 16 Q50 24 58 16 L70 16 L92 32 L82 46 L73 40 L73 86 L27 86 L27 40 L18 46 L8 32 Z', '#1f9e93');
    shape(g, 'M27 62 H73 V70 H27 Z M27 76 H73 V80 H27 Z', '#f6e7c0');
    face(g, 50, 44, 1.1, f, PALE);
  },
  phone(g, f) {
    back(g, '#c9d4ff', '#5566b8');
    g.save();
    g.translate(50, 50);
    g.rotate(0.07 + Math.sin(f.t * 46) * 0.03 * (f.strain + f.open));
    box(g, -22, -42, 44, 84, 8, '#1b1a20');
    box(g, -18.5, -36, 37, 70, 3, '#8fe0d2');
    box(g, -6, -40, 12, 2.4, 1.2, '#47454f');
    box(g, -14, 18, 28, 9, 3, '#fff');
    face(g, 0, -8, 1.1, f);
    g.restore();
  },
  charger(g, f) {
    back(g, '#ffe39a', '#e0a32c');
    line(g, 'M62 58 C96 70 84 96 56 90 C30 85 22 98 8 92', 4, '#f7f4ec');
    box(g, 24, 18, 42, 46, 8, '#fbf8f0');
    box(g, 62, 24, 8, 34, 2, '#dcd5c6');
    for (const y of [30, 48]) box(g, 69, y, 13, 5, 1, '#a8a29a');
    face(g, 44, 38, 1.05, f);
  },
  keys(g, f) {
    back(g, '#d9c8f0', '#7d5fae');
    oval(g, 50, 32, 25, 25, '#f0b429');
    oval(g, 50, 14.5, 5, 5, '#d9c8f0');
    box(g, 44, 54, 12, 38, 2, '#f0b429');
    for (const y of [70, 82]) box(g, 55, y, 11, 6, 1, '#f0b429');
    line(g, 'M50 60 V88', 2, '#b67c0c');
    face(g, 50, 32, 1.1, f);
  },
  bag(g, f) {
    back(g, '#bfe0c0', '#4f8a5c');
    line(g, 'M34 32 C34 4 66 4 66 32', 5, '#8a3d1c');
    shape(g, 'M16 32 H84 L90 88 H10 Z', '#d9692b');
    shape(g, 'M16 32 H84 L85.5 45 H14.5 Z', '#b34e17');
    box(g, 44, 41, 12, 9, 2, '#f3c14b');
    face(g, 50, 62, 1.25, f, PALE);
  },
  umbrella(g, f) {
    back(g, '#b9d3e8', '#5b86ab');
    for (const [x, y] of [
      [8, 14],
      [22, 4],
      [84, 8],
      [94, 24],
      [6, 60],
      [92, 64],
      [18, 84],
      [82, 88],
    ])
      line(g, `M${x} ${y} l-2.4 8`, 2, '#eef6fb');
    line(g, 'M50 14 V80 q0 10 -9 10 t-9 -8', 4, '#3a2a22');
    shape(g, 'M8 54 C10 8 90 8 92 54 Q82 46 72 54 Q61 46 50 54 Q39 46 28 54 Q18 46 8 54 Z', '#e23a26');
    shape(g, 'M50 17 C38 22 30 36 28 54 Q39 46 50 54 Q61 46 72 54 C70 36 62 22 50 17 Z', '#f8b71c');
    face(g, 50, 36, 0.95, f);
  },
  clock(g, f) {
    back(g, '#ffd1a1', '#cf7a3a');
    for (const m of [-1, 1]) {
      oval(g, 50 + m * 22, 20, 11, 9, '#1f9e93', m * 0.6);
      line(g, `M${50 + m * 20} 78 l${m * 8} 12`, 5, '#17625c');
    }
    const j = (f.strain + f.open) * Math.sin(f.t * 55);
    oval(g, 50 + j, 52, 34, 34, '#1f9e93');
    oval(g, 50 + j, 52, 27.5, 27.5, '#fffaf0');
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      oval(g, 50 + j + Math.sin(a) * 23, 52 - Math.cos(a) * 23, 1.4, 1.4, INK);
    }
    line(g, `M${50 + j} 52 V34 M${50 + j} 52 L${60 + j} 44`, 2.2, '#e23a26');
    face(g, 50 + j, 58, 0.95, f);
  },
  door(g, f) {
    back(g, '#f4e0c0', '#a86f43');
    box(g, 22, 6, 56, 82, 2, '#6d3216');
    box(g, 27, 11, 46, 77, 1, '#c8602a');
    for (const y of [16, 60]) box(g, 33, y, 34, y === 16 ? 14 : 22, 1, '#a84b1c');
    oval(g, 67, 52, 3, 3, '#f8d060');
    line(g, 'M30 11 Q50 20 70 11', 2, '#4c8a3c');
    for (const x of [34, 42, 50, 58, 66]) oval(g, x, 15 - Math.abs(x - 50) * 0.1, 3, 3.6, '#f8b71c');
    face(g, 49, 42, 1.05, f, PALE);
  },
  vehicle(g, f) {
    back(g, '#bfe6ee', '#8a8f98');
    shape(g, 'M12 48 C14 22 30 16 52 16 C74 16 84 28 88 48 Z', '#231f20');
    shape(g, 'M10 48 H90 L92 74 Q92 78 86 78 H14 Q8 78 8 72 Z', '#f6c21b');
    shape(g, 'M22 46 C24 28 34 22 50 22 C64 22 74 30 78 46 Z', '#cdeef2');
    g.fillStyle = '#2f8f4e';
    g.fillRect(8.6, 66, 83, 5);
    for (const x of [26, 76]) {
      oval(g, x, 80, 10, 10, '#231f20');
      oval(g, x, 80, 4, 4, '#c9ced2');
    }
    oval(g, 16, 58, 4, 4, '#fff6cf');
    oval(g, 85, 58, 4, 4, '#fff6cf');
    face(g, 50, 54, 1.05, f);
  },
  bathroom(g, f) {
    back(g, '#c6ecf4', '#e7eef0');
    for (let i = 0; i < 6; i++) line(g, `M${i * 20} 0 V74 M0 ${i * 15} H100`, 0.8, '#a4d4de');
    box(g, 38, 2, 7, 16, 2, '#8b98a0');
    box(g, 34, 14, 26, 8, 3, '#a9b6bd');
    box(g, 53, 18, 7, 9, 1, '#a9b6bd');
    line(g, 'M56.5 28 V42', 3.4, '#63bfe0');
    shape(g, 'M20 42 H80 L73 88 H27 Z', '#e23a26');
    oval(g, 50, 42, 30, 5.6, '#b3220f');
    oval(g, 50, 42.6, 26, 4, '#8fdcf2');
    face(g, 50, 62, 1.2, f, PALE);
  },
  paper(g, f) {
    back(g, '#ffc9bd', '#c95b48');
    g.save();
    g.translate(50, 50);
    g.rotate(-0.06);
    box(g, -30, -40, 60, 80, 2, '#fffaf0');
    box(g, -24, -34, 26, 5, 1, '#e23a26');
    for (const y of [16, 22, 28]) line(g, `M-22 ${y} H${y === 28 ? 6 : 22}`, 2, '#b9b2a4');
    g.save();
    g.translate(17, 27);
    g.rotate(-0.3);
    g.strokeStyle = '#7a3fae';
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(0, 0, 8, 0, 7);
    g.stroke();
    g.restore();
    face(g, 0, -10, 1.15, f);
    g.restore();
  },
  glasses(g, f) {
    back(g, '#c8e8d8', '#3f8f7c');
    const y = 50 - f.beat * 4;
    for (const m of [-1, 1]) {
      g.fillStyle = 'rgba(255,255,255,.62)';
      g.beginPath();
      g.roundRect(50 + m * 23 - 18, y - 15, 36, 31, 9);
      g.fill();
      g.strokeStyle = '#7d2447';
      g.lineWidth = 6;
      g.stroke();
      line(g, `M${50 + m * 41} ${y - 8} L${50 + m * 50} ${y - 14}`, 5, '#7d2447');
    }
    line(g, `M45 ${y - 4} Q50 ${y - 9} 55 ${y - 4}`, 5, '#7d2447');
    for (const m of [-1, 1])
      f.open > 0.3 || f.strain > 0.8
        ? line(g, `M${50 + m * 23 - 7} ${y + 3} Q${50 + m * 23} ${y - 7} ${50 + m * 23 + 7} ${y + 3}`, 3.4, INK)
        : (oval(g, 50 + m * 23, y, 4.6, 5.4 * (1 - f.strain * 0.5), INK), oval(g, 50 + m * 23 - 1.4, y - 1.8, 1.4, 1.4, '#fff'));
    if (f.open > 0.08) {
      oval(g, 50, y + 25, 11, 9 * f.open, '#5d0d18');
      g.fillStyle = '#fff';
      g.fillRect(43, y + 18.5, 14, 3 * f.open);
    } else line(g, `M42 ${y + 24} q4 ${f.strain * 4} 8 0 t8 0`, 3, INK);
  },
  remote(g, f) {
    back(g, '#ffe0a8', '#b86a3c');
    g.save();
    g.translate(50, 50);
    g.rotate(0.28);
    box(g, -17, -43, 34, 86, 9, '#26242b');
    oval(g, 0, -35, 3.4, 3.4, '#e23a26');
    for (let r = 0; r < 4; r++) for (let c = -1; c <= 1; c++) box(g, c * 9.4 - 3.2, 8 + r * 8, 6.4, 5, 1.6, ['#f8b71c', '#f1ede4', '#12a39b'][c + 1]);
    g.translate(0, -15);
    box(g, -13.5, -12, 27, 26, 4, '#f1ede4');
    face(g, 0, -1, 0.82, f);
    g.restore();
  },
  laptop(g, f) {
    back(g, '#d6d2f5', '#6f62b5');
    box(g, 16, 14, 68, 50, 4, '#3b3942');
    box(g, 20, 18, 60, 42, 2, '#ffe9b0');
    for (let i = 0; i < 9; i++) box(g, 21 + i * 6.4, 19, 5.6, 3.6, 1, ['#e23a26', '#12a39b', '#f06aa6'][i % 3]);
    shape(g, 'M8 66 H92 L98 80 H2 Z', '#a9a6b4');
    shape(g, 'M20 68 H80 L83 74 H17 Z', '#6d6a78');
    face(g, 50, 38, 1.15, f);
  },
  other(g, f) {
    back(g, '#f3d3f0', '#a154a0');
    shape(g, 'M14 38 L50 26 L86 38 L50 52 Z', '#e9b97a');
    shape(g, 'M14 38 L50 52 V92 L14 76 Z', '#c98d4c');
    shape(g, 'M86 38 L50 52 V92 L86 76 Z', '#dba463');
    shape(g, 'M30 32.6 L66 45.6 V56 L58 53 V48.6 L22 35.4 Z', '#f6e2bd');
    g.save();
    g.transform(1, 0.4, 0, 1, 0, -14);
    face(g, 32, 64, 0.92, f);
    g.restore();
  },
};
DRAW.kitchen = DRAW.cooker;
export const THINGS = Object.keys(DRAW);
export function thing(g, W, H, name, feels) {
  g.setTransform(W / 100, 0, 0, H / 100, 0, 0);
  (DRAW[name] || DRAW.other)(g, { t: 0, strain: 0, open: 0, beat: 0, ...feels, strain: clamp(feels?.strain || 0) });
}
