// Turns results and stats into display text (Discord markdown). No discord.js or database code here.
import { GAMES, getGame } from './games/registry.js';

const BAR_WIDTH = 12;

const orList = (items) => new Intl.ListFormat('en', { type: 'disjunction' }).format(items);

/** "Wordle, Connections, or Krillion" */
export function gameNames(games = GAMES) {
  return orList(games.map((game) => game.name));
}

// How /stats words wins, unless the game gives its own winWords (Krillion: a game with any answers counts).
const WIN_WORDS = { rate: 'Win rate', inARow: (n) => `${n} ${n === 1 ? 'win' : 'wins'} in a row` };

/** "Wordle #1,993" */
export function formatPuzzle(game, puzzleNumber) {
  return `${game.name} #${puzzleNumber.toLocaleString('en-US')}`;
}

/** "-# Tallie is not affiliated with X." for the given games' publishers. Discord shows -# lines as small print. */
export function disclaimer(games = GAMES) {
  const publishers = [...new Set(games.map((game) => game.publisher))];
  return `-# Tallie is not affiliated with ${orList(publishers)}.`;
}

/** Reply text for a game's link command. */
export function playMessage(game) {
  return `Here's today's ${game.name}. When you're done, paste your result with /submit.\n${disclaimer([game])}`;
}

const PLAY_LINE = 'Play on the official sites below, then paste your result with /submit.';
const puzzleLines = (puzzles) => puzzles.map(({ game, puzzleNumber }) => formatPuzzle(game, puzzleNumber)).join('\n');

/** Reply text for /games. puzzles: [{ game, puzzleNumber }], as todaysPuzzles gives them. */
export function gamesMessage(puzzles) {
  const games = puzzles.map(({ game }) => game);
  return `**Today's puzzles**\n${puzzleLines(puzzles)}\n\n${PLAY_LINE}\n${disclaimer(games)}`;
}

/** "Saturday, Dec 19" for a 'YYYY-MM-DD' date. */
export function formatDay(date) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

// The most players the daily recap lists per game; the rest are counted ("…and 3 more").
const RECAP_PLAYERS = 5;

/** The user IDs the recap names, so the caller can look up only those. recap: from getDueDailyPosts. */
export function recapUserIds(recap) {
  return [...new Set(recap.flatMap(({ results }) => results.slice(0, RECAP_PLAYERS).map((r) => r.userId)))];
}

/** "Yesterday in this server": each game's results, best first, then the games nobody played. */
export function formatRecap(recap, names) {
  const played = recap.filter(({ results }) => results.length);
  if (!played.length) return "**Yesterday in this server**\nNobody here recorded yesterday's puzzles.";

  const sections = played.map(({ game, puzzleNumber, results }) => {
    const lines = results
      .slice(0, RECAP_PLAYERS)
      .map((result) => `${names.get(result.userId) ?? `<@${result.userId}>`}: ${game.formatScore(result)}`);
    if (results.length > RECAP_PLAYERS) lines.push(`…and ${results.length - RECAP_PLAYERS} more`);
    return `**${formatPuzzle(game, puzzleNumber)}**\n${lines.join('\n')}`;
  });
  const unplayed = recap.filter(({ results }) => !results.length).map(({ game }) => game.name);
  if (unplayed.length) sections.push(`Nobody played ${orList(unplayed)}.`);
  return `**Yesterday in this server**\n${sections.join('\n')}`;
}

/**
 * The daily post: today's puzzles, then yesterday's recap. date: 'YYYY-MM-DD' on the server's clock.
 * puzzles, recap: from getDueDailyPosts. names: Map of userId -> display name (missing ones become mentions).
 */
export function dailyPostMessage(date, puzzles, recap, names = new Map()) {
  const games = puzzles.map(({ game }) => game);
  return [
    `**${formatDay(date)}**: today's puzzles\n${puzzleLines(puzzles)}`,
    formatRecap(recap, names),
    `${PLAY_LINE}\n${disclaimer(games)}`,
  ].join('\n\n');
}

/** Reply text for /help. commands: [{ name, description }] */
export function helpMessage(commands) {
  const lines = commands.map((c) => `**/${c.name}**: ${c.description}`);
  const games = GAMES.map((game) => game.name).join(', ');
  return `Tallie tracks your daily puzzle results. Games: ${games}.\n\n${lines.join('\n')}\n\n${disclaimer()}`;
}

/** Reply text for a submitResult outcome. `who` is how to name the user in the public "recorded" message. */
export function submitMessage({ status, result }, who) {
  if (status === 'unrecognized') {
    return `I couldn't find a ${gameNames()} result in that. Paste the full share text from the game.`;
  }
  const game = getGame(result.game);
  const puzzle = formatPuzzle(game, result.puzzleNumber);
  if (status === 'future') return `${puzzle} isn't out yet.`;
  if (status === 'duplicate') return `You've already recorded ${puzzle}.`;
  return `${who} recorded **${puzzle}**: ${game.formatScore(result)}`;
}

/** Reply when there are no results. `name` is null when the user asked about themselves. */
export function noStatsMessage(game, name) {
  return name
    ? `${name} hasn't recorded any ${game.name} results yet.`
    : `No ${game.name} results yet. Play with /${game.id}, then /submit.`;
}

/** The body of the /stats embed. */
export function formatStats(game, s) {
  const { rate, inARow } = game.winWords ?? WIN_WORDS;
  return [
    `**Played** ${s.played} · **${rate}** ${Math.round(s.winRate * 100)}%`,
    `**Current streak** ${s.currentStreak} (${inARow(s.currentWinStreak)})`,
    `**Best streak** ${s.maxStreak} (${inARow(s.maxWinStreak)})`,
    '',
    `**${game.distributionTitle}**`,
    formatDistribution(s.distribution, [...game.scoreKeys, 'X']),
  ].join('\n');
}

/** Text bars, one per key in order, scaled to the most common score, in a code block so they line up. */
export function formatDistribution(distribution, keys) {
  const max = Math.max(...keys.map((key) => distribution[key]));
  const width = Math.max(...keys.map((key) => key.length)); // pad labels like '0–99' and '600–700' to line up
  const lines = keys.map((key) => {
    const n = distribution[key];
    const bar = n === 0 ? '▏' : '█'.repeat(Math.max(1, Math.round((n / max) * BAR_WIDTH)));
    return `${key.padEnd(width)} ${bar} ${n}`;
  });
  return '```\n' + lines.join('\n') + '\n```';
}

/**
 * The /leaderboard embed: { title, description, footer (null if none) }.
 * board: from getLeaderboard. names: Map of userId -> display name.
 */
export function formatLeaderboard({ game, period, start, top, me }, names) {
  // "**1.**" rather than "1." so Discord doesn't turn it into a numbered list and renumber shared ranks.
  const line = ({ userId, rank, points, played }) =>
    `**${rank}.** ${names.get(userId)}: ${points} ${points === 1 ? 'point' : 'points'} (${played} played)`;
  const lines = top.map(line);
  if (me) lines.push('…', line(me));

  return {
    title: `${game ? `${game.name} leaderboard` : 'Leaderboard'}: ${period.name.toLowerCase()}`,
    description: lines.join('\n'),
    footer:
      [start && formatWeek(start), !game && `All games combined: ${GAMES.map((g) => g.name).join(', ')}.`]
        .filter(Boolean)
        .join(' · ') || null,
  };
}

/** "Nov 30 – Dec 6 (UTC)" for the week starting on Monday `start`. */
export function formatWeek(start) {
  const day = (date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);
  return `${day(start)} – ${day(end)} (UTC)`;
}

/** Reply when a leaderboard has nobody on it. */
export function noLeaderboardMessage({ game, period }) {
  const when = period.weeksAgo === null ? 'yet' : period.name.toLowerCase();
  return `Nobody here has recorded ${game ? `a ${game.name} result` : 'a result'} ${when}. Use /submit to get on the board.`;
}

/** "9:00 (9am)", "0:00 (midnight)", "12:00 (noon)", "17:00 (5pm)" */
export function formatHour(hour) {
  const words = hour === 0 ? 'midnight' : hour === 12 ? 'noon' : `${hour % 12}${hour < 12 ? 'am' : 'pm'}`;
  return `${hour}:00 (${words})`;
}

const dailyPostLine = ({ dailyChannelId, dailyHour, timezone }) =>
  `<#${dailyChannelId}> every day at ${formatHour(dailyHour)}, ${timezone} time`;

/** Reply text for /settings show. settings: from getSettings. */
export function settingsMessage(settings) {
  const daily = settings.dailyChannelId ? dailyPostLine(settings) : 'off. Turn it on with /settings daily.';
  return `**Daily post:** ${daily}\n**Timezone:** ${settings.timezone}`;
}

/**
 * Reply after /settings daily. { settings, firstPost }: from setDailyPost.
 * canPost: false if Tallie can't send messages in the channel.
 */
export function dailyPostSavedMessage({ settings, firstPost }, canPost = true) {
  const text = `Daily post is on: ${dailyPostLine(settings)}. First post: ${firstPost}.`;
  if (canPost) return text;
  return `${text}\nI can't send messages in <#${settings.dailyChannelId}>. Give me the View Channel and Send Messages permissions there, or the post won't go out.`;
}

/** Reply when /settings daily gets a timezone that doesn't exist. */
export function invalidTimezoneMessage(timezone) {
  return `\`${timezone}\` isn't a timezone I know. Pick one from the suggestions as you type, like \`America/New_York\` or \`Europe/London\`.`;
}

/** Reply after /settings daily-off. */
export function dailyPostOffMessage() {
  return 'Daily post is off. Your hour and timezone are saved for when you turn it back on.';
}
