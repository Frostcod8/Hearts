const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const {
    validateUsername,
    validatePassword,
    validateAvatar,
    sanitizeUser
} = require('../utils/validation');

function createAuthMiddleware(config) {
    return function requireAuth(req, res, next) {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        const token = authHeader.slice(7).trim();
        if (!token) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        try {
            req.user = jwt.verify(token, config.jwtSecret);
            return next();
        } catch (err) {
            return res.status(401).json({ error: 'Invalid or expired token' });
        }
    };
}

function createAuthRouter({ db, config, onAvatarUpdated }) {
    const router = express.Router();
    const requireAuth = createAuthMiddleware(config);

    router.post('/register', async (req, res) => {
        try {
            const { username, password } = req.body || {};
            if (!username || !password) {
                return res.status(400).json({ error: 'Missing fields' });
            }

            const usernameResult = validateUsername(username, config);
            if (!usernameResult.ok) {
                return res.status(400).json({ error: usernameResult.error });
            }

            const passwordResult = validatePassword(password, config);
            if (!passwordResult.ok) {
                return res.status(400).json({ error: passwordResult.error });
            }

            const hash = await bcrypt.hash(passwordResult.value, 10);
            try {
                await db.run(
                    'INSERT INTO users (username, password_hash) VALUES (?, ?)',
                    [usernameResult.value, hash]
                );
            } catch (err) {
                if (err && err.code === 'SQLITE_CONSTRAINT') {
                    return res.status(409).json({ error: 'Username already exists' });
                }
                throw err;
            }

            return res.status(201).json({ success: true });
        } catch (err) {
            console.error('[ERROR] /api/register:', err.message);
            return res.status(500).json({ error: 'Internal server error' });
        }
    });

    router.post('/login', async (req, res) => {
        try {
            const { username, password } = req.body || {};
            if (typeof username !== 'string' || typeof password !== 'string') {
                return res.status(400).json({ error: 'Missing fields' });
            }

            const cleanUsername = username.trim();
            const cleanPassword = password.trim();
            if (!cleanUsername || !cleanPassword) {
                return res.status(400).json({ error: 'Invalid credentials' });
            }

            const row = await db.get('SELECT * FROM users WHERE username = ?', [cleanUsername]);
            if (!row) {
                return res.status(400).json({ error: 'Invalid credentials' });
            }

            const matched = await bcrypt.compare(cleanPassword, row.password_hash);
            if (!matched) {
                return res.status(400).json({ error: 'Invalid credentials' });
            }

            const token = jwt.sign(
                { id: row.id, username: row.username },
                config.jwtSecret,
                { expiresIn: config.jwtExpiresIn }
            );
            return res.json({ success: true, token, user: sanitizeUser(row) });
        } catch (err) {
            console.error('[ERROR] /api/login:', err.message);
            return res.status(500).json({ error: 'Internal server error' });
        }
    });

    router.get('/profile/:username', async (req, res) => {
        try {
            const cleanUsername = typeof req.params.username === 'string' ? req.params.username.trim() : '';
            const row = await db.get(
                'SELECT id, username, games_played, wins, shoot_moons, busts, avatar FROM users WHERE username = ?',
                [cleanUsername]
            );
            if (!row) {
                return res.status(404).json({ error: 'User not found' });
            }

            const rankRow = await db.get(
                'SELECT COUNT(*) + 1 AS rank FROM users WHERE wins > ?',
                [row.wins]
            );

            return res.json({
                user: {
                    ...sanitizeUser(row),
                    rank: rankRow ? rankRow.rank : '-'
                }
            });
        } catch (err) {
            console.error('[ERROR] /api/profile:', err.message);
            return res.status(500).json({ error: 'Database error' });
        }
    });

    router.post('/updateAvatar', requireAuth, async (req, res) => {
        try {
            const { username, avatar } = req.body || {};
            const authUsername = req.user.username;

            if (username && username !== authUsername) {
                return res.status(403).json({ error: 'Cannot update another user\'s avatar' });
            }
            if (!avatar) {
                return res.status(400).json({ error: 'Missing fields' });
            }

            const validation = validateAvatar(avatar, config.avatarMaxLength);
            if (!validation.ok) {
                return res.status(400).json({ error: validation.error });
            }

            await db.run('UPDATE users SET avatar = ? WHERE username = ?', [avatar, authUsername]);
            if (typeof onAvatarUpdated === 'function') {
                onAvatarUpdated(authUsername, avatar);
            }

            return res.json({ success: true });
        } catch (err) {
            console.error('[ERROR] /api/updateAvatar:', err.message);
            return res.status(500).json({ error: 'Database error' });
        }
    });

    router.get('/history/:username', async (req, res) => {
        try {
            const cleanUsername = typeof req.params.username === 'string' ? req.params.username.trim() : '';
            const rows = await db.all(
                'SELECT id, username, match_date, score, rank, shot_moon FROM match_history WHERE username = ? ORDER BY match_date DESC, id DESC LIMIT 20',
                [cleanUsername]
            );
            return res.json({ history: rows });
        } catch (err) {
            console.error('[ERROR] /api/history:', err.message);
            return res.status(500).json({ error: 'Database error' });
        }
    });

    return router;
}

module.exports = { createAuthRouter, createAuthMiddleware };
