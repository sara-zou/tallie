// Krillion share-text rules and puzzle numbering. No Discord or database code here.
import { parseFirst, parseNumber, puzzleNumberOn } from './puzzle.js';

export const KRILLION_URL = 'https://krillion.io/';

// Krillion #0, so #153 = 2026-12-15. Worked out from the day's puzzle; the site doesn't document its reset time.
const EPOCH = Date.UTC(2026, 6, 15);
const ANSWERS = 7;
const MAX_SCORE = 700;
const RANGE = 100; // /stats groups scores into ranges this wide

// One square per answer, from no answer through the most common answer up to a one-in-a-krillion.
const TIERS = ['blank', 'bubble', 'fish', 'squid', 'lantern', 'star'];
const GRID = { squares: { '⬛': 'blank', '🫧': 'bubble', '🐟': 'fish', '🦑': 'squid', '🏮': 'lantern', '🌟': 'star' }, width: ANSWERS };

// "Krillion #153 🦐" then the score "345". Lines may be joined by any whitespace. Number may use , or . as a separator.
// Only the daily format: other modes' share text isn't accepted.
const HEADER = /(?:^|\s)Krillion\s+#(\d{1,3}(?:[,.]\d{3})+|\d+)(?:\s*🦐)?\s+(\d+)(?=\s|$)/gi;

/** Today's puzzle number, by UTC date. */
export function currentPuzzleNumber(now = new Date()) {
  return puzzleNumberOn(EPOCH, now);
}

/**
 * Parse Krillion share text. Returns the first valid result in the text, or null.
 * { game: 'krillion', puzzleNumber, solved (false only with no answers at all), score (0–700, null on a fail),
 *   details: { blank, bubble, fish, squid, lantern, star } (how many answers landed in each tier) }
 */
export function parseKrillion(text) {
  return parseFirst(text, HEADER, GRID, buildResult);
}

function buildResult([, number, scoreText], rows) {
  if (rows.length !== 1) return null; // exactly one row of 7
  const score = Number(scoreText);
  if (score > MAX_SCORE) return null;

  const details = Object.fromEntries(TIERS.map((tier) => [tier, 0]));
  for (const tier of rows[0]) details[tier]++;

  const solved = details.blank < ANSWERS;
  if (!solved && score !== 0) return null; // no answers can't score

  return {
    game: 'krillion',
    puzzleNumber: parseNumber(number),
    solved,
    score: solved ? score : null,
    details,
  };
}

/** Everything the rest of Tallie needs to know about Krillion. */
export const krillion = {
  id: 'krillion', // stored in results.game
  name: 'Krillion',
  publisher: 'Krillion', // for the "not affiliated with" disclaimer; made by one pseudonymous developer
  url: KRILLION_URL,
  parse: parseKrillion,
  currentPuzzleNumber,
  // Distribution rows, best first: '600–700', '500–599', ..., '0–99'. No answers is always 'X'.
  scoreKeys: ['600–700', '500–599', '400–499', '300–399', '200–299', '100–199', '0–99'],
  /** The scoreKeys row a score belongs in: 345 -> '300–399'. The top row also takes 700. */
  scoreBucket: (score) => {
    const from = Math.min(Math.floor(score / RANGE), MAX_SCORE / RANGE - 1) * RANGE;
    return from === MAX_SCORE - RANGE ? `${from}–${MAX_SCORE}` : `${from}–${from + RANGE - 1}`;
  },
  distributionTitle: 'Scores',
  // /stats wording: the only way to "lose" is to give no answers at all.
  winWords: { rate: 'Answered', inARow: (n) => `${n} answered in a row` },
  /** Leaderboard points: 450+ = 6, 350+ = 5, 250+ = 4, 150+ = 3, below that 2. No answers = 1 for playing. */
  points: ({ solved, score }) => (solved ? 2 + [150, 250, 350, 450].filter((cutoff) => score >= cutoff).length : 1),
  /** "scored 345", "scored 345 · found a one in a krillion 🌟", or "no answers" */
  formatScore: ({ solved, score, details }) => {
    if (!solved) return 'no answers';
    const stars = details?.star ?? 0;
    if (stars === 0) return `scored ${score}`;
    return `scored ${score} · found ${stars === 1 ? 'a one in a krillion' : `${stars} one-in-a-krillion answers`} 🌟`;
  },
};
