// SQLite database with ordered SQL migrations (migrations/NNN_name.sql), applied once each.
import Database from 'better-sqlite3'; import fs from 'node:fs'; import path from 'node:path';
const MIG_DIR = path.join(path.dirname(new URL(import.meta.url).pathname), '../migrations');
export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file); db.pragma('journal_mode = WAL'); db.pragma('foreign_keys = ON'); db.pragma('busy_timeout = 5000');
  migrate(db); return db;
}
export function migrate(db) {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)');
  const done = new Set(db.prepare('SELECT name FROM schema_migrations').all().map((r) => r.name)); const applied = [];
  for (const f of fs.readdirSync(MIG_DIR).filter((x) => /^\d+_.+\.sql$/.test(x)).sort()) {
    if (done.has(f)) continue; const sql = fs.readFileSync(path.join(MIG_DIR, f), 'utf8');
    db.transaction(() => { db.exec(sql); db.prepare('INSERT INTO schema_migrations VALUES (?, ?)').run(f, Date.now()); })(); applied.push(f);
  }
  return applied;
}
export const now = () => Date.now();
export const json = (s, d = null) => { try { return s == null ? d : JSON.parse(s); } catch { return d; } };
