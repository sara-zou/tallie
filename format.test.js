import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDistribution, formatPuzzle, formatScore, formatStats, noStatsMessage, submitMessage } from './format.js';

const EMPTY = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, X: 0 };
const bars = (distribution) => formatDistribution({ ...EMPTY, ...distribution }).split('\n').slice(1, -1);

test('formatPuzzle adds thousands separators', () => {
  assert.equal(formatPuzzle(1993), 'Wordle #1,993');
  assert.equal(formatPuzzle(42), 'Wordle #42');
});

test('formatScore', () => {
  assert.equal(formatScore({ solved: true, score: 4, details: { hardMode: false } }), '4/6');
  assert.equal(formatScore({ solved: false, score: null, details: { hardMode: false } }), 'X/6');
  assert.equal(formatScore({ solved: true, score: 3, details: { hardMode: true } }), '3/6 (hard mode)');
});

test('distribution: one row per score, in order, inside a code block', () => {
  const text = formatDistribution({ ...EMPTY, 3: 1 });
  assert.ok(text.startsWith('```\n') && text.endsWith('\n```'));
  assert.deepEqual(bars({ 3: 1 }).map((line) => line[0]), ['1', '2', '3', '4', '5', '6', 'X']);
});

test('distribution: most common score gets the full bar, zero gets a stub', () => {
  const lines = bars({ 3: 6, 4: 3 });
  assert.equal(lines[2], `3 ${'█'.repeat(12)} 6`);
  assert.equal(lines[3], `4 ${'█'.repeat(6)} 3`);
  assert.equal(lines[0], '1 ▏ 0');
});

test('distribution: a small nonzero count still shows one block', () => {
  assert.equal(bars({ 4: 100, 6: 1 })[5], '6 █ 1');
});

test('formatStats wording', () => {
  const text = formatStats({
    played: 4,
    winRate: 0.75,
    currentStreak: 4,
    currentWinStreak: 1,
    maxStreak: 4,
    maxWinStreak: 2,
    distribution: { ...EMPTY, 3: 2, 4: 1, X: 1 },
  });
  assert.match(text, /\*\*Played\*\* 4 · \*\*Win rate\*\* 75%/);
  assert.match(text, /\*\*Current streak\*\* 4 \(1 win in a row\)/);
  assert.match(text, /\*\*Best streak\*\* 4 \(2 wins in a row\)/);
  assert.match(text, /```\n1 ▏ 0/, 'includes the distribution');
});

test('submitMessage for each outcome', () => {
  const result = { puzzleNumber: 1993, solved: true, score: 4, details: { hardMode: false } };
  assert.match(submitMessage({ status: 'unrecognized' }), /couldn't find a Wordle result/);
  assert.equal(submitMessage({ status: 'future', result }), "Wordle #1,993 isn't out yet.");
  assert.equal(submitMessage({ status: 'duplicate', result }), "You've already recorded Wordle #1,993.");
  assert.equal(submitMessage({ status: 'recorded', result }, '@sara'), '@sara recorded **Wordle #1,993**: 4/6');
});

test('noStatsMessage for self and others', () => {
  assert.match(noStatsMessage(null), /^No Wordle results yet/);
  assert.equal(noStatsMessage('alex'), "alex hasn't recorded any Wordle results yet.");
});
