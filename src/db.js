// Storage. All SQL lives here so SQLite can be swapped for something else later.
import Database from 'better-sqlite3';
import { fileURLToPath } from 'node:url';

const DEFAULT_PATH = fileURLToPath(new URL('../tallie.db', import.meta.url));

let db;
let insertResult;
let selectResults;
let selectLatestGame;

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
    )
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
}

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
  return selectResults
    .all(userId, game)
    .map((r) => ({ ...r, solved: r.solved === 1, details: r.details ? JSON.parse(r.details) : null }));
}

/** The game a user submitted most recently, or null if they haven't submitted anything. */
export function getLatestGame(userId) {
  open();
  return selectLatestGame.get(userId)?.game ?? null;
}
