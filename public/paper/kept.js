// What this device remembers: the last day somebody laughed, today's seconds, and which papers have been read. Nothing leaves the device.
const DAY = 864e5,
  midnight = (d = new Date()) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()),
  SINCE = Date.UTC(1998, 0, 1);
let memory = {}; // where a browser keeps nothing, as in some private windows, it lasts as long as the page is open
export const kept = {
  read() {
    try {
      return JSON.parse(localStorage.getItem('hasna')) || memory;
    } catch {
      return memory;
    }
  },
  write(more) {
    memory = { ...kept.read(), ...more };
    try {
      localStorage.setItem('hasna', JSON.stringify(memory));
    } catch {
      /* it stays in memory */
    }
  },
  // which of the jokes that suit every story have been told, so that five stories in one evening do not share one
  told: () => kept.read().told || {},
  tell(picks) {
    const told = { ...kept.told() };
    for (const [part, n] of Object.entries(picks || {})) told[part] = [...(told[part] || []).filter(i => i !== n), n].slice(-7);
    kept.write({ told });
  },
  today: () => Math.floor(midnight() / DAY),
  without: () => Math.max(0, Math.round((midnight() - (kept.read().last || SINCE)) / DAY)), // days since anyone laughed
  seconds: () => (kept.read().day === midnight() ? kept.read().seconds || 0 : 0),
  laughed(seconds) {
    kept.write({ last: midnight(), ...(seconds != null && { day: midnight(), seconds: kept.seconds() + seconds }) });
  },
};
