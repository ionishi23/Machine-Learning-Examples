import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = process.env.DB_PATH
  ? path.resolve(process.cwd(), process.env.DB_PATH)
  : path.resolve(process.cwd(), 'navigator.db');

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    initSchema(db);
  }
  return db;
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS knowledge_base (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      content TEXT NOT NULL DEFAULT '',
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    INSERT OR IGNORE INTO knowledge_base (id, content)
    VALUES (1, '');
  `);
}

export function getKnowledgeBase(): string {
  const db = getDb();
  const row = db.prepare('SELECT content FROM knowledge_base WHERE id = 1').get() as
    | { content: string }
    | undefined;
  return row?.content ?? '';
}

export function setKnowledgeBase(content: string): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO knowledge_base (id, content, updated_at)
    VALUES (1, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at
  `).run(content);
}
