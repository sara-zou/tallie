import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dailyPostMessage,
  dailyPostOffMessage,
  dailyPostSavedMessage,
  disclaimer,
  formatDay,
  formatDistribution,
  formatHour,
  formatLeaderboard,
  formatWeek,
  formatPuzzle,
  formatRecap,
  formatStats,
  gameNames,
  gamesMessage,
  helpMessage,
  invalidTimezoneMessage,
  noLeaderboardMessage,
  noStatsMessage,
  playMessage,
  recapUserIds,
  settingsMessage,
  submitMessage,
} from '../src/format.js';
import { connections } from '../src/games/connections.js';
import { krillion } from '../src/games/krillion.js';
import { wordle } from '../src/games/wordle.js';
import { getPeriod } from '../src/leaderboard.js';

const WORDLE_KEYS = ['1', '2', '3', '4', '5', '6', 'X'];
const EMPTY = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, X: 0 };
const bars = (distribution, keys = WORDLE_KEYS) =>
  formatDistribution({ ...EMPTY, ...distribution }, keys).split('\n').slice(1, -1);

test('formatPuzzle names the game and adds thousands separators', () => {
  assert.equal(formatPuzzle(wordle, 1993), 'Wordle #1,993');
  assert.equal(formatPuzzle(wordle, 42), 'Wordle #42');
  assert.equal(formatPuzzle(connections, 1273), 'Connections #1,273');
});

test('distribution: one row per key, in order, inside a code block', () => {
  const text = formatDistribution({ ...EMPTY, 3: 1 }, WORDLE_KEYS);
  assert.ok(text.startsWith('```\n') && text.endsWith('\n```'));
  assert.deepEqual(bars({ 3: 1 }).map((line) => line[0]), WORDLE_KEYS);
});

test('distribution: most common score gets the full bar, zero gets a stub', () => {
  const lines = bars({ 3: 6, 4: 3 });
  assert.equal(lines[2], `3 ${'█'.repeat(12)} 6`);
  assert.equal(lines[3], `4 ${'█'.repeat(6)} 3`);
  assert.equal(lines[0], '1 ▏ 0');
});

test('distribution: a small nonzero count still shows one block', () => {
  assert.equal(bars({ 4: 100, 6: 1 })[5], '6 █ 1');
});

test('distribution: labels of different lengths are padded so the bars line up', () => {
  const lines = formatDistribution({ '100–199': 2, '0–99': 1, X: 0 }, ['100–199', '0–99', 'X']).split('\n').slice(1, -1);
  assert.deepEqual(lines, [`100–199 ${'█'.repeat(12)} 2`, `0–99    ${'█'.repeat(6)} 1`, 'X       ▏ 0']);
});

test('distribution: uses the keys given, e.g. Connections mistakes', () => {
  const lines = bars({ 0: 2, 2: 1, X: 1 }, ['0', '1', '2', '3', 'X']);
  assert.deepEqual(lines.map((line) => line[0]), ['0', '1', '2', '3', 'X']);
  assert.equal(lines[0], `0 ${'█'.repeat(12)} 2`);
});

const STATS = {
  played: 4,
  winRate: 0.75,
  currentStreak: 4,
  currentWinStreak: 1,
  maxStreak: 4,
  maxWinStreak: 2,
};

test('formatStats wording', () => {
  const text = formatStats(wordle, { ...STATS, distribution: { ...EMPTY, 3: 2, 4: 1, X: 1 } });
  assert.match(text, /\*\*Played\*\* 4 · \*\*Win rate\*\* 75%/);
  assert.match(text, /\*\*Current streak\*\* 4 \(1 win in a row\)/);
  assert.match(text, /\*\*Best streak\*\* 4 \(2 wins in a row\)/);
  assert.match(text, /\*\*Guess distribution\*\*\n```\n1 ▏ 0/, 'includes the distribution');
});

test("formatStats uses the game's own win wording if it has one (Krillion)", () => {
  const distribution = { ...Object.fromEntries(krillion.scoreKeys.map((key) => [key, 0])), '300–399': 3, X: 1 };
  const text = formatStats(krillion, { ...STATS, distribution });
  assert.match(text, /\*\*Played\*\* 4 · \*\*Answered\*\* 75%/);
  assert.match(text, /\*\*Current streak\*\* 4 \(1 answered in a row\)/);
  assert.match(text, /\*\*Best streak\*\* 4 \(2 answered in a row\)/);
  assert.match(text, /\*\*Scores\*\*\n```\n600–700 ▏ 0/);
});

test('gameNames lists games with commas and "or"', () => {
  assert.equal(gameNames([wordle]), 'Wordle');
  assert.equal(gameNames([wordle, connections]), 'Wordle or Connections');
  assert.equal(gameNames(), 'Wordle, Connections, Krillion, or Poople');
});

test("formatStats uses the game's distribution title and rows", () => {
  const text = formatStats(connections, { ...STATS, distribution: { 0: 1, 1: 1, 2: 1, 3: 0, X: 1 } });
  assert.match(text, /\*\*Mistakes\*\*\n```\n0 /);
  assert.doesNotMatch(text, /\n6 /);
});

test('submitMessage for each outcome', () => {
  const result = { game: 'wordle', puzzleNumber: 1993, solved: true, score: 4, details: { hardMode: false } };
  assert.equal(
    submitMessage({ status: 'unrecognized' }),
    "I couldn't find a Wordle, Connections, Krillion, or Poople result in that. Paste the full share text from the game.",
  );
  assert.equal(submitMessage({ status: 'future', result }), "Wordle #1,993 isn't out yet.");
  assert.equal(submitMessage({ status: 'duplicate', result }), "You've already recorded Wordle #1,993.");
  assert.equal(submitMessage({ status: 'recorded', result }, '@sara'), '@sara recorded **Wordle #1,993**: 4/6');
});

test("submitMessage uses the game's own score wording", () => {
  const result = { game: 'connections', puzzleNumber: 1273, solved: true, score: 2, details: { groupsFound: 4 } };
  assert.equal(
    submitMessage({ status: 'recorded', result }, '@sara'),
    '@sara recorded **Connections #1,273**: solved with 2 mistakes',
  );
  assert.equal(submitMessage({ status: 'duplicate', result }), "You've already recorded Connections #1,273.");
});

test('noStatsMessage for self and others', () => {
  assert.equal(noStatsMessage(wordle, null), 'No Wordle results yet. Play with /wordle, then /submit.');
  assert.equal(noStatsMessage(wordle, 'alex'), "alex hasn't recorded any Wordle results yet.");
  assert.equal(noStatsMessage(connections, 'alex'), "alex hasn't recorded any Connections results yet.");
});

test('disclaimer names each publisher once', () => {
  assert.equal(disclaimer(), '-# Tallie is not affiliated with The New York Times, Krillion, or Poople.');
  assert.equal(disclaimer([{ publisher: 'A' }, { publisher: 'B' }, { publisher: 'A' }]), '-# Tallie is not affiliated with A or B.');
  assert.equal(disclaimer([{ publisher: 'A' }, { publisher: 'B' }, { publisher: 'C' }]), '-# Tallie is not affiliated with A, B, or C.');
});

test('playMessage', () => {
  assert.equal(
    playMessage(connections),
    "Here's today's Connections. When you're done, paste your result with /submit.\n" +
      '-# Tallie is not affiliated with The New York Times.',
  );
});

test('gamesMessage lists each puzzle, then the disclaimer for those games', () => {
  const text = gamesMessage([
    { game: wordle, puzzleNumber: 1998 },
    { game: krillion, puzzleNumber: 156 },
  ]);
  assert.equal(
    text,
    "**Today's puzzles**\nWordle #1,998\nKrillion #156\n\n" +
      'Play on the official sites below, then paste your result with /submit.\n' +
      '-# Tallie is not affiliated with The New York Times or Krillion.',
  );
});

test('helpMessage lists games, commands, and the disclaimer', () => {
  const text = helpMessage([{ name: 'ping', description: 'Check that Tallie is online' }]);
  assert.match(text, /^Tallie tracks your daily puzzle results\. Games: Wordle, Connections, Krillion, Poople\./);
  assert.match(text, /\*\*\/ping\*\*: Check that Tallie is online/);
  assert.match(text, /-# Tallie is not affiliated with The New York Times, Krillion, or Poople\.$/);
});

const names = new Map([['a', 'Ada'], ['b', 'Bo'], ['z', 'Zed']]);
const entry = (userId, rank, points, played) => ({ userId, rank, points, played });
const thisWeek = { period: getPeriod('this-week'), start: new Date('2026-11-30T00:00:00Z') };
const allTime = { period: getPeriod('all-time'), start: null };

test('formatLeaderboard: one line per player, shared ranks, the asking user after a gap', () => {
  const { title, description, footer } = formatLeaderboard(
    { game: null, ...thisWeek, top: [entry('a', 1, 12, 2), entry('b', 1, 12, 2)], me: entry('z', 11, 1, 1) },
    names,
  );
  assert.equal(title, 'Leaderboard: this week');
  assert.deepEqual(description.split('\n'), [
    '**1.** Ada: 12 points (2 played)',
    '**1.** Bo: 12 points (2 played)',
    '…',
    '**11.** Zed: 1 point (1 played)',
  ]);
  assert.equal(footer, 'Nov 30 – Dec 6 (UTC) · All games combined: Wordle, Connections, Krillion, Poople.');
});

test('formatLeaderboard: titles and footers by game and period', () => {
  const board = (game, when) => formatLeaderboard({ game, ...when, top: [entry('a', 1, 6, 1)], me: null }, names);
  assert.deepEqual(board(wordle, thisWeek), { title: 'Wordle leaderboard: this week', description: '**1.** Ada: 6 points (1 played)', footer: 'Nov 30 – Dec 6 (UTC)' });
  assert.equal(board(wordle, allTime).title, 'Wordle leaderboard: all time');
  assert.equal(board(wordle, allTime).footer, null);
  assert.equal(board(null, allTime).footer, 'All games combined: Wordle, Connections, Krillion, Poople.');
  assert.equal(board(null, { period: getPeriod('last-week'), start: thisWeek.start }).title, 'Leaderboard: last week');
});

test('formatWeek: Monday to Sunday, across a month and a year', () => {
  assert.equal(formatWeek(new Date('2026-11-30T00:00:00Z')), 'Nov 30 – Dec 6 (UTC)');
  assert.equal(formatWeek(new Date('2026-12-28T00:00:00Z')), 'Dec 28 – Jan 3 (UTC)');
});

test('noLeaderboardMessage names the game and period', () => {
  const message = (game, period) => noLeaderboardMessage({ game, period: getPeriod(period) });
  assert.equal(message(wordle, 'last-week'), 'Nobody here has recorded a Wordle result last week. Use /submit to get on the board.');
  assert.equal(message(null, 'this-week'), 'Nobody here has recorded a result this week. Use /submit to get on the board.');
  assert.equal(message(null, 'all-time'), 'Nobody here has recorded a result yet. Use /submit to get on the board.');
});

test('formatHour gives the 24-hour time and a friendly word', () => {
  assert.equal(formatHour(0), '0:00 (midnight)');
  assert.equal(formatHour(9), '9:00 (9am)');
  assert.equal(formatHour(12), '12:00 (noon)');
  assert.equal(formatHour(17), '17:00 (5pm)');
  assert.equal(formatHour(23), '23:00 (11pm)');
});

const dailyOn = { dailyChannelId: '123', dailyHour: 9, timezone: 'America/New_York', lastPostedDate: null };

test('settingsMessage shows the daily post on or off, and the timezone', () => {
  assert.equal(
    settingsMessage(dailyOn),
    '**Daily post:** <#123> every day at 9:00 (9am), America/New_York time\n**Timezone:** America/New_York',
  );
  assert.equal(
    settingsMessage({ ...dailyOn, dailyChannelId: null }),
    '**Daily post:** off. Turn it on with /settings daily.\n**Timezone:** America/New_York',
  );
});

test('dailyPostSavedMessage warns when Tallie cannot post in the channel', () => {
  const outcome = { settings: dailyOn, firstPost: 'tomorrow' };
  assert.equal(
    dailyPostSavedMessage(outcome),
    'Daily post is on: <#123> every day at 9:00 (9am), America/New_York time. First post: tomorrow.',
  );
  assert.match(dailyPostSavedMessage(outcome, false), /\nI can't send messages in <#123>\./);
});

test('settings error and off messages', () => {
  assert.match(invalidTimezoneMessage('Mars/Olympus'), /^`Mars\/Olympus` isn't a timezone I know\./);
  assert.match(dailyPostOffMessage(), /^Daily post is off\./);
});

test('formatDay', () => {
  assert.equal(formatDay('2026-12-19'), 'Saturday, Dec 19');
  assert.equal(formatDay('2027-01-01'), 'Friday, Jan 1');
});

const won = (userId, score, details = {}) => ({ userId, solved: true, score, details });
const recap = [
  { game: wordle, puzzleNumber: 2008, results: [won('a', 3), won('b', 4, { hardMode: true }), { userId: 'z', solved: false, score: null, details: {} }] },
  { game: connections, puzzleNumber: 1286, results: [won('b', 0, { groupsFound: 4 })] },
  { game: krillion, puzzleNumber: 155, results: [] },
];

test('formatRecap: each game best first, then the games nobody played', () => {
  assert.equal(
    formatRecap(recap, names),
    '**Yesterday in this server**\n' +
      '**Wordle #2,008**\nAda: 3/6\nBo: 4/6 (hard mode)\nZed: X/6\n' +
      '**Connections #1,286**\nBo: perfect, no mistakes\n' +
      'Nobody played Krillion.',
  );
});

test('formatRecap: names missing from the map become mentions', () => {
  assert.match(formatRecap([{ game: wordle, puzzleNumber: 1, results: [won('42', 3)] }], new Map()), /<@42>: 3\/6/);
});

test('formatRecap lists 5 players per game and counts the rest', () => {
  const results = ['1', '2', '3', '4', '5', '6', '7'].map((id) => won(id, 3));
  const text = formatRecap([{ game: wordle, puzzleNumber: 1, results }], new Map());
  assert.match(text, /<@5>: 3\/6\n…and 2 more$/);
  assert.doesNotMatch(text, /<@6>/);
  assert.deepEqual(recapUserIds([{ game: wordle, puzzleNumber: 1, results }]), ['1', '2', '3', '4', '5']);
});

test('recapUserIds: each shown player once, across games', () => {
  assert.deepEqual(recapUserIds(recap), ['a', 'b', 'z']);
});

test('formatRecap when nobody played anything', () => {
  const empty = recap.map((r) => ({ ...r, results: [] }));
  assert.equal(formatRecap(empty, names), "**Yesterday in this server**\nNobody here recorded yesterday's puzzles.");
});

test('dailyPostMessage: dated title and puzzles, then the recap, then how to play', () => {
  const puzzles = [{ game: wordle, puzzleNumber: 2009 }];
  const wordleRecap = [{ game: wordle, puzzleNumber: 2008, results: [won('a', 3)] }];
  assert.equal(
    dailyPostMessage('2026-12-19', puzzles, wordleRecap, names),
    "**Saturday, Dec 19**: today's puzzles\nWordle #2,009\n\n" +
      '**Yesterday in this server**\n**Wordle #2,008**\nAda: 3/6\n\n' +
      'Play on the official sites below, then paste your result with /submit.\n' +
      '-# Tallie is not affiliated with The New York Times.',
  );
});
