import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// A temporary file instead of ':memory:', so a second connection can set up old data and inspect tables.
const dir = mkdtempSync(join(tmpdir(), 'tallie-db-test-'));
const path = join(dir, 'test.db');
after(() => rmSync(dir, { recursive: true, force: true }));

// A database from before user_guilds existed, with results from two servers and one without a server.
const raw = new Database(path);
raw.exec(`
  CREATE TABLE results (
    id INTEGER PRIMARY KEY, user_id TEXT NOT NULL, game TEXT NOT NULL, puzzle_number INTEGER NOT NULL,
    solved INTEGER NOT NULL, score INTEGER, details TEXT, guild_id TEXT,
    submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (user_id, game, puzzle_number)
  );
  INSERT INTO results (user_id, game, puzzle_number, solved, score, guild_id) VALUES
    ('old1', 'wordle', 1, 1, 3, 'gA'),
    ('old1', 'wordle', 2, 1, 4, 'gA'),
    ('old1', 'connections', 1, 1, 0, 'gB'),
    ('old2', 'wordle', 1, 0, NULL, NULL);
`);

process.env.DATABASE_PATH = path;
const { addUserGuild, disableDailyPost, getGuildSettings, saveDailyPost } = await import('../src/db.js');
const { submitResult } = await import('../src/service.js');
const { currentPuzzleNumber } = await import('../src/games/wordle.js');

const guildsOf = (userId) =>
  raw.prepare('SELECT guild_id FROM user_guilds WHERE user_id = ? ORDER BY guild_id').pluck().all(userId);

test('opening the database fills user_guilds from existing results, once per pair', () => {
  addUserGuild('trigger', 'gX'); // first use opens the database
  assert.deepEqual(guildsOf('old1'), ['gA', 'gB']);
  assert.deepEqual(guildsOf('old2'), [], 'results without a server add nothing');
});

test('addUserGuild can be called repeatedly', () => {
  addUserGuild('u1', 'gA');
  addUserGuild('u1', 'gA');
  addUserGuild('u1', 'gB');
  assert.deepEqual(guildsOf('u1'), ['gA', 'gB']);
});

test('any /submit in a server adds the user to it, even when nothing is recorded', () => {
  const share = `Wordle ${currentPuzzleNumber()} 1/6 🟩🟩🟩🟩🟩`;
  assert.equal(submitResult(share, 's1', 'gA').status, 'recorded');
  assert.equal(submitResult(share, 's1', 'gB').status, 'duplicate', 'same result, another server');
  assert.equal(submitResult('hello', 's1', 'gC').status, 'unrecognized');
  assert.deepEqual(guildsOf('s1'), ['gA', 'gB', 'gC']);
});

test('guild settings: none until saved, then saved, overwritten, and turned off', () => {
  assert.equal(getGuildSettings('gS'), null);
  saveDailyPost('gS', { dailyChannelId: 'c1', dailyHour: 9, timezone: 'UTC' });
  assert.deepEqual(getGuildSettings('gS'), { dailyChannelId: 'c1', dailyHour: 9, timezone: 'UTC', lastPostedDate: null });

  saveDailyPost('gS', { dailyChannelId: 'c2', dailyHour: 18, timezone: 'Asia/Tokyo' });
  assert.deepEqual(getGuildSettings('gS'), { dailyChannelId: 'c2', dailyHour: 18, timezone: 'Asia/Tokyo', lastPostedDate: null });

  disableDailyPost('gS');
  assert.deepEqual(getGuildSettings('gS'), { dailyChannelId: null, dailyHour: 18, timezone: 'Asia/Tokyo', lastPostedDate: null });
  disableDailyPost('gNever'); // a server with no settings: nothing to turn off
  assert.equal(getGuildSettings('gNever'), null);
});

test('saving the daily post keeps last_posted_date', () => {
  saveDailyPost('gP', { dailyChannelId: 'c1', dailyHour: 9, timezone: 'UTC' });
  raw.prepare("UPDATE guild_settings SET last_posted_date = '2026-12-18' WHERE guild_id = 'gP'").run();
  saveDailyPost('gP', { dailyChannelId: 'c1', dailyHour: 10, timezone: 'UTC' });
  assert.equal(getGuildSettings('gP').lastPostedDate, '2026-12-18');
});
