// One function per thing Tallie does. Combines logic and storage, returns plain outcomes.
// Callers (slash commands, later auto-detect) decide how to show the outcome. No discord.js here.
import { addResult, getLatestGame, getResults } from './db.js';
import { isFuturePuzzle } from './games/puzzle.js';
import { GAMES, getGame, parseAnyGame } from './games/registry.js';
import { computeStats } from './stats.js';

/**
 * Parse share text from any supported game and record it.
 * Returns { status: 'recorded' | 'duplicate' | 'future' | 'unrecognized', result? }
 * result.game says which game it was.
 */
export function submitResult(text, userId, guildId) {
  const result = parseAnyGame(text);
  if (!result) return { status: 'unrecognized' };
  const game = getGame(result.game);
  if (isFuturePuzzle(result.puzzleNumber, game.currentPuzzleNumber())) return { status: 'future', result };
  if (addResult(result, userId, guildId) === 'duplicate') return { status: 'duplicate', result };
  return { status: 'recorded', result };
}

/**
 * A user's stats for one game. gameId is optional: without it, uses the game they submitted most recently
 * (or the first game, if they haven't submitted anything).
 * Returns { game, stats }, where stats is null if they have no results for that game.
 */
export function getStats(userId, gameId) {
  const game = getGame(gameId ?? getLatestGame(userId)) ?? GAMES[0];
  const results = getResults(userId, game.id);
  return { game, stats: results.length ? computeStats(results, game.currentPuzzleNumber(), game.scoreKeys) : null };
}
