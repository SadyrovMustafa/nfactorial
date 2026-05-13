/** Статистика по уже отсортированному по `seconds` по возрастанию списку (как после `dedupeBest`). */
export function todayStatsFromLeaderboard(
  rowsSortedAsc: readonly { seconds: number }[],
): {
  best: number | null;
  median: number | null;
  top3Avg: number | null;
} {
  if (rowsSortedAsc.length === 0) {
    return { best: null, median: null, top3Avg: null };
  }
  const secs = rowsSortedAsc.map((r) => r.seconds);
  const best = secs[0];
  const mid = Math.floor(secs.length / 2);
  const median =
    secs.length % 2 === 1
      ? secs[mid]
      : Math.round((secs[mid - 1]! + secs[mid]!) / 2);
  const top = secs.slice(0, Math.min(3, secs.length));
  const top3Avg =
    Math.round((top.reduce((a, b) => a + b, 0) / top.length) * 10) / 10;
  return { best, median, top3Avg };
}

export function compareSecondsToMedian(
  seconds: number,
  median: number,
): { kind: "faster" | "slower" | "equal"; diff: number } {
  const diff = Math.abs(seconds - median);
  if (seconds < median) return { kind: "faster", diff };
  if (seconds > median) return { kind: "slower", diff };
  return { kind: "equal", diff: 0 };
}
