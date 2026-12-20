import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchTimezones, normalizeTimezone } from '../src/schedule.js';

test('normalizeTimezone gives the canonical name, or null for one that does not exist', () => {
  assert.equal(normalizeTimezone('America/New_York'), 'America/New_York');
  assert.equal(normalizeTimezone('america/new_york'), 'America/New_York');
  assert.equal(normalizeTimezone(' UTC '), 'UTC');
  assert.equal(normalizeTimezone('Mars/Olympus'), null);
  assert.equal(normalizeTimezone(''), null);
});

test('matchTimezones: case-insensitive, spaces match underscores, at most 25', () => {
  assert.ok(matchTimezones('new york').includes('America/New_York'));
  assert.ok(matchTimezones('TOKYO').includes('Asia/Tokyo'));
  assert.equal(matchTimezones('')[0], 'UTC', 'UTC first when nothing is typed');
  assert.equal(matchTimezones('').length, 25);
  assert.deepEqual(matchTimezones('zzzz'), []);
});
