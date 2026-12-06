import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseConnections, currentPuzzleNumber, connections } from '../../src/games/connections.js';

// Real share texts (2026-12-01 and 2026-12-05).
const FAIL_NO_GROUPS = `Connections
Puzzle #1269
🟨🟨🟩🟨
🟨🟩🟨🟩
🟨🟨🟨🟩
🟦🟨🟨🟨`;

const FAIL_TWO_GROUPS = `Connections
Puzzle #1273
🟩🟦🟨🟩
🟨🟨🟨🟨
🟦🟩🟦🟦
🟦🟦🟪🟦
🟦🟦🟦🟦
🟩🟪🟩🟪`;

const PHONE_SOLVE = `Connections
Puzzle #1273
🟩🟨🟦🟦
🟩🟨🟨🟨
🟨🟨🟨🟨
🟪🟪🟪🟪
🟩🟩🟩🟩
🟦🟦🟦🟦`;

const PERFECT = `Connections
Puzzle #1273
🟪🟪🟪🟪
🟦🟦🟦🟦
🟩🟩🟩🟩
🟨🟨🟨🟨`;

const result = (puzzleNumber, solved, score, order) => ({
  game: 'connections',
  puzzleNumber,
  solved,
  score,
  details: { groupsFound: order.length, order },
});

test('real samples', () => {
  assert.deepEqual(parseConnections(FAIL_NO_GROUPS), result(1269, false, null, []));
  assert.deepEqual(parseConnections(FAIL_TWO_GROUPS), result(1273, false, null, ['yellow', 'blue']));
  assert.deepEqual(parseConnections(PHONE_SOLVE), result(1273, true, 2, ['yellow', 'purple', 'green', 'blue']));
});

test('perfect game', () => {
  assert.deepEqual(parseConnections(PERFECT), result(1273, true, 0, ['purple', 'blue', 'green', 'yellow']));
});

test('three mistakes still solves', () => {
  const text = `Connections Puzzle #1273 🟩🟨🟦🟦 🟩🟨🟨🟨 🟩🟨🟪🟨 ${PERFECT.split('\n').slice(2).join(' ')}`;
  assert.deepEqual(parseConnections(text), result(1273, true, 3, ['purple', 'blue', 'green', 'yellow']));
});

test('text before and after the share block', () => {
  assert.equal(parseConnections(`rough one\n${PHONE_SOLVE}\nlol`).score, 2);
  assert.equal(parseConnections(`here's mine: ${PHONE_SOLVE}`).score, 2);
});

test('formatting messiness', () => {
  assert.equal(parseConnections(PHONE_SOLVE.replace(/\n/g, '\r\n')).score, 2, 'CRLF');
  assert.equal(parseConnections(PHONE_SOLVE.replace(/🟨/g, '🟨️')).score, 2, 'variation selectors');
  assert.equal(parseConnections(PHONE_SOLVE.replace(/\n/g, '  \n\n  ')).score, 2, 'extra whitespace');
});

test('single-line form (slash command input turns newlines into spaces)', () => {
  const oneLine = (s) => s.replace(/\s*\n\s*/g, ' ');
  assert.equal(parseConnections(oneLine(PHONE_SOLVE)).score, 2);
  assert.equal(parseConnections(oneLine(FAIL_TWO_GROUPS)).solved, false);
  assert.equal(parseConnections(`${oneLine(PHONE_SOLVE)} nice`).score, 2, 'trailing text');
  assert.equal(parseConnections(oneLine(PHONE_SOLVE).replace(/(?<=[🟨🟩🟦🟪]) (?=[🟨🟩🟦🟪])/gu, '')).score, 2, 'no spaces');
});

test('puzzle number separators', () => {
  assert.equal(parseConnections(PHONE_SOLVE.replace('1273', '1,273')).puzzleNumber, 1273);
  assert.equal(parseConnections(PHONE_SOLVE.replace('1273', '1.273')).puzzleNumber, 1273);
  assert.equal(parseConnections(PHONE_SOLVE.replace('1273', '1,27')), null, 'malformed separator');
});

test('only the first result is recorded', () => {
  const second = PHONE_SOLVE.replace('1273', '1272');
  assert.equal(parseConnections(`${PHONE_SOLVE}\n\n${second}`).puzzleNumber, 1273);
});

test('rejects text that is not a valid share', () => {
  const lines = PHONE_SOLVE.split('\n');
  assert.equal(parseConnections('hello everyone'), null);
  assert.equal(parseConnections('Connections\nPuzzle #1273'), null, 'header without grid');
  assert.equal(parseConnections(PHONE_SOLVE.replace('Puzzle #', 'Puzzle ')), null, 'no #');
  assert.equal(parseConnections(PHONE_SOLVE.replace('🟦🟦🟦🟦', '🟦🟦🟦')), null, '3-square row');
  assert.equal(parseConnections(lines.slice(0, -1).join('\n')), null, 'only 3 groups, not 4 mistakes');
  assert.equal(parseConnections(PHONE_SOLVE.replace('🟦🟦🟦🟦', '🟨🟨🟨🟨')), null, 'same group twice');
  assert.equal(parseConnections(FAIL_NO_GROUPS.replace('🟦🟨🟨🟨', '🟦🟨🟨🟨\n🟩🟩🟩🟩')), null, 'group after the 4th mistake');
  assert.equal(parseConnections(`${FAIL_NO_GROUPS}\n🟩🟨🟨🟨`), null, '5 mistakes');
  assert.equal(parseConnections([...lines.slice(0, 2), ...lines.slice(4), lines[2]].join('\n')), null, 'solve ending on a mistake');
});

test('currentPuzzleNumber uses the UTC date', () => {
  assert.equal(currentPuzzleNumber(new Date('2023-06-12T00:00:00Z')), 1);
  assert.equal(currentPuzzleNumber(new Date('2026-12-05T00:00:00Z')), 1273);
  assert.equal(currentPuzzleNumber(new Date('2026-12-05T23:59:59Z')), 1273);
  assert.equal(currentPuzzleNumber(new Date('2026-12-04T23:59:59Z')), 1272);
});

test('formatScore', () => {
  assert.equal(connections.formatScore(parseConnections(PERFECT)), 'perfect, no mistakes');
  assert.equal(connections.formatScore({ ...parseConnections(PERFECT), score: 1 }), 'solved with 1 mistake');
  assert.equal(connections.formatScore(parseConnections(PHONE_SOLVE)), 'solved with 2 mistakes');
  assert.equal(connections.formatScore(parseConnections(FAIL_TWO_GROUPS)), 'not solved (2/4 groups)');
  assert.equal(connections.formatScore(parseConnections(FAIL_NO_GROUPS)), 'not solved (0/4 groups)');
});

test('points: 0 mistakes = 6, down to 3 mistakes = 3, a fail = 1', () => {
  const points = (score) => connections.points({ solved: score !== null, score });
  assert.deepEqual([0, 1, 2, 3, null].map(points), [6, 5, 4, 3, 1]);
});
