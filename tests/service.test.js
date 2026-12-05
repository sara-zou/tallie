import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:'; // db.js opens lazily, so this applies before the first query

const { getStats, submitResult } = await import('../src/service.js');
const { currentPuzzleNumber } = await import('../src/games/wordle.js');
const connections = await import('../src/games/connections.js');
const { getResults } = await import('../src/db.js');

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
