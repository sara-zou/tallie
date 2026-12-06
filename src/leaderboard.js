// Leaderboard ranking from points already worked out per result. No Discord or database code here.

/** The time spans a leaderboard can cover, default first. weeksAgo is null for all time. */
export const PERIODS = [
  { id: 'this-week', name: 'This week', weeksAgo: 0 },
  { id: 'last-week', name: 'Last week', weeksAgo: 1 },
  { id: 'all-time', name: 'All time', weeksAgo: null },
];

/** A period by its id, or undefined. */
export function getPeriod(id) {
  return PERIODS.find((period) => period.id === id);
}

/**
 * results: [{ userId, points }], one per puzzle played, any games mixed.
 * Returns [{ userId, points, played, rank }], best first: most points, then most puzzles played.
 * Players tied on both share a rank, and the next rank skips (1, 1, 3).
 */
export function rankPlayers(results) {
  const totals = new Map();
  for (const { userId, points } of results) {
    const total = totals.get(userId) ?? { userId, points: 0, played: 0 };
    total.points += points;
    total.played++;
    totals.set(userId, total);
  }

  const sorted = [...totals.values()].sort(
    (a, b) => b.points - a.points || b.played - a.played || a.userId.localeCompare(b.userId),
  );
  let rank = 0;
  return sorted.map((entry, i) => {
    const prev = sorted[i - 1];
    if (!prev || prev.points !== entry.points || prev.played !== entry.played) rank = i + 1;
    return { ...entry, rank };
  });
}

/** The first `limit` entries, plus the given user's entry as `me` if they're ranked below those (else null). */
export function topWithUser(entries, userId, limit = 10) {
  return {
    top: entries.slice(0, limit),
    me: entries.slice(limit).find((entry) => entry.userId === userId) ?? null,
  };
}
