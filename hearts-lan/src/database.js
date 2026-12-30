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
            avatar TEXT,
            elo INTEGER DEFAULT 1200,
            equipped_card_back TEXT DEFAULT '',
            equipped_avatar_frame TEXT DEFAULT ''
        )`
    );

    const userColumns = await allAsync(db, 'PRAGMA table_info(users)');
    if (!userColumns.some(col => col.name === 'avatar')) {
        await execAsync(db, 'ALTER TABLE users ADD COLUMN avatar TEXT');
    }
    if (!userColumns.some(col => col.name === 'elo')) {
        await execAsync(db, 'ALTER TABLE users ADD COLUMN elo INTEGER DEFAULT 1200');
    }
    if (!userColumns.some(col => col.name === 'equipped_card_back')) {
        await execAsync(db, "ALTER TABLE users ADD COLUMN equipped_card_back TEXT DEFAULT ''");
    }
    if (!userColumns.some(col => col.name === 'equipped_avatar_frame')) {
        await execAsync(db, "ALTER TABLE users ADD COLUMN equipped_avatar_frame TEXT DEFAULT ''");
    }

    await execAsync(
        db,
        `CREATE TABLE IF NOT EXISTS match_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL,
            match_date DATETIME DEFAULT CURRENT_TIMESTAMP,
            score INTEGER NOT NULL,
            rank INTEGER NOT NULL,
            shot_moon BOOLEAN DEFAULT 0,
            elo_change INTEGER DEFAULT 0
        )`
    );

    const historyColumns = await allAsync(db, 'PRAGMA table_info(match_history)');
    if (!historyColumns.some(col => col.name === 'elo_change')) {
        await execAsync(db, 'ALTER TABLE match_history ADD COLUMN elo_change INTEGER DEFAULT 0');
    }

    await execAsync(
        db,
        `CREATE TABLE IF NOT EXISTS rivalry_stats (
            from_user TEXT NOT NULL,
            to_user TEXT NOT NULL,
            qs_fed INTEGER DEFAULT 0,
            hearts_fed INTEGER DEFAULT 0,
            moon_blocked INTEGER DEFAULT 0,
            matches_together INTEGER DEFAULT 0,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (from_user, to_user)
        )`
    );

    await execAsync(
        db,
        'CREATE INDEX IF NOT EXISTS idx_match_history_username_date ON match_history(username, match_date DESC)'
    );
    await execAsync(
        db,
        'CREATE INDEX IF NOT EXISTS idx_rivalry_qs_fed ON rivalry_stats(qs_fed DESC, hearts_fed DESC)'
    );
}

module.exports = { createDatabase };
