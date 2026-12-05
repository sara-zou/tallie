import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isFuturePuzzle, parseFirst, parseNumber, puzzleNumberOn } from '../../src/games/puzzle.js';

test('puzzleNumberOn counts UTC days from the epoch', () => {
  const epoch = Date.UTC(2020, 0, 1);
  assert.equal(puzzleNumberOn(epoch, new Date('2020-01-01T00:00:00Z')), 0);
  assert.equal(puzzleNumberOn(epoch, new Date('2020-01-01T23:59:59Z')), 0);
  assert.equal(puzzleNumberOn(epoch, new Date('2020-01-02T00:00:00Z')), 1);
  assert.equal(puzzleNumberOn(epoch, new Date('2021-01-01T00:00:00Z')), 366, 'leap year');
});

test('isFuturePuzzle allows up to one ahead of today', () => {
  assert.equal(isFuturePuzzle(1992, 1993), false, 'past');
  assert.equal(isFuturePuzzle(1993, 1993), false, 'today');
  assert.equal(isFuturePuzzle(1994, 1993), false, 'one ahead');
  assert.equal(isFuturePuzzle(1995, 1993), true, 'two ahead');
});

test('parseNumber drops thousands separators', () => {
  assert.equal(parseNumber('1993'), 1993);
  assert.equal(parseNumber('1,993'), 1993);
  assert.equal(parseNumber('1.993'), 1993);
});

// A made-up game: header "Test N", grid rows of 2 squares, valid only if every row is all 🟩.
const HEADER = /(?:^|\s)Test\s+(\d+)(?=\s|$)/g;
const GRID = { squares: { '🟩': 'g', '⬛': '.' }, width: 2 };
const build = ([, n], rows) => (rows.every((r) => r.join('') === 'gg') ? { n: Number(n), rows: rows.length } : null);
const parse = (text) => parseFirst(text, HEADER, GRID, build);

test('parseFirst reads the grid after the header, ignoring whitespace', () => {
  assert.deepEqual(parse('Test 1\n🟩🟩\n🟩🟩'), { n: 1, rows: 2 });
  assert.deepEqual(parse('Test 1 🟩🟩 🟩🟩 done'), { n: 1, rows: 2 }, 'single line, trailing text');
  assert.deepEqual(parse('Test 1\n🟩️🟩'), { n: 1, rows: 1 }, 'variation selector');
});

test('parseFirst returns the first valid result, skipping invalid ones', () => {
  assert.deepEqual(parse('Test 1 🟩⬛ Test 2 🟩🟩 Test 3 🟩🟩'), { n: 2, rows: 1 });
});

test('parseFirst rejects missing or partial grids', () => {
  assert.equal(parse('Test 1'), null, 'no grid');
  assert.equal(parse('Test 1 🟩🟩🟩'), null, 'partial row');
  assert.equal(parse('nothing here'), null);
});
