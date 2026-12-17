// Poople share-text rules and puzzle numbering. No Discord or database code here.
// Poople is a word ladder: change one letter per step until the word becomes POOP.
import { parseFirst, parseNumber, puzzleNumberOn } from './puzzle.js';

export const POOPLE_URL = 'https://poople.io/';

// Poople #0, so #489 = 2026-12-16 (from a real share). The site's reset time isn't confirmed.
const EPOCH = Date.UTC(2025, 7, 14);
const LETTERS = 4;

// One row per word in the ladder, start word included. A square is a letter: 🟫 already matches POOP, ⬜ doesn't.
const GRID = { squares: { '🟫': true, '⬜': false }, width: LETTERS };

// "Poople #489 12/6 (1 hint)": steps taken / par, then hints used (left out when none).
// Lines may be joined by any whitespace. Number may use , or . as a separator.
// Only the daily format: other modes' share text isn't accepted.
const HEADER = /(?:^|\s)Poople\s+#(\d{1,3}(?:[,.]\d{3})+|\d+)\s+(\d+)\/(\d+)(?:\s*\((\d+)\s+hints?\))?/gi;

/** Today's puzzle number, by UTC date. */
export function currentPuzzleNumber(now = new Date()) {
  return puzzleNumberOn(EPOCH, now);
}

/**
 * Parse Poople share text. Returns the first valid result in the text, or null.
 * { game: 'poople', puzzleNumber, solved (the last word is POOP), score (steps over par, null on a fail),
 *   details: { steps, par, hints } }
 */
export function parsePoople(text) {
  return parseFirst(text, HEADER, GRID, buildResult);
}

function buildResult([, number, stepsText, parText, hintsText], rows) {
  const steps = Number(stepsText);
  const par = Number(parText);
  if (rows.length !== steps + 1) return null; // the start word, then one row per step
  if (!rows.every((row, i) => i === 0 || changedSquares(rows[i - 1], row) <= 1)) return null; // one letter per step

  // A give-up share has never been seen; assume its ladder just doesn't end on POOP.
  const solved = rows.at(-1).every(Boolean);
  return {
    game: 'poople',
    puzzleNumber: parseNumber(number),
    solved,
    // Can be negative if a player ever beats par. Par is probably the shortest ladder, but that isn't confirmed.
    score: solved ? steps - par : null,
    details: { steps, par, hints: Number(hintsText ?? 0) },
  };
}

function changedSquares(before, after) {
  return before.filter((square, i) => square !== after[i]).length;
}

const MAX_OVER = 5; // /stats puts 5 or more over par in one row
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Everything the rest of Tallie needs to know about Poople. */
export const poople = {
  id: 'poople', // stored in results.game
  name: 'Poople',
  publisher: 'Poople', // for the "not affiliated with" disclaimer; the maker isn't named on the site
  url: POOPLE_URL,
  parse: parsePoople,
  currentPuzzleNumber,
  // Distribution rows by steps over par, best first. A fail is always 'X'.
  scoreKeys: ['Par or better', '+1', '+2', '+3', '+4', `+${MAX_OVER} or more`],
  /** The scoreKeys row a score belongs in: -1 or 0 -> 'Par or better', 2 -> '+2', 9 -> '+5 or more'. */
  scoreBucket: (score) => (score <= 0 ? 'Par or better' : score >= MAX_OVER ? `+${MAX_OVER} or more` : `+${score}`),
  distributionTitle: 'Steps over par',
  /**
   * Leaderboard points: par or better = 6, +1 = 5, +2 = 4, +3 or +4 = 3, worse = 2. Each hint costs 1,
   * but a solve never drops below 2. A fail = 1 for playing.
   */
  points: ({ solved, score, details }) => {
    if (!solved) return 1;
    const base = score <= 0 ? 6 : score <= 2 ? 6 - score : score <= 4 ? 3 : 2;
    return Math.max(2, base - (details?.hints ?? 0));
  },
  /** "solved at par in 5", "solved in 12 (par 6, +6) · 1 hint", "solved in 4 (par 5, 1 under)", or "gave up" */
  formatScore: ({ solved, score, details: { steps, par, hints } }) => {
    if (!solved) return 'gave up';
    const text = score === 0 ? `solved at par in ${steps}` : `solved in ${steps} (par ${par}, ${score > 0 ? `+${score}` : `${-score} under`})`;
    return hints ? `${text} · ${plural(hints, 'hint')}` : text;
  },
};
