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
