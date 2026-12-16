// Stats and streaks computed from a user's results. No Discord or database code here.

// A current streak stays alive if the latest puzzle is at most this far behind today's (UTC) number,
// so players west of UTC aren't cut off before their own day ends.
const GRACE = 2;

/**
 * results: [{ puzzleNumber, solved, score }] in any order.
 * today: today's puzzle number (UTC).
 * game: { scoreKeys, scoreBucket? }. scoreKeys are the distribution rows, e.g. ['1', ..., '6']; fails are counted
 * under 'X'. A game whose scores are too many for one row each (Krillion: 0–700) gives scoreBucket(score) to name
 * the row a score belongs in; otherwise the score itself is the row.
 */
export function computeStats(results, today, { scoreKeys, scoreBucket = String }) {
  const sorted = [...results].sort((a, b) => a.puzzleNumber - b.puzzleNumber);
  const distribution = Object.fromEntries([...scoreKeys, 'X'].map((key) => [key, 0]));

  let played = 0;
  let wins = 0;
  let streak = 0;
  let winStreak = 0;
  let maxStreak = 0;
  let maxWinStreak = 0;
  let prev = null;

  for (const r of sorted) {
    if (r.puzzleNumber === prev) continue; // ignore duplicates defensively

    const consecutive = prev !== null && r.puzzleNumber === prev + 1;
    streak = consecutive ? streak + 1 : 1;
    winStreak = r.solved ? (consecutive ? winStreak + 1 : 1) : 0;
    maxStreak = Math.max(maxStreak, streak);
    maxWinStreak = Math.max(maxWinStreak, winStreak);

    played++;
    if (r.solved) {
      wins++;
      distribution[scoreBucket(r.score)]++;
    } else {
      distribution.X++;
    }
    prev = r.puzzleNumber;
  }

  const alive = prev !== null && prev >= today - GRACE;

  return {
    played,
    wins,
    winRate: played ? wins / played : 0,
    distribution,
    currentStreak: alive ? streak : 0,
    currentWinStreak: alive ? winStreak : 0,
    maxStreak,
    maxWinStreak,
  };
}
