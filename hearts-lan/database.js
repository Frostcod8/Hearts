const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'hearts.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        initDb();
    }
});

function initDb() {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        games_played INTEGER DEFAULT 0,
        wins INTEGER DEFAULT 0,
        shoot_moons INTEGER DEFAULT 0,
        busts INTEGER DEFAULT 0,
        avatar TEXT
    )`, (err) => {
        if (!err) {
            // Try adding avatar column if it doesn't exist (for existing DBs)
            db.run("ALTER TABLE users ADD COLUMN avatar TEXT", (err) => {
                // Ignore error if column exists
            });
        }
    });

    db.run(`CREATE TABLE IF NOT EXISTS match_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        match_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        score INTEGER NOT NULL,
        rank INTEGER NOT NULL,
        shot_moon BOOLEAN DEFAULT 0
    )`);
}

module.exports = db;
