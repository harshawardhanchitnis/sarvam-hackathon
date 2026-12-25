// What is on the breakfast table, and where. Positions are in page units, from the top left corner of the paper.
// CUTS is written by tools/paper/table-cut.py: where each thing is in img/table.webp, and its shape (w and h, the longer is 1).
export const CUTS = {
  chai: { cut: [0.55957, 0.00217, 0.36133, 0.47722], w: 0.8409, h: 1.0 },
  plate: { cut: [0.00195, 0.00217, 0.55371, 0.61822], w: 0.9947, h: 1.0 },
  marigold: { cut: [0.00195, 0.62473, 0.39062, 0.3731], w: 1.0, h: 0.86 },
  bud: { cut: [0.39648, 0.62473, 0.24316, 0.29284], w: 0.9222, h: 1.0 },
};
// [thing, x, y, size, when: 1 only once the paper is open, -1 only while it is folded]. x and y are the middle of the picture, shadow and all.
// Nothing here is turned, or its shadow would fall another way than all the others.
export const WIDE = [
  ['chai', -35, 124, 171, -1],
  ['chai', 463, 98, 166, 1],
  ['marigold', 44, 408, 132, -1],
  ['bud', 132, 440, 88, -1],
  ['plate', 330, 482, 246, -1],
  ['marigold', -30, 632, 138, 1],
  ['bud', 446, 262, 90, 1],
  ['plate', 516, 474, 250, 1],
];
export const NARROW = [
  ['chai', 361, -6, 161],
  ['marigold', 352, 378, 118, -1],
  ['marigold', 404, 604, 122, 1],
  ['bud', -10, 640, 94, 1],
];
// Where the tea is on its picture, from the middle, as parts of its size: the steam rises there
export const TEA = { x: -0.123, y: -0.27, wide: 0.44 };
