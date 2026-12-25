// A fan, traffic or a hiss is not a voice. Whatever is there even in the quietest moments is taken away, so the hand
// that draws the line rests when the person does. Loudness runs from 0 to 1, as in shared/mic.js.
//
//   hush(loud)                   for a whole recording, one number every 20 ms
//   const ear = openEar(); ear(level, dt)         the same while it is happening: give it every level, speaking or not
const above = (v, floor, top) => { const cut = floor + (top - floor) * .14; return v <= cut ? 0 : Math.min(1, (v - cut) / (top - cut) * top); };
export function hush(loud) {
  const q = [...loud].sort((a, b) => a - b), floor = q[Math.floor(q.length * .06)] || 0, top = q[Math.floor(q.length * .97)] || 0; if (floor < .06 || top - floor < .16) return [...loud]; return loud.map(v => above(v, floor, top));
}
export function openEar() { // the quietest moment of the last two and a half seconds
  const least = new Array(10).fill(null); let slot = 0, spent = 0; return (level, dt) => { spent += dt; if (spent > .25) { spent = 0; slot = (slot + 1) % least.length; least[slot] = null; } least[slot] = least[slot] === null ? level : Math.min(least[slot], level); const floor = Math.min(.55, ...least.filter(v => v !== null)); return above(level, floor, Math.max(.8, floor + .3)); };
}
