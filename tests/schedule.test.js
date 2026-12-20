import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDailyPostDue, localDate, localDay, localHour, matchTimezones, normalizeTimezone } from '../src/schedule.js';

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

const at = (iso) => new Date(iso);

test('localDate and localHour read the timezone clock', () => {
  const now = at('2026-12-19T03:30:00Z');
  assert.equal(localDate(now, 'UTC'), '2026-12-19');
  assert.equal(localHour(now, 'UTC'), 3);
  assert.equal(localDate(now, 'America/New_York'), '2026-12-18');
  assert.equal(localHour(now, 'America/New_York'), 22);
  assert.equal(localDate(now, 'Asia/Kolkata'), '2026-12-19');
  assert.equal(localHour(now, 'Asia/Kolkata'), 9, 'half-hour offsets: 09:00 IST');
  assert.equal(localHour(at('2026-12-19T05:00:00Z'), 'America/New_York'), 0, 'midnight is 0, not 24');
});

test('localHour follows daylight saving time', () => {
  // New York moves its clocks forward on 2026-03-08.
  assert.equal(localHour(at('2026-03-07T14:00:00Z'), 'America/New_York'), 9);
  assert.equal(localHour(at('2026-03-08T14:00:00Z'), 'America/New_York'), 10);
});

test('localDay is noon UTC on the timezone date', () => {
  assert.equal(localDay(at('2026-12-19T03:30:00Z'), 'America/New_York').toISOString(), '2026-12-18T12:00:00.000Z');
});

const settings = { dailyChannelId: 'c', dailyHour: 9, timezone: 'America/New_York', lastPostedDate: null };

test('isDailyPostDue: from the hour on, on the server clock, once a day', () => {
  assert.equal(isDailyPostDue(settings, at('2026-12-19T13:59:00Z')), false, '08:59 in New York');
  assert.equal(isDailyPostDue(settings, at('2026-12-19T14:00:00Z')), true, '09:00');
  assert.equal(isDailyPostDue(settings, at('2026-12-20T03:00:00Z')), true, '22:00, late after downtime');
  assert.equal(isDailyPostDue({ ...settings, lastPostedDate: '2026-12-19' }, at('2026-12-19T20:00:00Z')), false);
  assert.equal(isDailyPostDue({ ...settings, lastPostedDate: '2026-12-18' }, at('2026-12-19T20:00:00Z')), true);
});

test('isDailyPostDue: never when off; force ignores the hour and the last post', () => {
  const off = { ...settings, dailyChannelId: null };
  assert.equal(isDailyPostDue(off, at('2026-12-19T20:00:00Z')), false);
  assert.equal(isDailyPostDue(off, at('2026-12-19T20:00:00Z'), { force: true }), false);
  const posted = { ...settings, lastPostedDate: '2026-12-19' };
  assert.equal(isDailyPostDue(posted, at('2026-12-19T13:00:00Z'), { force: true }), true);
});
