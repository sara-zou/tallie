// Wordle share-text rules and puzzle numbering. No Discord or database code here.
import { parseFirst, parseNumber, puzzleNumberOn } from './puzzle.js';

export const WORDLE_URL = 'https://www.nytimes.com/games/wordle/index.html';

const EPOCH = Date.UTC(2021, 5, 19); // Wordle #0 (verified: #1993 = 2026-12-03)

// g = correct, y = wrong spot, . = not in word. High-contrast mode uses 🟧/🟦.
const GRID = { squares: { '🟩': 'g', '🟧': 'g', '🟨': 'y', '🟦': 'y', '⬛': '.', '⬜': '.' }, width: 5 };

// "Wordle 1,993 4/6" with optional "*" for hard mode. Number may use , or . as a separator.
const HEADER = /(?:^|\s)Wordle\s+(\d{1,3}(?:[,.]\d{3})+|\d+)\s+([1-6X])\/6(\*)?(?=\s|$)/gi;

/** Today's puzzle number, by UTC date. */
export function currentPuzzleNumber(now = new Date()) {
  return puzzleNumberOn(EPOCH, now);
}

/**
 * Parse Wordle share text. Returns the first valid result in the text, or null.
 * { game: 'wordle', puzzleNumber, solved, score (null on a fail), details: { hardMode } }
 */
export function parseWordle(text) {
  return parseFirst(text, HEADER, GRID, buildResult);
}

function buildResult([, number, scoreText, star], rows) {
  const solved = scoreText.toUpperCase() !== 'X';
  const score = solved ? Number(scoreText) : null;

  // The grid must agree with the header.
  if (rows.length !== (solved ? score : 6)) return null;
  const solvedAt = rows.findIndex((row) => row.every((square) => square === 'g'));
  if (solved ? solvedAt !== rows.length - 1 : solvedAt !== -1) return null;

  return {
    game: 'wordle',
    puzzleNumber: parseNumber(number),
    solved,
    score,
    details: { hardMode: Boolean(star) },
  };
}

/** Everything the rest of Tallie needs to know about Wordle. */
export const wordle = {
  id: 'wordle', // stored in results.game
  name: 'Wordle',
  publisher: 'The New York Times', // for the "not affiliated with" disclaimer
  url: WORDLE_URL,
  parse: parseWordle,
  currentPuzzleNumber,
  scoreKeys: ['1', '2', '3', '4', '5', '6'], // distribution rows; a fail is always 'X'
  distributionTitle: 'Guess distribution',
  /** Leaderboard points: 1/6 or 2/6 = 6, then one less per guess down to 6/6 = 2. A fail = 1 for playing. */
  points: ({ solved, score }) => (solved ? Math.min(6, 8 - score) : 1),
  /** "4/6", "X/6", or "3/6 (hard mode)" */
  formatScore: ({ solved, score, details }) => `${solved ? score : 'X'}/6${details?.hardMode ? ' (hard mode)' : ''}`,
};
