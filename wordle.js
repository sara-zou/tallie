// Wordle share-text parsing and puzzle-number math. No Discord or database code here.

export const WORDLE_URL = 'https://www.nytimes.com/games/wordle/index.html';

const DAY_MS = 24 * 60 * 60 * 1000;
const EPOCH = Date.UTC(2021, 5, 19); // Wordle #0 (verified: #1993 = 2026-12-03)
const MAX_AHEAD = 1; // players east of UTC can be one puzzle ahead

// g = correct, y = wrong spot, . = not in word. High-contrast mode uses 🟧/🟦.
const SQUARES = { '🟩': 'g', '🟧': 'g', '🟨': 'y', '🟦': 'y', '⬛': '.', '⬜': '.' };

// "Wordle 1,993 4/6" with optional "*" for hard mode. Number may use , or . as a separator.
const HEADER = /(?:^|\s)Wordle\s+(\d{1,3}(?:[,.]\d{3})+|\d+)\s+([1-6X])\/6(\*)?(?=\s|$)/gi;

/** Today's puzzle number, by UTC date. */
export function currentPuzzleNumber(now = new Date()) {
  return Math.floor((now.getTime() - EPOCH) / DAY_MS);
}

/** True if the puzzle can't have been released anywhere yet. */
export function isFuturePuzzle(puzzleNumber, today) {
  return puzzleNumber > today + MAX_AHEAD;
}

/**
 * Parse Wordle share text. Returns the first valid result in the text, or null.
 * { game: 'wordle', puzzleNumber, solved, score (null on a fail), hardMode }
 */
export function parseWordle(text) {
  const clean = text.replace(/️/g, ''); // invisible emoji modifier some platforms add after ⬛/⬜

  for (const match of clean.matchAll(HEADER)) {
    const rows = readGrid(clean.slice(match.index + match[0].length));
    const result = rows && buildResult(match, rows);
    if (result) return result;
  }
  return null;
}

// Squares right after the header, split into rows of 5. Ignores whitespace and line breaks,
// so it works for normal multi-line pastes and for slash-command input where newlines become spaces.
// Stops at the first character that isn't a square. Returns null if the squares don't form whole rows.
function readGrid(rest) {
  const squares = [];
  for (const ch of rest) {
    if (/\s/.test(ch)) continue;
    if (!(ch in SQUARES)) break;
    squares.push(SQUARES[ch]);
  }
  if (squares.length === 0 || squares.length % 5 !== 0) return null;

  const rows = [];
  for (let i = 0; i < squares.length; i += 5) rows.push(squares.slice(i, i + 5).join(''));
  return rows;
}

function buildResult([, number, scoreText, star], rows) {
  const solved = scoreText.toUpperCase() !== 'X';
  const score = solved ? Number(scoreText) : null;

  // The grid must agree with the header.
  if (rows.length !== (solved ? score : 6)) return null;
  const solvedAt = rows.indexOf('ggggg');
  if (solved ? solvedAt !== rows.length - 1 : solvedAt !== -1) return null;

  return {
    game: 'wordle',
    puzzleNumber: Number(number.replace(/[,.]/g, '')),
    solved,
    score,
    hardMode: Boolean(star),
  };
}
