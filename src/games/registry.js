// The games Tallie supports. To add a game, write games/<game>.js and list it here.
import { connections } from './connections.js';
import { krillion } from './krillion.js';
import { poople } from './poople.js';
import { wordle } from './wordle.js';

export const GAMES = [wordle, connections, krillion, poople];

const byId = new Map(GAMES.map((game) => [game.id, game]));

/** A game by its id ('wordle'), or undefined. */
export function getGame(id) {
  return byId.get(id);
}

/** Each game with its current puzzle number: [{ game, puzzleNumber }], in GAMES order. */
export function todaysPuzzles(now = new Date()) {
  return GAMES.map((game) => ({ game, puzzleNumber: game.currentPuzzleNumber(now) }));
}

/** The first result any game recognizes in the text, trying games in GAMES order, or null. */
export function parseAnyGame(text) {
  for (const game of GAMES) {
    const result = game.parse(text);
    if (result) return result;
  }
  return null;
}
