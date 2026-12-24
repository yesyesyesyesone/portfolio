// Keeps the page fluent. When a computer can't keep up, the picture gets a little less sharp, and sharper again as soon as there is room.
export function keepFluent(top, set, low = 0.65) {
  let sharp = top, sum = 0, n = 0, skip = 40, time = 0, trial = null, hold = 0, wait = 15, back = 0, rest = 8;
  const change = (v) => { sharp = v; sum = n = 0; skip = 4; set(v); };
  return (ms) => {                                                              // called for every picture with the time since the last one
    time += ms / 1000; if (ms > 400) { sum = n = 0; skip = 4; return; }         // the tab was hidden, or the computer was busy with something else
    if (skip > 0) { skip--; return; } sum += Math.min(ms, 120); n++; if (sum < 800 || n < 8) return;
    const slow = sum / n; sum = n = 0;
    if (trial) { const t = trial; trial = null; if (slow > t.slow * 0.92) { hold = time + (wait *= 3); return change(t.sharp); } }      // less sharp wasn't any faster, so drawing isn't the problem: put it back
    if (time < hold) return;
    if (slow > 24 && sharp > low) { trial = { slow, sharp }; back = time + rest; rest = Math.min(rest * 2, 120); change(Math.max(low, sharp * (slow > 36 ? 0.7 : 0.85))); }
    else if (slow < 18.5 && sharp < top && time > back) change(Math.min(top, sharp / 0.85));
  };
}
