import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:'; // db.js opens lazily, so this applies before the first query

const { getStats, submitResult } = await import('./service.js');
const { currentPuzzleNumber } = await import('./games/wordle.js');
const { getResults } = await import('./db.js');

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
  assert.equal(getStats('nobody'), null);

  submitResult(share(today - 1), 'u4', 'g1');
  submitResult(share(today), 'u4', 'g1');
  const stats = getStats('u4');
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
