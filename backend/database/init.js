const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Ensure database directory exists
const dbDir = path.join(__dirname);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = process.env.DATABASE_PATH || path.join(__dirname, 'agents.db');
const db = new sqlite3.Database(dbPath);

// Initialize database tables
const initDatabase = () => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Tasks table
      db.run(`
        CREATE TABLE IF NOT EXISTS tasks (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          description TEXT,
          schedule TEXT,
          status TEXT DEFAULT 'pending',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          next_run DATETIME,
          last_run DATETIME
        )
      `, (err) => {
        if (err) console.error('Error creating tasks table:', err);
      });

      // Content history table
      db.run(`
        CREATE TABLE IF NOT EXISTS content_history (
          id TEXT PRIMARY KEY,
          prompt TEXT NOT NULL,
          response TEXT NOT NULL,
          type TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) console.error('Error creating content_history table:', err);
      });

      // Data processing history table
      db.run(`
        CREATE TABLE IF NOT EXISTS data_history (
          id TEXT PRIMARY KEY,
          filename TEXT NOT NULL,
          file_type TEXT,
          rows_processed INTEGER,
          status TEXT,
          result TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) console.error('Error creating data_history table:', err);
      });

      // Code execution history table
      db.run(`
        CREATE TABLE IF NOT EXISTS code_history (
          id TEXT PRIMARY KEY,
          language TEXT NOT NULL,
          code TEXT NOT NULL,
          output TEXT,
          error TEXT,
          execution_time INTEGER,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) console.error('Error creating code_history table:', err);
        resolve();
      });

      // Research history table
      db.run(`
        CREATE TABLE IF NOT EXISTS research_history (
          id TEXT PRIMARY KEY,
          query TEXT NOT NULL,
          results TEXT,
          sources INTEGER,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) console.error('Error creating research_history table:', err);
      });
    });
  });
};

module.exports = { db, initDatabase };
