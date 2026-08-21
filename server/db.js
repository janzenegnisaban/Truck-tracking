const path = require("path");
const Database = require("better-sqlite3");

const DB_PATH = path.join(__dirname, "..", "data", "fleettrack.db");

// Ensure the data directory exists
const fs = require("fs");
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS companies (
    id   TEXT PRIMARY KEY,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id         TEXT PRIMARY KEY,
    company_id TEXT NOT NULL REFERENCES companies(id),
    name       TEXT NOT NULL,
    email      TEXT NOT NULL UNIQUE,
    password   TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id),
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS trucks (
    id         TEXT PRIMARY KEY,
    company_id TEXT NOT NULL REFERENCES companies(id),
    name       TEXT NOT NULL,
    plate      TEXT NOT NULL,
    driver_id  TEXT REFERENCES drivers(id),
    lat        REAL,
    lng        REAL,
    speed      REAL DEFAULT 0,
    heading    REAL DEFAULT 0,
    status     TEXT NOT NULL DEFAULT 'offline',
    last_seen  INTEGER
  );

  CREATE TABLE IF NOT EXISTS drivers (
    id          TEXT PRIMARY KEY,
    company_id  TEXT NOT NULL REFERENCES companies(id),
    name        TEXT NOT NULL,
    phone       TEXT,
    truck_id    TEXT REFERENCES trucks(id),
    track_token TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS positions (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    truck_id  TEXT NOT NULL REFERENCES trucks(id),
    lat       REAL NOT NULL,
    lng       REAL NOT NULL,
    speed     REAL DEFAULT 0,
    heading   REAL DEFAULT 0,
    at        INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  );

  CREATE TABLE IF NOT EXISTS alerts (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id TEXT NOT NULL REFERENCES companies(id),
    truck_id TEXT REFERENCES trucks(id),
    title    TEXT NOT NULL,
    detail   TEXT NOT NULL DEFAULT '',
    at       INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  );

  CREATE INDEX IF NOT EXISTS idx_positions_truck ON positions(truck_id, at DESC);
  CREATE INDEX IF NOT EXISTS idx_alerts_company  ON alerts(company_id, at DESC);
  CREATE INDEX IF NOT EXISTS idx_sessions_user   ON sessions(user_id);
`);

module.exports = db;
