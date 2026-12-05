// One function per thing Tallie does. Combines logic and storage, returns plain outcomes.
// Callers (slash commands, later auto-detect) decide how to show the outcome. No discord.js here.
import { addResult, getResults } from './db.js';
import { computeStats } from './stats.js';
import { isFuturePuzzle } from './games/puzzle.js';
import { currentPuzzleNumber, parseWordle } from './games/wordle.js';

/**
 * Parse share text and record it.
 * Returns { status: 'recorded' | 'duplicate' | 'future' | 'unrecognized', result? }
 */
export function submitResult(text, userId, guildId) {
  const result = parseWordle(text);
  if (!result) return { status: 'unrecognized' };
  if (isFuturePuzzle(result.puzzleNumber, currentPuzzleNumber())) return { status: 'future', result };
  if (addResult(result, userId, guildId) === 'duplicate') return { status: 'duplicate', result };
  return { status: 'recorded', result };
}

/** A user's Wordle stats, or null if they haven't recorded anything. */
export function getStats(userId) {
  const results = getResults(userId, 'wordle');
  return results.length ? computeStats(results, currentPuzzleNumber()) : null;
}
