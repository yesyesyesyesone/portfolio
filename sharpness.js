// Sharp when it stands still, fluent when it moves. There are two pictures: a big one with every dot of the screen, used as soon as nothing moves, and a smaller one for scrolling and flying, where nobody sees the difference.
// The smaller one gets less sharp when a computer can't keep up, and sharper again as soon as there is room: set(sharp) is called when that changes.
export function keepFluent(top, set, low) {
  let sharp = top, sum = 0, n = 0, skip = 40, time = 0, trial = null, hold = 0, wait = 15, back = 0, rest = 8, stood = 0, seen = 0, off = 0, pause = 15, last = 0;
  const change = (v) => { sharp = v; sum = n = 0; skip = 4; set(v); };
  return (ms, moving) => {                                                      // called for every picture with the time since the last one. The answer: is this one worth every dot?
    time += ms / 1000; const away = ms > 400 && last <= 400; last = ms; if (away) { sum = n = stood = seen = 0; skip = 4; return !moving && time > off; }         // the tab was hidden, or the computer was busy with something else
    if (skip > 0) { skip--; return !moving && time > off; }
    if (!moving) { if (time <= off) return false; stood += Math.min(ms, 120); if (++seen < 12 || stood < 1000) return true; const slow = stood / seen; stood = seen = 0; if (slow < 48) return true; off = time + pause; pause = Math.min(pause * 2, 240); return false; }      // even standing still is too much for this computer
    stood = seen = 0; sum += Math.min(ms, 120); n++; if (sum < 800 || n < 8) return false;
    const slow = sum / n; sum = n = 0;
    if (trial) { const t = trial; trial = null; if (slow > t.slow * 0.92) { hold = time + (wait *= 3); change(t.sharp); return false; } }      // less sharp wasn't any faster, so drawing isn't the problem: put it back
    if (time < hold) return false;
    if (slow > 24 && sharp > low) { trial = { slow, sharp }; back = time + rest; rest = Math.min(rest * 2, 120); change(Math.max(low, sharp * (slow > 36 ? 0.7 : 0.85))); }
    else if (slow < 18.5 && sharp < top && time > back) change(Math.min(top, sharp / 0.85));
    return false;
  };
}
