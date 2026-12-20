// One function per thing Tallie does. Combines logic and storage, returns plain outcomes.
// Callers (slash commands, later auto-detect) decide how to show the outcome. No discord.js here.
import {
  addResult,
  addUserGuild,
  disableDailyPost,
  getGuildResults,
  getGuildSettings,
  getLatestGame,
  getResults,
  saveDailyPost,
} from './db.js';
import { isFuturePuzzle, weekPuzzles, weekStart } from './games/puzzle.js';
import { GAMES, getGame, parseAnyGame } from './games/registry.js';
import { getPeriod, PERIODS, rankPlayers, topWithUser } from './leaderboard.js';
import { normalizeTimezone } from './schedule.js';
import { computeStats } from './stats.js';

/**
 * Parse share text from any supported game and record it.
 * Returns { status: 'recorded' | 'duplicate' | 'future' | 'unrecognized', result? }
 * result.game says which game it was.
 * Any submit in a server, even one that isn't recorded, puts the user on that server's leaderboard.
 */
export function submitResult(text, userId, guildId) {
  if (guildId) addUserGuild(userId, guildId);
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
  return { game, stats: results.length ? computeStats(results, game.currentPuzzleNumber(), game) : null };
}

/**
 * A server's leaderboard, as seen by userId. Asking puts userId on this server's board.
 * gameId: one game, or null for all games combined. periodId: a PERIODS id, or null for this week.
 * Weeks go by puzzle number, so a late submission counts toward the week its puzzle came out.
 * Returns { game (null if combined), period, start (the week's Monday, null for all time),
 *   top: [{ userId, points, played, rank }], me (userId's entry if ranked below top, else null) }
 */
export function getLeaderboard(guildId, userId, gameId, periodId) {
  addUserGuild(userId, guildId);
  const game = gameId ? getGame(gameId) : null;
  const period = getPeriod(periodId) ?? PERIODS[0];
  const start = period.weeksAgo === null ? null : weekStart(period.weeksAgo);

  // Each game numbers its puzzles differently, so each gets its own range for the week.
  const results = (game ? [game] : GAMES).flatMap((g) => {
    const { from, to } = start ? weekPuzzles(g.currentPuzzleNumber, start) : {};
    return getGuildResults(guildId, g.id, from, to).map((r) => ({ userId: r.userId, points: g.points(r) }));
  });
  return { game, period, start, ...topWithUser(rankPlayers(results), userId) };
}

// What a server gets before it changes anything.
const DEFAULT_SETTINGS = { dailyChannelId: null, dailyHour: 9, timezone: 'UTC', lastPostedDate: null };

/** A server's settings: { dailyChannelId (null: daily post off), dailyHour, timezone, lastPostedDate }. */
export function getSettings(guildId) {
  return getGuildSettings(guildId) ?? DEFAULT_SETTINGS;
}

/**
 * Turn on the daily post in a channel. hour and timezone are optional: left out, they keep their saved
 * values (or the defaults). Returns { status: 'saved', settings } or { status: 'invalid-timezone', timezone }.
 */
export function setDailyPost(guildId, { channelId, hour = null, timezone = null }) {
  const current = getSettings(guildId);
  const tz = timezone === null ? current.timezone : normalizeTimezone(timezone);
  if (!tz) return { status: 'invalid-timezone', timezone };
  saveDailyPost(guildId, { dailyChannelId: channelId, dailyHour: hour ?? current.dailyHour, timezone: tz });
  return { status: 'saved', settings: getSettings(guildId) };
}

/** Turn off the daily post. Hour and timezone are kept for next time. */
export function turnOffDailyPost(guildId) {
  disableDailyPost(guildId);
}
