// A split-flap board, like the ones on a railway platform.
//   const board = flapBoard(element, 5);  board.show(10585);  board.show(0, { slow: true, click: () => ... })
export function flapBoard(el, digits, { calm = false } = {}) {
  el.innerHTML = '<i><b></b><b></b><u></u><u></u></i>'.repeat(digits);
  const flaps = [...el.children].map(i => ({ i, parts: [...i.children], now: '' }));
  let run = 0;
  const face = (f, top, low, fold, land) => {
    f.parts[0].dataset.d = top;
    f.parts[1].dataset.d = low;
    f.parts[2].dataset.d = fold ?? top;
    f.parts[3].dataset.d = land ?? low;
  };
  function turn(f, to, ms) {
    const from = f.now;
    if (from === to) return;
    f.now = to;
    if (calm || !from || !f.i.animate) {
      face(f, to, to);
      return;
    }
    face(f, to, from, from, to);
    f.parts[2].animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }], { duration: ms / 2, easing: 'ease-in', fill: 'both' });
    f.parts[3].animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }], {
      duration: ms / 2,
      delay: ms / 2,
      easing: 'ease-out',
      fill: 'both',
    }).onfinish = () => {
      if (f.now === to) f.parts[1].dataset.d = to;
    };
  }
  return {
    show(n, { slow = false, click } = {}) {
      const s = String(Math.max(0, Math.floor(n)))
          .slice(-digits)
          .padStart(digits, ' '),
        mine = ++run;
      el.setAttribute('aria-label', String(Math.floor(n)));
      flaps.forEach((f, i) => {
        if (f.now === s[i]) return;
        if (!slow || calm || !f.now) {
          turn(f, s[i], 170);
          return;
        }
        const steps = 6 + i * 3;
        for (let k = 1; k <= steps; k++)
          setTimeout(
            () => {
              if (mine !== run) return;
              turn(f, k === steps ? s[i] : String((k * 7 + i * 3) % 10), 84);
              click?.();
            },
            i * 60 + k * 88,
          );
      });
    },
  };
}
