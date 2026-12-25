// What is on the breakfast table, and where. Positions are in page units, from the top left corner of the paper.
// CUTS is written by tools/paper/table-cut.py: where each thing is in img/table.webp, and its shape (w and h, the longer is 1).
export const CUTS = {
  chai: { cut: [0.57227, 0.00231, 0.41992, 0.48092], w: 1.0, h: 0.9674 },
  plate: { cut: [0.00195, 0.00231, 0.56641, 0.65318], w: 1.0, h: 0.9741 },
  marigold: { cut: [0.00195, 0.66012, 0.39062, 0.33757], w: 1.0, h: 0.73 },
  bud: { cut: [0.39648, 0.66012, 0.23828, 0.31214], w: 0.9037, h: 1.0 },
};
// [thing, x, y, size, turn, when: 1 only once the paper is open, -1 only while it is folded]
export const WIDE = [
  ['chai', -42, 100, 142, 0, -1],
  ['chai', 446, 66, 138, 0.5, 1],
  ['marigold', 44, 408, 126, 0, -1],
  ['bud', 128, 446, 84, 1.1, -1],
  ['plate', 320, 482, 240, 0, -1],
  ['marigold', -34, 640, 132, 2.2, 1],
  ['bud', 452, 246, 84, 2, 1],
  ['plate', 512, 470, 246, 1.4, 1],
];
export const NARROW = [
  ['chai', 352, -30, 134],
  ['marigold', 356, 376, 112, 0, -1],
  ['marigold', 408, 604, 116, 1.3, 1],
  ['bud', -12, 648, 90, 0.4, 1],
];
