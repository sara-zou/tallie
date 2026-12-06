// Rules shared by every daily puzzle: puzzle numbering and reading share text.
// Knows nothing about any one game. No Discord or database code here.

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_AHEAD = 1; // players east of UTC can be one puzzle ahead

/** The puzzle number on `now`'s UTC date, for a game whose puzzle #0 falls on `epoch` (a UTC timestamp). */
export function puzzleNumberOn(epoch, now = new Date()) {
  return Math.floor((now.getTime() - epoch) / DAY_MS);
}

/** Midnight UTC on the Monday that starts a week: this week (weeksAgo 0), last week (1), and so on. */
export function weekStart(weeksAgo = 0, now = new Date()) {
  const daysSinceMonday = (now.getUTCDay() + 6) % 7; // getUTCDay: Sunday = 0
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysSinceMonday - 7 * weeksAgo));
}

/** The puzzle numbers in the Monday-to-Sunday week starting at `start`, given the game's currentPuzzleNumber. */
export function weekPuzzles(currentPuzzleNumber, start) {
  const from = currentPuzzleNumber(start);
  return { from, to: from + 6 };
}

/** True if the puzzle can't have been released anywhere yet. */
export function isFuturePuzzle(puzzleNumber, today) {
  return puzzleNumber > today + MAX_AHEAD;
}

/**
 * The first valid result in share text, or null.
 * header: a global regex for the game's header line.
 * grid: { squares: { emoji: value }, width } describing the emoji grid after the header.
 * build(match, rows): turns a header match and its grid into a result, or null if they don't agree.
 */
export function parseFirst(text, header, grid, build) {
  const clean = text.replace(/️/g, ''); // invisible emoji modifier some platforms add

  for (const match of clean.matchAll(header)) {
    const rows = readGrid(clean.slice(match.index + match[0].length), grid);
    const result = rows && build(match, rows);
    if (result) return result;
  }
  return null;
}

// Squares at the start of `text`, split into rows of `width` values. Ignores whitespace and line breaks,
// so it works for normal multi-line pastes and for slash-command input where newlines become spaces.
// Stops at the first character that isn't a square. Returns null if the squares don't form whole rows.
function readGrid(text, { squares, width }) {
  const values = [];
  for (const ch of text) {
    if (/\s/.test(ch)) continue;
    if (!(ch in squares)) break;
    values.push(squares[ch]);
  }
  if (values.length === 0 || values.length % width !== 0) return null;

  const rows = [];
  for (let i = 0; i < values.length; i += width) rows.push(values.slice(i, i + width));
  return rows;
}

/** A number from share text, which may use , or . as a thousands separator. */
export function parseNumber(text) {
  return Number(text.replace(/[,.]/g, ''));
}
