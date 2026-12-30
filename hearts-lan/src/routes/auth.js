const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const {
    validateUsername,
    validatePassword,
    validateAvatar,
    sanitizeUser
} = require('../utils/validation');
const {
    getEloTier,
    computeCosmetics,
    computePlaystyleProfile
} = require('../game/rivalry');

function createRateLimiter({ windowMs, max }) {
    const hits = new Map();

    const cleanup = setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of hits.entries()) {
            if (entry.resetAt <= now) hits.delete(key);
        }
    }, Math.max(windowMs, 30000));
    if (cleanup.unref) cleanup.unref();

    return function rateLimit(req, res, next) {
        if (!max || max <= 0) return next();
        const key = req.ip || req.socket?.remoteAddress || 'unknown';
        const now = Date.now();
        let entry = hits.get(key);
        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(key, entry);
        }
        entry.count += 1;
        if (entry.count > max) {
            return res.status(429).json({ error: 'Too many requests, please try again later' });
        }
        return next();
    };
}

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

function createAuthRouter({ db, config, onAvatarUpdated, onCosmeticsUpdated }) {
    const router = express.Router();
    const requireAuth = createAuthMiddleware(config);
    const authLimiter = createRateLimiter({
        windowMs: config.authRateLimitWindowMs,
        max: config.authRateLimitMax
    });

    router.post('/register', authLimiter, async (req, res) => {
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

    router.post('/login', authLimiter, async (req, res) => {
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
                { id: row.id, username: row.username, isGuest: false },
                config.jwtSecret,
                { expiresIn: config.jwtExpiresIn }
            );
            return res.json({ success: true, token, user: sanitizeUser(row) });
        } catch (err) {
            console.error('[ERROR] /api/login:', err.message);
            return res.status(500).json({ error: 'Internal server error' });
        }
    });

    router.post('/guest', authLimiter, (req, res) => {
        try {
            const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
            const username = `Guest_${suffix}`;
            const token = jwt.sign(
                { id: null, username, isGuest: true },
                config.jwtSecret,
                { expiresIn: '24h' }
            );
            return res.json({
                success: true,
                token,
                user: {
                    id: null,
                    username,
                    isGuest: true,
                    games_played: 0,
                    wins: 0,
                    shoot_moons: 0,
                    busts: 0,
                    avatar: null
                }
            });
        } catch (err) {
            console.error('[ERROR] /api/guest:', err.message);
            return res.status(500).json({ error: 'Internal server error' });
        }
    });

    router.get('/leaderboard', async (req, res) => {
        try {
            const sort = req.query.sort === 'wins'
                ? 'wins'
                : (req.query.sort === 'moons' ? 'moons' : 'elo');
            const period = req.query.period === 'week'
                ? 'week'
                : (req.query.period === 'month' ? 'month' : 'all');

            const rivalryAggRows = await db.all(
                `SELECT from_user, SUM(qs_fed) AS qs_fed_total, SUM(moon_blocked) AS moon_blocked_total
                 FROM rivalry_stats
                 GROUP BY from_user`
            ).catch(() => []);
            const rivalryMap = new Map();
            rivalryAggRows.forEach(r => rivalryMap.set(r.from_user, r));

            if (period === 'week' || period === 'month') {
                const windowExpr = period === 'week' ? '-7 days' : '-30 days';
                const periodOrder = sort === 'moons'
                    ? 'shoot_moons DESC, wins DESC, elo_delta DESC'
                    : (sort === 'wins'
                        ? 'wins DESC, elo_delta DESC, games_played ASC'
                        : 'wins DESC, elo_delta DESC, COALESCE(u.elo, 1200) DESC');

                const rows = await db.all(
                    `SELECT m.username AS username,
                            COUNT(*) AS games_played,
                            SUM(CASE WHEN m.rank = 1 THEN 1 ELSE 0 END) AS wins,
                            SUM(CASE WHEN m.shot_moon > 0 THEN 1 ELSE 0 END) AS shoot_moons,
                            COALESCE(SUM(m.elo_change), 0) AS elo_delta,
                            ROUND(AVG(m.score), 1) AS avg_score,
                            u.avatar AS avatar,
                            COALESCE(u.elo, 1200) AS elo,
                            COALESCE(u.wins, 0) AS total_wins,
                            COALESCE(u.shoot_moons, 0) AS total_moons,
                            COALESCE(u.busts, 0) AS busts,
                            COALESCE(u.equipped_card_back, '') AS equipped_card_back,
                            COALESCE(u.equipped_avatar_frame, '') AS equipped_avatar_frame
                     FROM match_history m
                     LEFT JOIN users u ON u.username = m.username
                     WHERE m.match_date >= datetime('now', ?)
                     GROUP BY m.username
                     ORDER BY ${periodOrder}
                     LIMIT 15`,
                    [windowExpr]
                );

                const leaderboard = rows.map((row, index) => {
                    const riv = rivalryMap.get(row.username) || {};
                    const elo = Number.isFinite(Number(row.elo)) ? Number(row.elo) : 1200;
                    const cosmetics = computeCosmetics({
                        wins: row.total_wins,
                        shoot_moons: row.total_moons,
                        elo,
                        qs_fed_total: riv.qs_fed_total || 0,
                        moon_blocked_total: riv.moon_blocked_total || 0,
                        equipped_card_back: row.equipped_card_back,
                        equipped_avatar_frame: row.equipped_avatar_frame
                    });
                    return {
                        rank: index + 1,
                        username: row.username,
                        wins: row.wins,
                        games_played: row.games_played,
                        shoot_moons: row.shoot_moons,
                        busts: row.busts,
                        elo,
                        elo_delta: Number(row.elo_delta) || 0,
                        avg_score: Number(row.avg_score) || 0,
                        tier: getEloTier(elo),
                        cosmetics,
                        winRate: row.games_played > 0
                            ? Math.round((row.wins / row.games_played) * 100)
                            : 0,
                        avatar: row.avatar || null
                    };
                });

                return res.json({ leaderboard, sort, period });
            }

            const orderClause = sort === 'wins'
                ? 'wins DESC, COALESCE(elo, 1200) DESC, games_played ASC'
                : (sort === 'moons'
                    ? 'shoot_moons DESC, COALESCE(elo, 1200) DESC, wins DESC'
                    : 'COALESCE(elo, 1200) DESC, wins DESC, games_played ASC');

            const rows = await db.all(
                `SELECT username, wins, games_played, shoot_moons, busts, avatar, COALESCE(elo, 1200) AS elo,
                        COALESCE(equipped_card_back, '') AS equipped_card_back,
                        COALESCE(equipped_avatar_frame, '') AS equipped_avatar_frame
                 FROM users
                 WHERE games_played > 0
                 ORDER BY ${orderClause}
                 LIMIT 15`
            );

            const leaderboard = rows.map((row, index) => {
                const riv = rivalryMap.get(row.username) || {};
                const elo = Number.isFinite(Number(row.elo)) ? Number(row.elo) : 1200;
                const cosmetics = computeCosmetics({
                    wins: row.wins,
                    shoot_moons: row.shoot_moons,
                    elo,
                    qs_fed_total: riv.qs_fed_total || 0,
                    moon_blocked_total: riv.moon_blocked_total || 0,
                    equipped_card_back: row.equipped_card_back,
                    equipped_avatar_frame: row.equipped_avatar_frame
                });
                return {
                    rank: index + 1,
                    username: row.username,
                    wins: row.wins,
                    games_played: row.games_played,
                    shoot_moons: row.shoot_moons,
                    busts: row.busts,
                    elo,
                    tier: getEloTier(elo),
                    cosmetics,
                    winRate: row.games_played > 0
                        ? Math.round((row.wins / row.games_played) * 100)
                        : 0,
                    avatar: row.avatar || null
                };
            });

            return res.json({ leaderboard, sort, period });
        } catch (err) {
            console.error('[ERROR] /api/leaderboard:', err.message);
            return res.status(500).json({ error: 'Database error' });
        }
    });

    router.get('/rivalries', async (req, res) => {
        try {
            const nemeses = await db.all(
                `SELECT from_user, to_user, qs_fed, hearts_fed, moon_blocked, matches_together
                 FROM rivalry_stats
                 WHERE qs_fed > 0 OR hearts_fed > 0
                 ORDER BY qs_fed DESC, hearts_fed DESC, matches_together DESC
                 LIMIT 8`
            );

            const feeders = await db.all(
                `SELECT r.from_user AS username, SUM(r.qs_fed) AS total_qs, SUM(r.hearts_fed) AS total_hearts, u.avatar
                 FROM rivalry_stats r
                 LEFT JOIN users u ON u.username = r.from_user
                 GROUP BY r.from_user
                 HAVING total_qs > 0
                 ORDER BY total_qs DESC, total_hearts DESC
                 LIMIT 6`
            );

            const moonBlockers = await db.all(
                `SELECT r.from_user AS username, SUM(r.moon_blocked) AS total_blocked, u.avatar
                 FROM rivalry_stats r
                 LEFT JOIN users u ON u.username = r.from_user
                 GROUP BY r.from_user
                 HAVING total_blocked > 0
                 ORDER BY total_blocked DESC
                 LIMIT 6`
            );

            const moonShooters = await db.all(
                `SELECT username, shoot_moons, wins, COALESCE(elo, 1200) AS elo, avatar
                 FROM users
                 WHERE shoot_moons > 0
                 ORDER BY shoot_moons DESC, COALESCE(elo, 1200) DESC
                 LIMIT 6`
            );

            return res.json({
                nemeses,
                feeders,
                moonBlockers,
                moonShooters: moonShooters.map(row => ({
                    ...row,
                    tier: getEloTier(row.elo)
                }))
            });
        } catch (err) {
            console.error('[ERROR] /api/rivalries:', err.message);
            return res.status(500).json({ error: 'Database error' });
        }
    });

    router.get('/profile/:username', async (req, res) => {
        try {
            const cleanUsername = typeof req.params.username === 'string' ? req.params.username.trim() : '';
            const row = await db.get(
                `SELECT id, username, games_played, wins, shoot_moons, busts, avatar, COALESCE(elo, 1200) AS elo,
                        COALESCE(equipped_card_back, '') AS equipped_card_back,
                        COALESCE(equipped_avatar_frame, '') AS equipped_avatar_frame
                 FROM users WHERE username = ?`,
                [cleanUsername]
            );
            if (!row) {
                return res.status(404).json({ error: 'User not found' });
            }

            const rankRow = await db.get(
                'SELECT COUNT(*) + 1 AS rank FROM users WHERE COALESCE(elo, 1200) > ?',
                [row.elo]
            );

            const [fedMostTo, fedMostBy, agg, matchAgg] = await Promise.all([
                db.all(
                    `SELECT to_user AS opponent, qs_fed, hearts_fed, moon_blocked, matches_together
                     FROM rivalry_stats
                     WHERE from_user = ? AND (qs_fed > 0 OR hearts_fed > 0 OR moon_blocked > 0)
                     ORDER BY qs_fed DESC, hearts_fed DESC
                     LIMIT 3`,
                    [cleanUsername]
                ),
                db.all(
                    `SELECT from_user AS opponent, qs_fed, hearts_fed, moon_blocked, matches_together
                     FROM rivalry_stats
                     WHERE to_user = ? AND (qs_fed > 0 OR hearts_fed > 0 OR moon_blocked > 0)
                     ORDER BY qs_fed DESC, hearts_fed DESC
                     LIMIT 3`,
                    [cleanUsername]
                ),
                db.get(
                    `SELECT COALESCE(SUM(qs_fed), 0) AS qs_fed_total,
                            COALESCE(SUM(hearts_fed), 0) AS hearts_fed_total,
                            COALESCE(SUM(moon_blocked), 0) AS moon_blocked_total,
                            COALESCE(MAX(matches_together), 0) AS matches_together
                     FROM rivalry_stats
                     WHERE from_user = ?`,
                    [cleanUsername]
                ),
                db.get(
                    `WITH dedup AS (
                        SELECT username, match_date, score, MIN(rank) AS rank
                        FROM match_history
                        WHERE username = ?
                        GROUP BY username, match_date, score
                     )
                     SELECT COUNT(*) AS total_matches,
                            AVG(score) AS avg_score,
                            SUM(CASE WHEN rank <= 2 THEN 1 ELSE 0 END) AS top2_count
                     FROM dedup`,
                    [cleanUsername]
                )
            ]);

            const cosmetics = computeCosmetics({
                wins: row.wins,
                shoot_moons: row.shoot_moons,
                elo: row.elo,
                qs_fed_total: agg?.qs_fed_total || 0,
                moon_blocked_total: agg?.moon_blocked_total || 0,
                equipped_card_back: row.equipped_card_back,
                equipped_avatar_frame: row.equipped_avatar_frame
            });

            const playstyle = computePlaystyleProfile({
                user: row,
                matchAgg: matchAgg || {},
                rivalryAgg: agg || {}
            });

            return res.json({
                user: {
                    ...sanitizeUser(row),
                    rank: rankRow ? rankRow.rank : '-',
                    tier: getEloTier(row.elo),
                    cosmetics,
                    playstyle,
                    rivalries: {
                        fedMostTo,
                        fedMostBy,
                        qsFedTotal: agg?.qs_fed_total || 0,
                        moonBlockedTotal: agg?.moon_blocked_total || 0
                    }
                }
            });
        } catch (err) {
            console.error('[ERROR] /api/profile:', err.message);
            return res.status(500).json({ error: 'Database error' });
        }
    });

    router.post('/updateAvatar', requireAuth, async (req, res) => {
        try {
            if (req.user.isGuest) {
                return res.status(403).json({ error: 'Guest accounts cannot save custom avatars. Register an account!' });
            }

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

    router.post('/updateCosmetics', requireAuth, async (req, res) => {
        try {
            if (req.user.isGuest) {
                return res.status(403).json({ error: 'Guest accounts cannot customize cosmetics' });
            }
            const authUsername = req.user.username;
            const { cardBack, avatarFrame } = req.body || {};

            const [row, agg] = await Promise.all([
                db.get(
                    `SELECT wins, shoot_moons, COALESCE(elo, 1200) AS elo,
                            COALESCE(equipped_card_back, '') AS equipped_card_back,
                            COALESCE(equipped_avatar_frame, '') AS equipped_avatar_frame
                     FROM users WHERE username = ?`,
                    [authUsername]
                ),
                db.get(
                    'SELECT COALESCE(SUM(qs_fed), 0) AS qs_fed_total, COALESCE(SUM(moon_blocked), 0) AS moon_blocked_total FROM rivalry_stats WHERE from_user = ?',
                    [authUsername]
                )
            ]);
            if (!row) return res.status(404).json({ error: 'User not found' });

            const current = computeCosmetics({
                wins: row.wins,
                shoot_moons: row.shoot_moons,
                elo: row.elo,
                qs_fed_total: agg?.qs_fed_total || 0,
                moon_blocked_total: agg?.moon_blocked_total || 0,
                equipped_card_back: row.equipped_card_back,
                equipped_avatar_frame: row.equipped_avatar_frame
            });

            const nextBack = typeof cardBack === 'string' && cardBack.trim()
                ? cardBack.trim()
                : current.cardBack;
            const nextFrame = typeof avatarFrame === 'string' && avatarFrame.trim()
                ? avatarFrame.trim()
                : current.avatarFrame;

            if (!current.unlockedCardBacks.includes(nextBack)) {
                return res.status(403).json({ error: 'Card back not unlocked yet' });
            }
            if (!current.unlockedAvatarFrames.includes(nextFrame)) {
                return res.status(403).json({ error: 'Avatar frame not unlocked yet' });
            }

            await db.run(
                'UPDATE users SET equipped_card_back = ?, equipped_avatar_frame = ? WHERE username = ?',
                [nextBack, nextFrame, authUsername]
            );

            const updated = {
                ...current,
                cardBack: nextBack,
                avatarFrame: nextFrame
            };
            if (typeof onCosmeticsUpdated === 'function') {
                onCosmeticsUpdated(authUsername);
            }

            return res.json({ success: true, cosmetics: updated });
        } catch (err) {
            console.error('[ERROR] /api/updateCosmetics:', err.message);
            return res.status(500).json({ error: 'Database error' });
        }
    });

    router.get('/history/:username', async (req, res) => {
        try {
            const cleanUsername = typeof req.params.username === 'string' ? req.params.username.trim() : '';
            const rows = await db.all(
                'SELECT id, username, match_date, score, rank, shot_moon, COALESCE(elo_change, 0) AS elo_change FROM match_history WHERE username = ? ORDER BY match_date DESC, id DESC LIMIT 20',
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
