import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, getGame, parseAnyGame, todaysPuzzles } from '../../src/games/registry.js';

const WORDLE = 'Wordle 1,993 3/6\n\n⬜🟨⬜🟩🟨\n🟨⬜⬜🟩🟩\n🟩🟩🟩🟩🟩';
const CONNECTIONS = 'Connections\nPuzzle #1273\n🟪🟪🟪🟪\n🟦🟦🟦🟦\n🟩🟩🟩🟩\n🟨🟨🟨🟨';
const KRILLION = 'Krillion #153 🦐\n345\n\n⬛🐟🦑🏮🌟🫧🦑';
const POOPLE = 'Poople #487 5/5\n⬜🟫⬜⬜\n⬜🟫⬜🟫\n⬜🟫⬜🟫\n⬜🟫⬜🟫\n⬜🟫🟫🟫\n🟫🟫🟫🟫';

test('parseAnyGame recognizes each game', () => {
  assert.equal(parseAnyGame(WORDLE).game, 'wordle');
  assert.equal(parseAnyGame(CONNECTIONS).game, 'connections');
  assert.equal(parseAnyGame(KRILLION).game, 'krillion');
  assert.equal(parseAnyGame(POOPLE).game, 'poople');
  assert.equal(parseAnyGame('hello everyone'), null);
});

test('parseAnyGame tries games in list order when a message has two', () => {
  assert.equal(parseAnyGame(`${CONNECTIONS}\n\n${WORDLE}`).game, 'wordle');
});

test('todaysPuzzles gives every game its puzzle number for the date, in list order', () => {
  const puzzles = todaysPuzzles(new Date('2026-12-03T12:00:00Z'));
  assert.deepEqual(puzzles.map(({ game }) => game), GAMES);
  assert.equal(puzzles[0].puzzleNumber, 1993); // Wordle #1993 = 2026-12-03
});

test('getGame looks up by id', () => {
  assert.equal(getGame('connections').name, 'Connections');
  assert.equal(getGame('nope'), undefined);
});

test('every game has what the rest of Tallie relies on', () => {
  const ids = new Set();
  for (const game of GAMES) {
    for (const key of ['id', 'name', 'publisher', 'url', 'distributionTitle']) assert.equal(typeof game[key], 'string', `${game.id}.${key}`);
    for (const key of ['parse', 'currentPuzzleNumber', 'formatScore', 'points']) assert.equal(typeof game[key], 'function', `${game.id}.${key}`);
    assert.ok(Array.isArray(game.scoreKeys) && !game.scoreKeys.includes('X'), `${game.id}.scoreKeys`);
    assert.ok(!ids.has(game.id), `duplicate id ${game.id}`);
    ids.add(game.id);
  }
});

// Solved scores for each game, best to worst, covering the best and worst possible. Every game needs an entry.
const SAMPLE_SCORES = {
  wordle: [1, 2, 3, 4, 5, 6],
  connections: [0, 1, 2, 3],
  krillion: [700, 450, 449, 350, 349, 250, 249, 150, 149, 0],
  poople: [-1, 0, 1, 2, 3, 4, 5, 10], // steps over par, no hints
};

// Leaderboards add points across games, so every game must use the same scale.
test('every game scores points on the shared scale: fail = 1, best = 6, never more for a worse score', () => {
  for (const game of GAMES) {
    assert.ok(SAMPLE_SCORES[game.id], `add ${game.id} to SAMPLE_SCORES`);
    assert.equal(game.points({ solved: false, score: null }), 1, `${game.id} fail`);
    const solved = SAMPLE_SCORES[game.id].map((score) => game.points({ solved: true, score }));
    assert.equal(Math.max(...solved), 6, `${game.id} best`);
    for (const p of solved) assert.ok(Number.isInteger(p) && p >= 2 && p <= 6, `${game.id} solved points ${p}`);
    solved.forEach((p, i) => i && assert.ok(p <= solved[i - 1], `${game.id} points go up for a worse score`));
  }
});
