const Database = require('better-sqlite3');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || '/tmp/ber_reader.db';

let db;
try {
  db = new Database(DB_PATH);
} catch (err) {
  if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);
  db = new Database(DB_PATH);
}

function run(sql, params = []) {
  const r = db.prepare(sql).run(...params);
  return Promise.resolve({ id: r.lastInsertRowid, changes: r.changes });
}

function all(sql, params = []) {
  return Promise.resolve(db.prepare(sql).all(...params));
}

function init() {
  db.exec(`CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT UNIQUE, title TEXT, content TEXT,
    summary TEXT, wordCount INTEGER, sources TEXT, createdAt TEXT
  )`);
  try { db.exec('ALTER TABLE articles ADD COLUMN sources TEXT'); } catch(e) {}
  db.exec(`CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT, articleDate TEXT, selectedText TEXT,
    note TEXT, startOffset INTEGER, endOffset INTEGER, createdAt TEXT
  )`);
  return Promise.resolve();
}

module.exports = { db, run, all, init };
