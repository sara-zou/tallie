import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:'; // db.js opens lazily, so this applies before the first query

const {
  getDueDailyPosts,
  getLeaderboard,
  getSettings,
  getStats,
  markDailyPosted,
  previewDailyPost,
  setDailyPost,
  submitResult,
  turnOffDailyPost,
} = await import('../src/service.js');
const { currentPuzzleNumber } = await import('../src/games/wordle.js');
const connections = await import('../src/games/connections.js');
const krillion = await import('../src/games/krillion.js');
const { getResults } = await import('../src/db.js');
const { weekPuzzles, weekStart } = await import('../src/games/puzzle.js');

const today = currentPuzzleNumber();
const share = (n) => `Wordle ${n} 1/6\n\n🟩🟩🟩🟩🟩`;

test('unrecognized text is not recorded', () => {
  assert.deepEqual(submitResult('hello', 'u1', 'g1'), { status: 'unrecognized' });
});

test('records a result, then reports the same puzzle as a duplicate', () => {
  assert.equal(submitResult(share(today), 'u1', 'g1').status, 'recorded');
  assert.equal(submitResult(share(today), 'u1', 'g1').status, 'duplicate');
  assert.equal(submitResult(share(today), 'u1', 'g2').status, 'duplicate', 'duplicate across servers too');
  assert.equal(submitResult(share(today), 'u2', 'g1').status, 'recorded', 'other users are independent');
});

test('rejects puzzles more than one ahead, accepts one ahead and the past', () => {
  assert.equal(submitResult(share(today + 2), 'u3', 'g1').status, 'future');
  assert.equal(submitResult(share(today + 1), 'u3', 'g1').status, 'recorded');
  assert.equal(submitResult(share(today - 30), 'u3', 'g1').status, 'recorded');
});

test('getStats: null with no results, otherwise stats from recorded results', () => {
  assert.equal(getStats('nobody', 'wordle').stats, null);

  submitResult(share(today - 1), 'u4', 'g1');
  submitResult(share(today), 'u4', 'g1');
  const { stats } = getStats('u4', 'wordle');
  assert.equal(stats.played, 2);
  assert.equal(stats.currentStreak, 2);
  assert.equal(stats.distribution[1], 2);
});

test('game-specific details are stored and read back', () => {
  submitResult(`Wordle ${today} 1/6*\n\n🟩🟩🟩🟩🟩`, 'u5', 'g1');
  submitResult(share(today - 1), 'u5', 'g1');
  const results = getResults('u5', 'wordle');
  assert.deepEqual(results.map((r) => r.details), [{ hardMode: false }, { hardMode: true }]);
});

const connectionsToday = connections.currentPuzzleNumber();
const perfect = (n) => `Connections\nPuzzle #${n}\n🟪🟪🟪🟪\n🟦🟦🟦🟦\n🟩🟩🟩🟩\n🟨🟨🟨🟨`;

test('records Connections, with the same rules as Wordle', () => {
  const outcome = submitResult(perfect(connectionsToday), 'c1', 'g1');
  assert.equal(outcome.status, 'recorded');
  assert.equal(outcome.result.game, 'connections');
  assert.equal(submitResult(perfect(connectionsToday), 'c1', 'g1').status, 'duplicate');
  assert.equal(submitResult(perfect(connectionsToday + 2), 'c1', 'g1').status, 'future', 'uses Connections numbering');
});

test('records Krillion: score, tier counts, and stats grouped into score ranges', () => {
  const k = (n, score, row) => `Krillion #${n} 🦐\n${score}\n\n${row}`;
  const kToday = krillion.currentPuzzleNumber();
  assert.equal(submitResult(k(kToday, 345, '⬛🐟🦑🏮🌟🫧🦑'), 'k1', 'g1').status, 'recorded');
  assert.equal(submitResult(k(kToday, 345, '⬛🐟🦑🏮🌟🫧🦑'), 'k1', 'g1').status, 'duplicate');
  assert.equal(submitResult(k(kToday + 2, 260, '🫧🫧🐟🐟🦑🦑🦑'), 'k1', 'g1').status, 'future');
  submitResult(k(kToday - 1, 260, '🫧🫧🐟🐟🦑🦑🦑'), 'k1', 'g1');

  assert.deepEqual(getResults('k1', 'krillion').find((r) => r.score === 345).details, { blank: 1, bubble: 1, fish: 1, squid: 2, lantern: 1, star: 1 });
  const { game, stats } = getStats('k1');
  assert.equal(game.id, 'krillion');
  assert.equal(stats.currentStreak, 2);
  assert.equal(stats.distribution['300–399'], 1);
  assert.equal(stats.distribution['200–299'], 1);
});

test('the same puzzle number in different games is not a duplicate', () => {
  assert.equal(submitResult(share(1000), 'c2', 'g1').status, 'recorded');
  assert.equal(submitResult(perfect(1000), 'c2', 'g1').status, 'recorded');
});

test('getStats keeps games separate', () => {
  submitResult(share(today), 'c3', 'g1');
  submitResult(perfect(connectionsToday - 1), 'c3', 'g1');
  submitResult(perfect(connectionsToday), 'c3', 'g1');
  assert.equal(getStats('c3', 'wordle').stats.played, 1);
  const { stats } = getStats('c3', 'connections');
  assert.equal(stats.played, 2);
  assert.equal(stats.currentStreak, 2);
  assert.deepEqual(stats.distribution, { 0: 2, 1: 0, 2: 0, 3: 0, X: 0 });
});

test('getStats without a game uses the one submitted most recently', () => {
  assert.equal(getStats('d1').game.id, 'wordle', 'no results: first game');
  assert.equal(getStats('d1').stats, null);

  submitResult(perfect(connectionsToday), 'd1', 'g1');
  assert.equal(getStats('d1').game.id, 'connections');
  assert.equal(getStats('d1').stats.played, 1);

  submitResult(share(today), 'd1', 'g1');
  assert.equal(getStats('d1').game.id, 'wordle');
  assert.equal(getStats('d1', 'connections').game.id, 'connections', 'an explicit game wins');
  assert.equal(getStats('d1', null).game.id, 'wordle', 'null (option left empty) means default');
});

test('getStats with a game they have not played returns that game with no stats', () => {
  submitResult(share(today), 'd2', 'g1');
  const { game, stats } = getStats('d2', 'connections');
  assert.equal(game.id, 'connections');
  assert.equal(stats, null);
});

// Leaderboards. Each test uses its own server ids, since the database is shared across tests.
const wordleShare = (n, guesses) => `Wordle ${n} ${guesses}/6 ` + '⬛⬛⬛⬛⬛ '.repeat(guesses - 1) + '🟩🟩🟩🟩🟩';

test('getLeaderboard: all games combined, or one game, ranked by points', () => {
  submitResult(wordleShare(today, 2), 'L1', 'lb1'); // 6
  submitResult(perfect(connectionsToday), 'L1', 'lb1'); // 6
  submitResult(wordleShare(today, 4), 'L2', 'lb1'); // 4
  submitResult(wordleShare(today - 400, 4), 'L2', 'lb1'); // 4, long ago: all time counts it

  const { game, top, me } = getLeaderboard('lb1', 'L1', null, 'all-time');
  assert.equal(game, null);
  assert.deepEqual(top, [
    { userId: 'L1', points: 12, played: 2, rank: 1 },
    { userId: 'L2', points: 8, played: 2, rank: 2 },
  ]);
  assert.equal(me, null);

  const wordleOnly = getLeaderboard('lb1', 'L1', 'wordle', 'all-time');
  assert.equal(wordleOnly.game.id, 'wordle');
  assert.deepEqual(wordleOnly.top.map((e) => [e.userId, e.points]), [['L2', 8], ['L1', 6]]);
});

test('getLeaderboard: results follow a user to any server they use Tallie in', () => {
  submitResult(wordleShare(today, 3), 'L3', 'lbA');
  assert.deepEqual(getLeaderboard('lbB', 'someone-else', null).top, [], 'L3 not on server B yet');
  assert.deepEqual(getLeaderboard('lbB', 'L3', null).top.map((e) => e.userId), ['L3'], 'asking joins the board');
});

test('getLeaderboard: shows the asking user below the top 10', () => {
  for (let i = 0; i < 11; i++) submitResult(wordleShare(today, i === 10 ? 6 : 2), `T${i}`, 'lb3');
  const { top, me } = getLeaderboard('lb3', 'T10', null);
  assert.equal(top.length, 10);
  assert.deepEqual(me, { userId: 'T10', points: 2, played: 1, rank: 11 });
});

test('getLeaderboard: periods go by puzzle number, defaulting to this week', () => {
  const lastWeek = weekPuzzles(currentPuzzleNumber, weekStart(1));
  const connectionsLastWeek = weekPuzzles(connections.currentPuzzleNumber, weekStart(1));
  submitResult(wordleShare(today, 3), 'P1', 'lb4'); // 5, this week
  submitResult(wordleShare(lastWeek.from, 3), 'P1', 'lb4'); // 5, last week's Monday, submitted late
  submitResult(perfect(connectionsLastWeek.to), 'P1', 'lb4'); // 6, last week's Sunday
  submitResult(wordleShare(lastWeek.from - 30, 3), 'P1', 'lb4'); // 5, long ago

  const points = (period) => getLeaderboard('lb4', 'P1', null, period).top[0]?.points;
  assert.equal(points(null), 5, 'default: this week');
  assert.equal(points('this-week'), 5);
  assert.equal(points('last-week'), 11);
  assert.equal(points('all-time'), 21);

  const board = getLeaderboard('lb4', 'P1', null, null);
  assert.equal(board.period.id, 'this-week');
  assert.equal(board.start.getTime(), weekStart(0).getTime());
  assert.equal(getLeaderboard('lb4', 'P1', null, 'all-time').start, null);
});

test('settings: defaults before anything is set', () => {
  assert.deepEqual(getSettings('s0'), { dailyChannelId: null, dailyHour: 9, timezone: 'UTC', lastPostedDate: null });
});

// 03:00 UTC on Dec 19: 22:00 on Dec 18 in New York, 12:00 on Dec 19 in Tokyo.
const NIGHT = new Date('2026-12-19T03:00:00Z');
const at = (iso) => new Date(iso);
const saved = (guildId) => {
  const { dailyChannelId, dailyHour, timezone } = getSettings(guildId);
  return { dailyChannelId, dailyHour, timezone };
};

test('setDailyPost: hour and timezone default, then keep their saved values when left out', () => {
  setDailyPost('s1', { channelId: 'c1' }, NIGHT);
  assert.deepEqual(saved('s1'), { dailyChannelId: 'c1', dailyHour: 9, timezone: 'UTC' });
  setDailyPost('s1', { channelId: 'c1', hour: 20, timezone: 'america/new_york' }, NIGHT);
  assert.deepEqual(saved('s1'), { dailyChannelId: 'c1', dailyHour: 20, timezone: 'America/New_York' });
  setDailyPost('s1', { channelId: 'c2', hour: 0 }, NIGHT); // hour 0 (midnight) isn't treated as "left out"
  assert.deepEqual(saved('s1'), { dailyChannelId: 'c2', dailyHour: 0, timezone: 'America/New_York' });
});

test('setDailyPost rejects an unknown timezone and changes nothing', () => {
  setDailyPost('s2', { channelId: 'c1', hour: 7, timezone: 'Europe/London' }, NIGHT);
  assert.deepEqual(setDailyPost('s2', { channelId: 'c9', hour: 8, timezone: 'Mars/Olympus' }, NIGHT), {
    status: 'invalid-timezone', timezone: 'Mars/Olympus',
  });
  assert.deepEqual(saved('s2'), { dailyChannelId: 'c1', dailyHour: 7, timezone: 'Europe/London' });
});

test('turnOffDailyPost clears the channel and keeps hour and timezone', () => {
  setDailyPost('s3', { channelId: 'c1', hour: 6, timezone: 'Asia/Tokyo' }, NIGHT);
  turnOffDailyPost('s3');
  assert.deepEqual(saved('s3'), { dailyChannelId: null, dailyHour: 6, timezone: 'Asia/Tokyo' });
  setDailyPost('s3', { channelId: 'c2' }, NIGHT);
  assert.equal(getSettings('s3').dailyHour, 6, 'turning it back on remembers the hour');
});

test('setDailyPost: the first post is today if the hour is still ahead, tomorrow if it has passed', () => {
  assert.equal(setDailyPost('f1', { channelId: 'c', hour: 9 }, at('2026-12-19T08:59:00Z')).firstPost, 'today');
  assert.equal(setDailyPost('f2', { channelId: 'c', hour: 9 }, at('2026-12-19T09:00:00Z')).firstPost, 'tomorrow');
  assert.deepEqual(getDueDailyPosts(at('2026-12-19T09:30:00Z')).filter((p) => p.guildId === 'f2'), [], 'not posted today');
  assert.equal(getDueDailyPosts(at('2026-12-20T09:00:00Z')).filter((p) => p.guildId === 'f2').length, 1, 'posted tomorrow');
});

test('getDueDailyPosts: due once the hour comes on the server clock, then not again that day', () => {
  setDailyPost('d1', { channelId: 'chan', hour: 9, timezone: 'Asia/Tokyo' }, at('2026-12-19T15:00:00Z')); // 00:00 Dec 20 Tokyo
  const dueFor = (iso) => getDueDailyPosts(at(iso)).filter((p) => p.guildId === 'd1');

  assert.deepEqual(dueFor('2026-12-19T23:59:00Z'), [], '08:59 in Tokyo');
  const [post] = dueFor('2026-12-20T00:00:00Z'); // 09:00 in Tokyo
  assert.equal(post.channelId, 'chan');
  assert.equal(post.date, '2026-12-20');
  assert.equal(post.puzzles[0].game.id, 'wordle');
  assert.equal(post.puzzles[0].puzzleNumber, 2010, "Tokyo's date, though it's still Dec 19 in UTC");

  markDailyPosted('d1', post.date);
  assert.deepEqual(dueFor('2026-12-20T05:00:00Z'), [], 'already posted today');
  assert.equal(dueFor('2026-12-21T00:00:00Z').length, 1, 'due again the next day');
});

test('getDueDailyPosts: force posts to every server with the post on, and skips ones turned off', () => {
  setDailyPost('d2', { channelId: 'c', hour: 23 }, NIGHT);
  setDailyPost('d3', { channelId: 'c', hour: 23 }, NIGHT);
  turnOffDailyPost('d3');
  const ids = (posts) => posts.map((p) => p.guildId);
  assert.ok(!ids(getDueDailyPosts(NIGHT)).includes('d2'));
  assert.ok(ids(getDueDailyPosts(NIGHT, { force: true })).includes('d2'));
  assert.ok(!ids(getDueDailyPosts(NIGHT, { force: true })).includes('d3'));
});

test('previewDailyPost uses the server timezone and does not count as posting', () => {
  setDailyPost('p1', { channelId: 'c', hour: 9, timezone: 'America/New_York' }, at('2026-12-19T12:00:00Z'));
  const { date, puzzles } = previewDailyPost('p1', NIGHT);
  assert.equal(date, '2026-12-18', 'still Dec 18 in New York');
  assert.equal(puzzles[0].puzzleNumber, 2008);
  assert.equal(getSettings('p1').lastPostedDate, null);
});

test('daily post recap: yesterday on the server clock, this server only, best first', () => {
  // 03:00 UTC Dec 21 is 22:00 Dec 20 in New York: today there is Dec 20, so yesterday is Dec 19.
  const now = at('2026-12-21T03:00:00Z');
  const wordleYesterday = 2009; // Wordle on Dec 19
  setDailyPost('r1', { channelId: 'c', hour: 9, timezone: 'America/New_York' }, at('2026-12-20T12:00:00Z'));
  submitResult(wordleShare(wordleYesterday, 4), 'R1', 'r1');
  submitResult(wordleShare(wordleYesterday, 2), 'R2', 'r1');
  submitResult(wordleShare(wordleYesterday - 1, 3), 'R3', 'r1'); // the day before: not in the recap
  submitResult(wordleShare(wordleYesterday, 3), 'R4', 'other'); // another server's player

  const { puzzles, recap } = previewDailyPost('r1', now);
  assert.equal(puzzles[0].puzzleNumber, 2010);
  assert.deepEqual(recap.map(({ game }) => game.id), ['wordle', 'connections', 'krillion', 'poople']);
  assert.equal(recap[0].puzzleNumber, wordleYesterday);
  assert.deepEqual(recap[0].results.map((r) => [r.userId, r.score]), [['R2', 2], ['R1', 4]], 'best first');
  assert.deepEqual(recap[1].results, [], 'nobody played Connections');
});

test('getDueDailyPosts includes the recap', () => {
  setDailyPost('r2', { channelId: 'c', hour: 9 }, at('2026-12-20T00:00:00Z'));
  const [post] = getDueDailyPosts(at('2026-12-20T09:00:00Z')).filter((p) => p.guildId === 'r2');
  assert.equal(post.recap.length, 4);
  assert.equal(post.recap[0].puzzleNumber, post.puzzles[0].puzzleNumber - 1);
});
