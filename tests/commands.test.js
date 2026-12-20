import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commands } from '../src/commands.js';
import { GAMES } from '../src/games/registry.js';

// Catches what Discord would otherwise reject at `npm run deploy-commands`.
test('every command builds valid Discord JSON, with a unique name', () => {
  const names = new Set();
  for (const command of commands) {
    const json = command.data.toJSON(); // discord.js validates names, lengths, and options here
    assert.ok(!names.has(json.name), `duplicate command /${json.name}`);
    names.add(json.name);
    assert.equal(typeof command.execute, 'function', `/${json.name} has no execute`);
  }
});

test('every game has a link command', () => {
  const names = commands.map((c) => c.data.name);
  for (const game of GAMES) assert.ok(names.includes(game.id), `missing /${game.id}`);
});

test('/stats and /leaderboard offer every game as a choice', () => {
  for (const name of ['stats', 'leaderboard']) {
    const json = commands.find((c) => c.data.name === name).data.toJSON();
    const choices = json.options.find((o) => o.name === 'game').choices.map((c) => c.value);
    assert.deepEqual(choices, GAMES.map((game) => game.id), `/${name}`);
  }
});

test('/submit names every game', () => {
  const { description } = commands.find((c) => c.data.name === 'submit').data;
  for (const game of GAMES) assert.match(description, new RegExp(game.name));
});

test('/leaderboard offers every period, this week first', () => {
  const json = commands.find((c) => c.data.name === 'leaderboard').data.toJSON();
  const choices = json.options.find((o) => o.name === 'period').choices.map((c) => c.value);
  assert.deepEqual(choices, ['this-week', 'last-week', 'all-time']);
});

test('/settings daily offers every hour 0-23 and autocompletes the timezone', () => {
  const command = commands.find((c) => c.data.name === 'settings');
  const daily = command.data.toJSON().options.find((o) => o.name === 'daily');
  const hours = daily.options.find((o) => o.name === 'hour').choices.map((c) => c.value);
  assert.deepEqual(hours, Array.from({ length: 24 }, (_, hour) => hour));
  assert.equal(daily.options.find((o) => o.name === 'timezone').autocomplete, true);
  assert.equal(typeof command.autocomplete, 'function');
});

test('/settings has daily, daily-off, daily-preview, and show', () => {
  const json = commands.find((c) => c.data.name === 'settings').data.toJSON();
  assert.deepEqual(json.options.map((o) => o.name).sort(), ['daily', 'daily-off', 'daily-preview', 'show']);
});
