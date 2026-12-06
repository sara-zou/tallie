import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPeriod, PERIODS, rankPlayers, topWithUser } from '../src/leaderboard.js';

const r = (userId, points) => ({ userId, points });

test('rankPlayers totals points and counts puzzles played per user', () => {
  assert.deepEqual(rankPlayers([r('a', 4), r('b', 6), r('a', 5), r('b', 1)]), [
    { userId: 'a', points: 9, played: 2, rank: 1 },
    { userId: 'b', points: 7, played: 2, rank: 2 },
  ]);
});

test('rankPlayers breaks a points tie by puzzles played', () => {
  const ranked = rankPlayers([r('few', 6), r('many', 3), r('many', 3)]);
  assert.deepEqual(ranked.map((e) => [e.userId, e.rank]), [['many', 1], ['few', 2]]);
});

test('rankPlayers shares a rank on a full tie, and the next rank skips', () => {
  assert.deepEqual(rankPlayers([r('a', 5), r('b', 5), r('c', 4), r('d', 1)]).map((e) => e.rank), [1, 1, 3, 4]);
});

test('rankPlayers with no results is empty', () => {
  assert.deepEqual(rankPlayers([]), []);
});

test('topWithUser adds the user only when ranked below the top', () => {
  const entries = rankPlayers([r('a', 3), r('b', 2), r('c', 1)]);
  assert.equal(topWithUser(entries, 'c', 2).me.userId, 'c');
  assert.equal(topWithUser(entries, 'c', 2).top.length, 2);
  assert.equal(topWithUser(entries, 'a', 2).me, null, 'already in the top');
  assert.equal(topWithUser(entries, 'nobody', 2).me, null, 'not on the board');
});

test('periods: this week is first (the default), all time has no week', () => {
  assert.equal(PERIODS[0].id, 'this-week');
  assert.equal(getPeriod('last-week').weeksAgo, 1);
  assert.equal(getPeriod('all-time').weeksAgo, null);
  assert.equal(getPeriod('nope'), undefined);
});
