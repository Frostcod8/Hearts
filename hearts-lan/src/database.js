const sqlite3 = require('sqlite3').verbose();

function createDatabase(dbPath) {
    let raw;

    const ready = new Promise((resolve, reject) => {
        raw = new sqlite3.Database(dbPath, (err) => {
            if (err) {
                console.error('Error opening database:', err.message);
                return reject(err);
            }
            console.log(`Connected to the SQLite database (${dbPath}).`);
            initSchema(raw, dbPath).then(resolve).catch(reject);
        });
    });

    function run(sql, params = []) {
        return new Promise((resolve, reject) => {
            raw.run(sql, params, function (err) {
                if (err) return reject(err);
                resolve({ lastID: this.lastID, changes: this.changes });
            });
        });
    }

    function get(sql, params = []) {
        return new Promise((resolve, reject) => {
            raw.get(sql, params, (err, row) => {
                if (err) return reject(err);
                resolve(row);
            });
        });
    }

    function all(sql, params = []) {
        return new Promise((resolve, reject) => {
            raw.all(sql, params, (err, rows) => {
                if (err) return reject(err);
                resolve(rows);
            });
        });
    }

    function close() {
        return new Promise((resolve, reject) => {
            raw.close((err) => {
                if (err) return reject(err);
                resolve();
            });
        });
    }

    return { raw, ready, run, get, all, close };
}

function execAsync(db, sql) {
    return new Promise((resolve, reject) => {
        db.run(sql, (err) => {
            if (err) return reject(err);
            resolve();
        });
    });
}

function allAsync(db, sql) {
    return new Promise((resolve, reject) => {
        db.all(sql, (err, rows) => {
            if (err) return reject(err);
            resolve(rows);
        });
    });
}

async function initSchema(db, dbPath) {
    await execAsync(db, 'PRAGMA busy_timeout = 5000');
    if (dbPath !== ':memory:') {
        await execAsync(db, 'PRAGMA journal_mode = WAL');
        await execAsync(db, 'PRAGMA synchronous = NORMAL');
    }

    await execAsync(
        db,
        `CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            games_played INTEGER DEFAULT 0,
            wins INTEGER DEFAULT 0,
            shoot_moons INTEGER DEFAULT 0,
            busts INTEGER DEFAULT 0,
            avatar TEXT
        )`
    );

    const columns = await allAsync(db, 'PRAGMA table_info(users)');
    if (!columns.some(col => col.name === 'avatar')) {
        await execAsync(db, 'ALTER TABLE users ADD COLUMN avatar TEXT');
    }

    await execAsync(
        db,
        `CREATE TABLE IF NOT EXISTS match_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL,
            match_date DATETIME DEFAULT CURRENT_TIMESTAMP,
            score INTEGER NOT NULL,
            rank INTEGER NOT NULL,
            shot_moon BOOLEAN DEFAULT 0
        )`
    );

    await execAsync(
        db,
        'CREATE INDEX IF NOT EXISTS idx_match_history_username_date ON match_history(username, match_date DESC)'
    );
}

module.exports = { createDatabase };
