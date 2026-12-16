import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStats } from '../src/stats.js';

const TODAY = 1993;
const KEYS = { scoreKeys: ['1', '2', '3', '4', '5', '6'] };
const win = (puzzleNumber, score = 4) => ({ puzzleNumber, solved: true, score });
const fail = (puzzleNumber) => ({ puzzleNumber, solved: false, score: null });

// Just the streak fields, to keep assertions short.
const streaks = (results, today = TODAY) => {
  const s = computeStats(results, today, KEYS);
  return [s.currentStreak, s.maxStreak, s.currentWinStreak, s.maxWinStreak];
};

test('no results', () => {
  const s = computeStats([], TODAY, KEYS);
  assert.equal(s.played, 0);
  assert.equal(s.winRate, 0);
  assert.deepEqual(streaks([]), [0, 0, 0, 0]);
});

test('single game today', () => {
  assert.deepEqual(streaks([win(1993)]), [1, 1, 1, 1]);
  assert.deepEqual(streaks([fail(1993)]), [1, 1, 0, 0]);
});

test('unbroken run', () => {
  assert.deepEqual(streaks([win(1990), win(1991), win(1992), win(1993)]), [4, 4, 4, 4]);
});

test('gap splits a run: max keeps the old run, current restarts', () => {
  const results = [win(1985), win(1986), win(1987), win(1988), win(1992), win(1993)];
  assert.deepEqual(streaks(results), [2, 4, 2, 4]);
});

test('fail breaks the win streak but not the played streak', () => {
  const results = [win(1989), win(1990), fail(1991), win(1992), win(1993)];
  assert.deepEqual(streaks(results), [5, 5, 2, 2]);
});

test('latest result is a fail', () => {
  assert.deepEqual(streaks([win(1991), win(1992), fail(1993)]), [3, 3, 0, 2]);
});

test('grace window: 2 behind is alive, 3 behind is not', () => {
  const results = [win(1990), win(1991)];
  assert.deepEqual(streaks(results, 1992), [2, 2, 2, 2], '1 behind');
  assert.deepEqual(streaks(results, 1993), [2, 2, 2, 2], '2 behind');
  assert.deepEqual(streaks(results, 1994), [0, 2, 0, 2], '3 behind');
});

test('result one ahead of today (timezone east of UTC)', () => {
  assert.deepEqual(streaks([win(1992), win(1993), win(1994)]), [3, 3, 3, 3]);
});

test('backfilled gap reconnects two runs, in any input order', () => {
  const before = [win(1989), win(1990), win(1992), win(1993)];
  assert.deepEqual(streaks(before), [2, 2, 2, 2]);
  const after = [win(1993), win(1991), win(1989), win(1992), win(1990)];
  assert.deepEqual(streaks(after), [5, 5, 5, 5]);
});

test('duplicate puzzle numbers are counted once', () => {
  const s = computeStats([win(1992), win(1992), win(1993)], TODAY, KEYS);
  assert.equal(s.played, 2);
  assert.deepEqual(streaks([win(1992), win(1992), win(1993)]), [2, 2, 2, 2]);
});

test('distribution and win rate', () => {
  const s = computeStats([win(1989, 3), win(1990, 3), win(1991, 6), fail(1992)], TODAY, KEYS);
  assert.equal(s.played, 4);
  assert.equal(s.wins, 3);
  assert.equal(s.winRate, 0.75);
  assert.deepEqual(s.distribution, { 1: 0, 2: 0, 3: 2, 4: 0, 5: 0, 6: 1, X: 1 });
});

test('distribution uses the game\'s score keys (Connections: mistakes 0-3)', () => {
  const s = computeStats([win(1989, 0), win(1990, 2), win(1991, 0), fail(1992)], TODAY, { scoreKeys: ['0', '1', '2', '3'] });
  assert.deepEqual(s.distribution, { 0: 2, 1: 0, 2: 1, 3: 0, X: 1 });
  assert.deepEqual(Object.keys(s.distribution), ['0', '1', '2', '3', 'X']);
});

test('distribution groups scores into rows when the game gives scoreBucket (Krillion: 0–700)', () => {
  const game = { scoreKeys: ['high', 'low'], scoreBucket: (score) => (score >= 300 ? 'high' : 'low') };
  const s = computeStats([win(1989, 345), win(1990, 260), win(1991, 700), fail(1992)], TODAY, game);
  assert.deepEqual(s.distribution, { high: 2, low: 1, X: 1 });
  assert.deepEqual(Object.keys(s.distribution), ['high', 'low', 'X']);
});
