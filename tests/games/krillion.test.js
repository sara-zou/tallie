import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseKrillion, currentPuzzleNumber, krillion } from '../../src/games/krillion.js';

// Real share texts (#153 = 2026-12-15).
const OLDER = `Krillion #139 🦐
275

🏮🐟🐟🫧🐟🦑🐟`;

const TODAY = `Krillion #153 🦐
260

🫧🫧🐟🐟🦑🦑🦑`;

const TODAY_OTHER = `Krillion #153 🦐
365

🫧🏮🦑🐟🦑🦑🦑`;

const EVERY_TIER = `Krillion #153 🦐
345

⬛🐟🦑🏮🌟🫧🦑`;

const NO_ANSWERS = `Krillion #153 🦐
0

⬛⬛⬛⬛⬛⬛⬛`;

const tiers = (blank, bubble, fish, squid, lantern, star) => ({ blank, bubble, fish, squid, lantern, star });
const result = (puzzleNumber, score, details) => ({ game: 'krillion', puzzleNumber, solved: score !== null, score, details });

test('real samples', () => {
  assert.deepEqual(parseKrillion(OLDER), result(139, 275, tiers(0, 1, 4, 1, 1, 0)));
  assert.deepEqual(parseKrillion(TODAY), result(153, 260, tiers(0, 2, 2, 3, 0, 0)));
  assert.deepEqual(parseKrillion(TODAY_OTHER), result(153, 365, tiers(0, 1, 1, 4, 1, 0)));
  assert.deepEqual(parseKrillion(EVERY_TIER), result(153, 345, tiers(1, 1, 1, 2, 1, 1)));
});

test('no answers at all is a fail', () => {
  assert.deepEqual(parseKrillion(NO_ANSWERS), result(153, null, tiers(7, 0, 0, 0, 0, 0)));
});

test('text before and after the share block', () => {
  assert.equal(parseKrillion(`deep dive today\n${TODAY}\nlol`).score, 260);
  assert.equal(parseKrillion(`here's mine: ${TODAY}`).score, 260);
});

test('formatting messiness', () => {
  assert.equal(parseKrillion(TODAY.replace(/\n/g, '\r\n')).score, 260, 'CRLF');
  assert.equal(parseKrillion(EVERY_TIER.replace(/([⬛🌟])/gu, '$1️')).score, 345, 'variation selectors');
  assert.equal(parseKrillion(TODAY.replace(/\n/g, '  \n\n  ')).score, 260, 'extra whitespace');
  assert.equal(parseKrillion(TODAY.replace(' 🦐', '')).score, 260, 'no shrimp');
  assert.equal(parseKrillion(TODAY.replace(' 🦐', '🦐')).score, 260, 'shrimp with no space');
});

test('single-line form (slash command input turns newlines into spaces)', () => {
  const oneLine = (s) => s.replace(/\s*\n\s*/g, ' ');
  assert.equal(parseKrillion(oneLine(TODAY)).score, 260);
  assert.equal(parseKrillion(oneLine(NO_ANSWERS)).solved, false);
  assert.equal(parseKrillion(`${oneLine(EVERY_TIER)} nice`).score, 345, 'trailing text');
});

test('puzzle number separators', () => {
  assert.equal(parseKrillion(TODAY.replace('153', '1,153')).puzzleNumber, 1153);
  assert.equal(parseKrillion(TODAY.replace('153', '1.153')).puzzleNumber, 1153);
  assert.equal(parseKrillion(TODAY.replace('153', '1,15')), null, 'malformed separator');
});

test('only the first result is recorded', () => {
  assert.equal(parseKrillion(`${OLDER}\n\n${TODAY}`).puzzleNumber, 139);
});

test('rejects text that is not a valid daily share', () => {
  assert.equal(parseKrillion('hello everyone'), null);
  assert.equal(parseKrillion('Krillion #153 🦐\n260'), null, 'header without grid');
  assert.equal(parseKrillion('Krillion #153 🦐\n\n🫧🫧🐟🐟🦑🦑🦑'), null, 'no score');
  assert.equal(parseKrillion(TODAY.replace('#', '')), null, 'no #');
  assert.equal(parseKrillion(TODAY.replace('Krillion #', 'Krillion Unlimited #')), null, 'another mode');
  assert.equal(parseKrillion(TODAY.replace('🫧🫧', '🫧')), null, '6 answers');
  assert.equal(parseKrillion(TODAY.replace('🫧🫧', '🫧🫧🫧')), null, '8 answers');
  assert.equal(parseKrillion(`${TODAY}\n🫧🫧🐟🐟🦑🦑🦑`), null, 'two rows');
  assert.equal(parseKrillion(TODAY.replace('260', '701')), null, 'over 700');
  assert.equal(parseKrillion(NO_ANSWERS.replace('\n0\n', '\n50\n')), null, 'points with no answers');
});

test('currentPuzzleNumber uses the UTC date', () => {
  assert.equal(currentPuzzleNumber(new Date('2026-07-16T00:00:00Z')), 1);
  assert.equal(currentPuzzleNumber(new Date('2026-12-15T00:00:00Z')), 153);
  assert.equal(currentPuzzleNumber(new Date('2026-12-15T23:59:59Z')), 153);
  assert.equal(currentPuzzleNumber(new Date('2026-12-14T23:59:59Z')), 152);
});

test('formatScore', () => {
  assert.equal(krillion.formatScore(parseKrillion(TODAY)), 'scored 260');
  assert.equal(krillion.formatScore(parseKrillion(EVERY_TIER)), 'scored 345 · found a one in a krillion 🌟');
  assert.equal(krillion.formatScore(parseKrillion(EVERY_TIER.replace('🫧', '🌟'))), 'scored 345 · found 2 one-in-a-krillion answers 🌟');
  assert.equal(krillion.formatScore(parseKrillion(NO_ANSWERS)), 'no answers');
});

test('points: 450+ = 6, 350+ = 5, 250+ = 4, 150+ = 3, lower = 2, no answers = 1', () => {
  const points = (score) => krillion.points({ solved: score !== null, score });
  assert.deepEqual([700, 450, 449, 350, 349, 250, 249, 150, 149, 0, null].map(points), [6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1]);
});

test('scoreBucket puts each score in one of the scoreKeys rows', () => {
  const rows = [0, 99, 100, 345, 599, 600, 700].map(krillion.scoreBucket);
  assert.deepEqual(rows, ['0–99', '0–99', '100–199', '300–399', '500–599', '600–700', '600–700']);
  for (let score = 0; score <= 700; score++) assert.ok(krillion.scoreKeys.includes(krillion.scoreBucket(score)), `${score}`);
});
