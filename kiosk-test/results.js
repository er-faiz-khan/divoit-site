// NFR-008: share of IDs read within 3 tries, and median read time. Pure function.
export function summarize(log) {
  const ids = new Map();
  for (const e of log) {
    const s = ids.get(e.id) || { tries: 0, readOn: null };
    s.tries = Math.max(s.tries, e.try);
    if (e.read && s.readOn === null) s.readOn = e.try;
    ids.set(e.id, s);
  }
  const all = [...ids.values()];
  const within3 = all.filter((s) => s.readOn !== null && s.readOn <= 3).length;
  const times = log.filter((e) => e.read).map((e) => e.secs).sort((a, b) => a - b);
  const median = times.length ? times[Math.floor(times.length / 2)] : null;
  return { ids: all.length, within3, pct: all.length ? Math.round((100 * within3) / all.length) : 0, median };
}
