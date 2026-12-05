import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, getGame, parseAnyGame } from '../../src/games/registry.js';

const WORDLE = 'Wordle 1,993 3/6\n\n⬜🟨⬜🟩🟨\n🟨⬜⬜🟩🟩\n🟩🟩🟩🟩🟩';
const CONNECTIONS = 'Connections\nPuzzle #1273\n🟪🟪🟪🟪\n🟦🟦🟦🟦\n🟩🟩🟩🟩\n🟨🟨🟨🟨';

test('parseAnyGame recognizes each game', () => {
  assert.equal(parseAnyGame(WORDLE).game, 'wordle');
  assert.equal(parseAnyGame(CONNECTIONS).game, 'connections');
  assert.equal(parseAnyGame('hello everyone'), null);
});

test('parseAnyGame tries games in list order when a message has two', () => {
  assert.equal(parseAnyGame(`${CONNECTIONS}\n\n${WORDLE}`).game, 'wordle');
});

test('getGame looks up by id', () => {
  assert.equal(getGame('connections').name, 'Connections');
  assert.equal(getGame('nope'), undefined);
});

test('every game has what the rest of Tallie relies on', () => {
  const ids = new Set();
  for (const game of GAMES) {
    for (const key of ['id', 'name', 'publisher', 'url', 'distributionTitle']) assert.equal(typeof game[key], 'string', `${game.id}.${key}`);
    for (const key of ['parse', 'currentPuzzleNumber', 'formatScore']) assert.equal(typeof game[key], 'function', `${game.id}.${key}`);
    assert.ok(Array.isArray(game.scoreKeys) && !game.scoreKeys.includes('X'), `${game.id}.scoreKeys`);
    assert.ok(!ids.has(game.id), `duplicate id ${game.id}`);
    ids.add(game.id);
  }
});
