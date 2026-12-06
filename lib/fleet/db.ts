import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";

let connection: DatabaseSync | undefined;

export function database() {
  if (connection) return connection;
  const filename = process.env.FLEET_DATABASE_PATH || path.join(process.cwd(), ".fleet", "fleet.sqlite");
  mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','pilot')),
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS invites (
      token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','pilot')),
      expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS drones (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, firmware TEXT NOT NULL,
      owner_id TEXT NOT NULL REFERENCES users(id), token_hash TEXT UNIQUE NOT NULL,
      last_seen INTEGER, telemetry TEXT, capabilities TEXT NOT NULL DEFAULT '[]', created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS commands (
      id TEXT PRIMARY KEY, drone_id TEXT NOT NULL REFERENCES drones(id), actor_id TEXT NOT NULL REFERENCES users(id),
      action TEXT NOT NULL, status TEXT NOT NULL, request_id TEXT NOT NULL, created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL, dispatched_at INTEGER, detail TEXT NOT NULL DEFAULT '',
      UNIQUE(drone_id, request_id)
    );
    CREATE TABLE IF NOT EXISTS audit (
      id INTEGER PRIMARY KEY, actor_id TEXT, event TEXT NOT NULL, subject_id TEXT, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, reset_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS commands_drone_status ON commands(drone_id, status);
    CREATE INDEX IF NOT EXISTS drones_owner ON drones(owner_id);
  `);
  connection = db;
  return db;
}

// Transactions never await: the entire authorization and mutation is atomic.
export function transaction<T>(work: () => T): T {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function audit(actor: string | null, event: string, subject: string | null = null) {
  database().prepare("INSERT INTO audit(actor_id,event,subject_id,created_at) VALUES(?,?,?,?)").run(actor, event, subject, Date.now());
}
