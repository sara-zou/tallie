import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isFuturePuzzle, parseFirst, parseNumber, puzzleNumberOn, weekPuzzles, weekStart } from '../../src/games/puzzle.js';

test('puzzleNumberOn counts UTC days from the epoch', () => {
  const epoch = Date.UTC(2020, 0, 1);
  assert.equal(puzzleNumberOn(epoch, new Date('2020-01-01T00:00:00Z')), 0);
  assert.equal(puzzleNumberOn(epoch, new Date('2020-01-01T23:59:59Z')), 0);
  assert.equal(puzzleNumberOn(epoch, new Date('2020-01-02T00:00:00Z')), 1);
  assert.equal(puzzleNumberOn(epoch, new Date('2021-01-01T00:00:00Z')), 366, 'leap year');
});

test('weekStart: midnight UTC on the Monday of the week, going back by whole weeks', () => {
  const monday = (iso, weeksAgo) => weekStart(weeksAgo, new Date(iso)).toISOString();
  assert.equal(monday('2026-11-30T00:00:00Z'), '2026-11-30T00:00:00.000Z', 'Monday itself');
  assert.equal(monday('2026-12-03T15:00:00Z'), '2026-11-30T00:00:00.000Z', 'Thursday');
  assert.equal(monday('2026-12-06T23:59:59Z'), '2026-11-30T00:00:00.000Z', 'last second of Sunday');
  assert.equal(monday('2026-12-07T00:00:00Z'), '2026-12-07T00:00:00.000Z', 'next Monday starts a new week');
  assert.equal(monday('2026-12-07T00:00:00Z', 1), '2026-11-30T00:00:00.000Z', 'last week');
  assert.equal(monday('2026-01-02T12:00:00Z', 1), '2025-12-22T00:00:00.000Z', 'across a year boundary');
});

test('weekPuzzles: the seven puzzle numbers starting on that Monday', () => {
  const epoch = Date.UTC(2026, 10, 30); // puzzle #0 on Monday 2026-11-30
  const current = (now) => puzzleNumberOn(epoch, now);
  assert.deepEqual(weekPuzzles(current, new Date('2026-11-30T00:00:00Z')), { from: 0, to: 6 });
  assert.deepEqual(weekPuzzles(current, new Date('2026-12-07T00:00:00Z')), { from: 7, to: 13 });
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
