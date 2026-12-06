// Connections share-text rules and puzzle numbering. No Discord or database code here.
import { parseFirst, parseNumber, puzzleNumberOn } from './puzzle.js';

export const CONNECTIONS_URL = 'https://www.nytimes.com/games/connections';

const EPOCH = Date.UTC(2023, 5, 11); // Connections #0, so #1 = 2023-06-12 (verified: #1273 = 2026-12-05)
const MAX_MISTAKES = 4;

const GRID = { squares: { '🟨': 'yellow', '🟩': 'green', '🟦': 'blue', '🟪': 'purple' }, width: 4 };

// "Connections Puzzle #1,273". Lines may be joined by any whitespace. Number may use , or . as a separator.
const HEADER = /(?:^|\s)Connections\s+Puzzle\s+#(\d{1,3}(?:[,.]\d{3})+|\d+)(?=\s|$)/gi;

/** Today's puzzle number, by UTC date. */
export function currentPuzzleNumber(now = new Date()) {
  return puzzleNumberOn(EPOCH, now);
}

/**
 * Parse Connections share text. Returns the first valid result in the text, or null.
 * { game: 'connections', puzzleNumber, solved, score (mistakes, null on a fail),
 *   details: { groupsFound, order (group colors in the order they were found) } }
 */
export function parseConnections(text) {
  return parseFirst(text, HEADER, GRID, buildResult);
}

const isGroup = (row) => row.every((color) => color === row[0]);

// A row of one color is a found group; any other row is a mistake.
// Solved: all 4 groups found with at most 3 mistakes, ending on a group.
// Failed: the 4th mistake ends the game, so it's the last row.
function buildResult([, number], rows) {
  const order = rows.filter(isGroup).map((row) => row[0]);
  const mistakes = rows.length - order.length;

  if (new Set(order).size !== order.length) return null; // same group twice
  const lastIsGroup = isGroup(rows.at(-1));
  const solved = order.length === 4 && mistakes < MAX_MISTAKES && lastIsGroup;
  const failed = order.length < 4 && mistakes === MAX_MISTAKES && !lastIsGroup;
  if (!solved && !failed) return null;

  return {
    game: 'connections',
    puzzleNumber: parseNumber(number),
    solved,
    score: solved ? mistakes : null,
    details: { groupsFound: order.length, order },
  };
}

/** Everything the rest of Tallie needs to know about Connections. */
export const connections = {
  id: 'connections', // stored in results.game
  name: 'Connections',
  publisher: 'The New York Times', // for the "not affiliated with" disclaimer
  url: CONNECTIONS_URL,
  parse: parseConnections,
  currentPuzzleNumber,
  scoreKeys: ['0', '1', '2', '3'], // mistakes; a fail is always 'X'
  distributionTitle: 'Mistakes',
  /** Leaderboard points: 0 mistakes = 6, one less per mistake down to 3 mistakes = 3. A fail = 1 for playing. */
  points: ({ solved, score }) => (solved ? 6 - score : 1),
  /** "perfect, no mistakes", "solved with 2 mistakes", or "not solved (2/4 groups)" */
  formatScore: ({ solved, score, details }) => {
    if (!solved) return `not solved (${details.groupsFound}/4 groups)`;
    if (score === 0) return 'perfect, no mistakes';
    return `solved with ${score} mistake${score === 1 ? '' : 's'}`;
  },
};
