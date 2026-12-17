import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePoople, currentPuzzleNumber, poople } from '../../src/games/poople.js';

// Real share texts (#489 = 2026-12-16).
const HINT = `Poople #489 12/6 (1 hint)
⬜⬜⬜⬜
⬜⬜⬜⬜
🟫⬜⬜⬜
🟫⬜⬜⬜
🟫⬜⬜⬜
🟫🟫⬜⬜
⬜🟫⬜⬜
⬜🟫⬜⬜
⬜🟫⬜⬜
⬜🟫⬜⬜
⬜🟫🟫⬜
⬜🟫🟫🟫
🟫🟫🟫🟫

https://poople.io/`;

const LIGHT_MODE = `Poople #489 11/6
⬜⬜⬜⬜
⬜⬜⬜⬜
🟫⬜⬜⬜
🟫⬜⬜⬜
🟫🟫⬜⬜
⬜🟫⬜⬜
⬜🟫⬜⬜
⬜🟫⬜⬜
⬜🟫⬜⬜
⬜🟫🟫⬜
⬜🟫🟫🟫
🟫🟫🟫🟫

https://poople.io/`;

const PAR = `Poople #487 5/5
⬜🟫⬜⬜
⬜🟫⬜🟫
⬜🟫⬜🟫
⬜🟫⬜🟫
⬜🟫🟫🟫
🟫🟫🟫🟫

https://poople.io/`;

// Made up: no give-up share has been seen. Assumed to be a ladder that doesn't end on POOP.
const GAVE_UP = `Poople #489 3/6
⬜⬜⬜⬜
🟫⬜⬜⬜
🟫🟫⬜⬜
🟫🟫⬜⬜`;

const result = (puzzleNumber, steps, par, hints, solved = true) => ({
  game: 'poople',
  puzzleNumber,
  solved,
  score: solved ? steps - par : null,
  details: { steps, par, hints },
});

test('real samples', () => {
  assert.deepEqual(parsePoople(HINT), result(489, 12, 6, 1));
  assert.deepEqual(parsePoople(LIGHT_MODE), result(489, 11, 6, 0));
  assert.deepEqual(parsePoople(PAR), result(487, 5, 5, 0));
});

test('hints', () => {
  assert.equal(parsePoople(HINT.replace('(1 hint)', '(3 hints)')).details.hints, 3);
  assert.equal(parsePoople(HINT.replace(' (1 hint)', '(2 hints)')).details.hints, 2, 'no space before');
});

test('a ladder that does not end on POOP is a fail', () => {
  assert.deepEqual(parsePoople(GAVE_UP), result(489, 3, 6, 0, false));
});

test('beating par is accepted, with a negative score', () => {
  assert.equal(parsePoople(PAR.replace('5/5', '5/6')).score, -1);
});

test('text before and after the share block', () => {
  assert.equal(parsePoople(`ugh, long one\n${HINT}\nlol`).score, 6);
  assert.equal(parsePoople(`here's mine: ${PAR}`).score, 0);
});

test('formatting messiness', () => {
  assert.equal(parsePoople(PAR.replace(/\n/g, '\r\n')).score, 0, 'CRLF');
  assert.equal(parsePoople(PAR.replace(/⬜/g, '⬜️')).score, 0, 'variation selectors');
  assert.equal(parsePoople(PAR.replace(/\n/g, '  \n\n  ')).score, 0, 'extra whitespace');
  assert.equal(parsePoople(PAR.replace('Poople', 'poople')).score, 0, 'lowercase');
});

test('single-line form (slash command input turns newlines into spaces)', () => {
  const oneLine = (s) => s.replace(/\s*\n\s*/g, ' ');
  assert.deepEqual(parsePoople(oneLine(HINT)), result(489, 12, 6, 1));
  assert.deepEqual(parsePoople(oneLine(PAR)), result(487, 5, 5, 0));
  assert.equal(parsePoople(oneLine(GAVE_UP)).solved, false);
});

test('puzzle number separators', () => {
  assert.equal(parsePoople(PAR.replace('487', '1,487')).puzzleNumber, 1487);
  assert.equal(parsePoople(PAR.replace('487', '1.487')).puzzleNumber, 1487);
  assert.equal(parsePoople(PAR.replace('487', '1,48')), null, 'malformed separator');
});

test('only the first result is recorded', () => {
  assert.equal(parsePoople(`${PAR}\n\n${HINT}`).puzzleNumber, 487);
});

test('rejects text that is not a valid daily share', () => {
  assert.equal(parsePoople('hello everyone'), null);
  assert.equal(parsePoople('Poople #489 12/6 (1 hint)'), null, 'header without grid');
  assert.equal(parsePoople(PAR.replace('#', '')), null, 'no #');
  assert.equal(parsePoople(PAR.replace(' 5/5', '')), null, 'no steps/par');
  assert.equal(parsePoople(PAR.replace('Poople #', 'Poople Unlimited #')), null, 'another mode');
  assert.equal(parsePoople(PAR.replace('5/5', '4/5')), null, 'fewer rows than steps + 1');
  assert.equal(parsePoople(PAR.replace('5/5', '6/5')), null, 'more rows than steps + 1');
  assert.equal(parsePoople(PAR.replace('⬜🟫⬜⬜\n', '⬜🟫⬜\n')), null, 'a row of 3');
  assert.equal(parsePoople(PAR.replace('⬜🟫🟫🟫\n', '⬜⬜⬜⬜\n')), null, 'a step changes more than one letter');
});

test('currentPuzzleNumber uses the UTC date', () => {
  assert.equal(currentPuzzleNumber(new Date('2025-08-15T00:00:00Z')), 1);
  assert.equal(currentPuzzleNumber(new Date('2026-12-16T00:00:00Z')), 489);
  assert.equal(currentPuzzleNumber(new Date('2026-12-16T23:59:59Z')), 489);
  assert.equal(currentPuzzleNumber(new Date('2026-12-15T23:59:59Z')), 488);
});

test('formatScore', () => {
  assert.equal(poople.formatScore(parsePoople(PAR)), 'solved at par in 5');
  assert.equal(poople.formatScore(parsePoople(LIGHT_MODE)), 'solved in 11 (par 6, +5)');
  assert.equal(poople.formatScore(parsePoople(HINT)), 'solved in 12 (par 6, +6) · 1 hint');
  assert.equal(poople.formatScore(parsePoople(HINT.replace('1 hint', '2 hints'))), 'solved in 12 (par 6, +6) · 2 hints');
  assert.equal(poople.formatScore(parsePoople(PAR.replace('5/5', '5/6'))), 'solved in 5 (par 6, 1 under)');
  assert.equal(poople.formatScore(parsePoople(PAR.replace('5/5\n', '5/5 (1 hint)\n'))), 'solved at par in 5 · 1 hint');
  assert.equal(poople.formatScore(parsePoople(GAVE_UP)), 'gave up');
});

test('points: par or better = 6, +1 = 5, +2 = 4, +3/+4 = 3, worse = 2, fail = 1', () => {
  const points = (score) => poople.points({ solved: score !== null, score, details: { hints: 0 } });
  assert.deepEqual([-1, 0, 1, 2, 3, 4, 5, 10, null].map(points), [6, 6, 5, 4, 3, 3, 2, 2, 1]);
});

test('points: each hint costs 1, but a solve never drops below 2', () => {
  const points = (score, hints) => poople.points({ solved: true, score, details: { hints } });
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((hints) => points(0, hints)), [6, 5, 4, 3, 2, 2]);
  assert.equal(points(6, 1), 2, 'your 12/6 with 1 hint');
  assert.equal(poople.points(parsePoople(PAR)), 6, 'from a parsed result');
  assert.equal(poople.points(parsePoople(HINT)), 2, 'from a parsed result with a hint');
});

test('scoreBucket puts each score in one of the scoreKeys rows', () => {
  assert.deepEqual([-2, 0, 1, 4, 5, 20].map(poople.scoreBucket), ['Par or better', 'Par or better', '+1', '+4', '+5 or more', '+5 or more']);
  for (let score = -3; score <= 30; score++) assert.ok(poople.scoreKeys.includes(poople.scoreBucket(score)), `${score}`);
});
