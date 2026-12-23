// Picks the best run of free neighbouring seats in a tier.
export function bestSeats({ seats, taken, tier, count, kind }) {
  const rows = new Map();
  for (const s of seats) {
    if (s.tier !== tier) continue;
    const key = `${s.section}/${s.row}`;
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push(s);
  }
  const score = (s) => (kind === 'movie'
    ? Math.abs(s.x) + Math.abs(s.row.charCodeAt(0) - 69) * 0.9 // row E, centre
    : Math.hypot(s.x * 1.5, s.z + 9));
  let best = null;
  let bestScore = Infinity;
  for (const row of rows.values()) {
    for (let i = 0; i + count <= row.length; i++) {
      const run = row.slice(i, i + count);
      if (run.some((s) => taken.has(s.id))) continue;
      const total = run.reduce((sum, s) => sum + score(s), 0) / count;
      if (total < bestScore) { best = run; bestScore = total; }
    }
  }
  return best;
}
