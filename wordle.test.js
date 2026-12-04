import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseWordle, currentPuzzleNumber, isFuturePuzzle } from './wordle.js';

// Real share texts (2026-12-03).
const LIGHT_SOLVE = `Wordle 1993 3/6

⬜🟨⬜🟩🟨
🟨⬜⬜🟩🟩
🟩🟩🟩🟩🟩`;

const DARK_FAIL = `Wordle 1,993 X/6

⬛🟨⬛🟩🟨
⬛⬛⬛⬛⬛
⬛⬛⬛⬛⬛
🟨🟨⬛⬛⬛
⬛⬛🟨⬛⬛
⬛⬛⬛⬛⬛`;

const HIGH_CONTRAST_FAIL = `Wordle 1,993 X/6

⬛🟦⬛🟧🟦
⬛⬛⬛⬛⬛
⬛⬛⬛⬛⬛
🟦🟦⬛⬛⬛
⬛⬛🟦⬛⬛
⬛⬛⬛⬛⬛`;

const PHONE_SOLVE = `Wordle 1,993 4/6

⬛🟨⬛🟩🟨
⬛🟨🟨⬛⬛
⬛⬛⬛⬛⬛
🟩🟩🟩🟩🟩`;

const solve = (score, hardMode = false) => ({ game: 'wordle', puzzleNumber: 1993, solved: true, score, hardMode });
const FAIL = { game: 'wordle', puzzleNumber: 1993, solved: false, score: null, hardMode: false };

test('real samples', () => {
  assert.deepEqual(parseWordle(LIGHT_SOLVE), solve(3));
  assert.deepEqual(parseWordle(DARK_FAIL), FAIL);
  assert.deepEqual(parseWordle(HIGH_CONTRAST_FAIL), FAIL);
  assert.deepEqual(parseWordle(PHONE_SOLVE), solve(4));
});

test('text before and after the share block', () => {
  assert.deepEqual(parseWordle(`${LIGHT_SOLVE}\n\nthat was ez`), solve(3));
  assert.deepEqual(parseWordle(`ugh today\n${LIGHT_SOLVE}\nthat was ez`), solve(3));
  assert.deepEqual(parseWordle(`here's mine: ${LIGHT_SOLVE}`), solve(3));
});

test('formatting messiness', () => {
  assert.deepEqual(parseWordle(LIGHT_SOLVE.replace(/\n/g, '\r\n')), solve(3), 'CRLF');
  assert.deepEqual(parseWordle(LIGHT_SOLVE.replace(/⬜/g, '⬜️')), solve(3), 'variation selectors');
  assert.deepEqual(parseWordle(LIGHT_SOLVE.replace(/\n/g, '  \n  ')), solve(3), 'extra spaces');
  assert.deepEqual(parseWordle(LIGHT_SOLVE.replace('\n\n', '\n')), solve(3), 'no blank line');
  assert.deepEqual(parseWordle(DARK_FAIL.replace('X/6', 'x/6')), FAIL, 'lowercase x');
});

test('single-line form (slash command input turns newlines into spaces)', () => {
  const oneLine = (s) => s.replace(/\s*\n\s*/g, ' ');
  assert.deepEqual(parseWordle(oneLine(LIGHT_SOLVE)), solve(3));
  assert.deepEqual(parseWordle(oneLine(DARK_FAIL)), FAIL);
  assert.deepEqual(parseWordle(oneLine(HIGH_CONTRAST_FAIL)), FAIL);
  assert.deepEqual(parseWordle(oneLine(PHONE_SOLVE)), solve(4));
  assert.deepEqual(parseWordle(`${oneLine(LIGHT_SOLVE)} that was ez`), solve(3), 'trailing text');
  assert.deepEqual(parseWordle(oneLine(LIGHT_SOLVE).replace(/(?<=[⬜🟨🟩]) (?=[⬜🟨🟩])/gu, '')), solve(3), 'no spaces between rows');
  assert.equal(parseWordle(oneLine(PHONE_SOLVE).replace('🟩🟩🟩🟩🟩', '🟩🟩🟩🟩')), null, 'missing square');
});

test('header must be followed by whitespace or the end', () => {
  assert.equal(parseWordle(LIGHT_SOLVE.replace('3/6', '3/6x')), null);
  assert.equal(parseWordle(LIGHT_SOLVE.replace('Wordle', 'NotWordle')), null);
});

test('puzzle number separators', () => {
  assert.equal(parseWordle(LIGHT_SOLVE.replace('1993', '1.993')).puzzleNumber, 1993);
  assert.equal(parseWordle(LIGHT_SOLVE.replace('1993', '12,345')).puzzleNumber, 12345);
  assert.equal(parseWordle(LIGHT_SOLVE.replace('1993', '1,99')), null, 'malformed separator');
});

test('hard mode', () => {
  assert.deepEqual(parseWordle(LIGHT_SOLVE.replace('3/6', '3/6*')), solve(3, true));
});

test('one-guess solve', () => {
  assert.deepEqual(parseWordle('Wordle 1993 1/6\n\n🟩🟩🟩🟩🟩'), solve(1));
});

test('only the first result is recorded', () => {
  const second = LIGHT_SOLVE.replace('1993', '1992');
  assert.equal(parseWordle(`${LIGHT_SOLVE}\n\n${second}`).puzzleNumber, 1993);
});

test('rejects text that is not a valid share', () => {
  assert.equal(parseWordle('hello everyone'), null);
  assert.equal(parseWordle('did anyone do the Wordle today?'), null);
  assert.equal(parseWordle('Wordle 1993 3/6'), null, 'header without grid');
  assert.equal(parseWordle(LIGHT_SOLVE.replace('3/6', '4/6')), null, 'too few rows for score');
  assert.equal(parseWordle(LIGHT_SOLVE.replace('3/6', '2/6')), null, 'too many rows for score');
  assert.equal(parseWordle(LIGHT_SOLVE.replace('3/6', '7/6')), null, 'impossible score');
  assert.equal(parseWordle(LIGHT_SOLVE.replace('🟩🟩🟩🟩🟩', '🟩🟩🟩🟩⬜')), null, 'solve without green row');
  assert.equal(parseWordle(LIGHT_SOLVE.replace('🟩🟩🟩🟩🟩', '🟩🟩🟩🟩')), null, '4-square row');
  assert.equal(parseWordle(DARK_FAIL.replace('⬛⬛⬛⬛⬛\n⬛⬛⬛⬛⬛', '🟩🟩🟩🟩🟩\n⬛⬛⬛⬛⬛')), null, 'fail containing a solved row');
});

test('currentPuzzleNumber uses the UTC date', () => {
  assert.equal(currentPuzzleNumber(new Date('2021-06-19T00:00:00Z')), 0);
  assert.equal(currentPuzzleNumber(new Date('2026-12-03T00:00:00Z')), 1993);
  assert.equal(currentPuzzleNumber(new Date('2026-12-03T23:59:59Z')), 1993);
  assert.equal(currentPuzzleNumber(new Date('2026-12-02T23:59:59Z')), 1992);
});

test('isFuturePuzzle allows up to one ahead of today', () => {
  assert.equal(isFuturePuzzle(1992, 1993), false, 'past');
  assert.equal(isFuturePuzzle(1993, 1993), false, 'today');
  assert.equal(isFuturePuzzle(1994, 1993), false, 'one ahead');
  assert.equal(isFuturePuzzle(1995, 1993), true, 'two ahead');
});
