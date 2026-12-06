// Storage. All SQL lives here so SQLite can be swapped for something else later.
import Database from 'better-sqlite3';
import { fileURLToPath } from 'node:url';

const DEFAULT_PATH = fileURLToPath(new URL('../tallie.db', import.meta.url));

let db;
let insertResult;
let selectResults;
let selectLatestGame;
let insertUserGuild;
let selectGuildResults;

// Opened on first use, so scripts that only import commands (like deploy-commands) don't create the file.
function open() {
  if (db) return;
  db = new Database(process.env.DATABASE_PATH ?? DEFAULT_PATH);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS results (
      id            INTEGER PRIMARY KEY,
      user_id       TEXT    NOT NULL,
      game          TEXT    NOT NULL,
      puzzle_number INTEGER NOT NULL,
      solved        INTEGER NOT NULL,
      score         INTEGER,
      details       TEXT,
      guild_id      TEXT,
      submitted_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      UNIQUE (user_id, game, puzzle_number)
    );

    -- Which servers each user has used Tallie in, so leaderboards can list a server's players
    -- without the privileged Server Members intent.
    CREATE TABLE IF NOT EXISTS user_guilds (
      user_id  TEXT NOT NULL,
      guild_id TEXT NOT NULL,
      PRIMARY KEY (user_id, guild_id)
    );
    -- The primary key is ordered by user; leaderboards look users up by server.
    CREATE INDEX IF NOT EXISTS user_guilds_by_guild ON user_guilds (guild_id, user_id);

    -- Fill in from results submitted before user_guilds existed. Adds nothing once they're all in.
    INSERT OR IGNORE INTO user_guilds (user_id, guild_id)
    SELECT DISTINCT user_id, guild_id FROM results WHERE guild_id IS NOT NULL;
  `);
  insertResult = db.prepare(`
    INSERT INTO results (user_id, game, puzzle_number, solved, score, details, guild_id)
    VALUES (@userId, @game, @puzzleNumber, @solved, @score, @details, @guildId)
    ON CONFLICT (user_id, game, puzzle_number) DO NOTHING
  `);
  selectResults = db.prepare(`
    SELECT puzzle_number AS puzzleNumber, solved, score, details
    FROM results
    WHERE user_id = ? AND game = ?
    ORDER BY puzzle_number
  `);
  selectLatestGame = db.prepare(`
    SELECT game FROM results
    WHERE user_id = ?
    ORDER BY submitted_at DESC, id DESC
    LIMIT 1
  `);
  insertUserGuild = db.prepare(`
    INSERT OR IGNORE INTO user_guilds (user_id, guild_id) VALUES (?, ?)
  `);
  selectGuildResults = db.prepare(`
    SELECT r.user_id AS userId, r.puzzle_number AS puzzleNumber, r.solved, r.score, r.details
    FROM results r
    JOIN user_guilds ug ON ug.user_id = r.user_id AND ug.guild_id = @guildId
    WHERE r.game = @game AND (@from IS NULL OR r.puzzle_number BETWEEN @from AND @to)
  `);
}

const toResult = (row) => ({ ...row, solved: row.solved === 1, details: row.details ? JSON.parse(row.details) : null });

/** Save a parsed result. Returns 'inserted', or 'duplicate' if this user already recorded that puzzle. */
export function addResult(result, userId, guildId) {
  open();
  const info = insertResult.run({
    userId,
    guildId,
    game: result.game,
    puzzleNumber: result.puzzleNumber,
    solved: result.solved ? 1 : 0,
    score: result.score,
    details: result.details ? JSON.stringify(result.details) : null,
  });
  return info.changes === 1 ? 'inserted' : 'duplicate';
}

/** A user's results for one game, oldest puzzle first. */
export function getResults(userId, game) {
  open();
  return selectResults.all(userId, game).map(toResult);
}

/** The game a user submitted most recently, or null if they haven't submitted anything. */
export function getLatestGame(userId) {
  open();
  return selectLatestGame.get(userId)?.game ?? null;
}

/** Record that a user has used Tallie in a server. Safe to call repeatedly. */
export function addUserGuild(userId, guildId) {
  open();
  insertUserGuild.run(userId, guildId);
}

/**
 * Results for one game from everyone who has used Tallie in this server, wherever they submitted them.
 * from/to: an inclusive range of puzzle numbers, or leave both out for every puzzle.
 */
export function getGuildResults(guildId, game, from = null, to = null) {
  open();
  return selectGuildResults.all({ guildId, game, from, to }).map(toResult);
}
