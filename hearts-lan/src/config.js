const path = require('path');

const DEFAULT_JWT_SECRET = 'hearts-lan-dev-secret-change-in-production';

function parseCorsOrigin(raw) {
    if (!raw || raw.trim() === '') return false;
    if (raw.trim() === '*') return '*';
    return raw.split(',').map(s => s.trim()).filter(Boolean);
}

function createConfig(overrides = {}) {
    const jwtSecret = overrides.jwtSecret || process.env.JWT_SECRET || DEFAULT_JWT_SECRET;
    return {
        port: Number(overrides.port ?? process.env.PORT ?? 3000),
        jwtSecret,
        isDefaultJwtSecret: jwtSecret === DEFAULT_JWT_SECRET,
        jwtExpiresIn: overrides.jwtExpiresIn || process.env.JWT_EXPIRES_IN || '7d',
        dbPath: overrides.dbPath || process.env.DB_PATH || path.join(__dirname, '..', 'hearts.db'),
        trustProxy: overrides.trustProxy ?? (process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY : 1),
        corsOrigin: overrides.corsOrigin !== undefined ? overrides.corsOrigin : parseCorsOrigin(process.env.CORS_ORIGIN),
        authRateLimitWindowMs: overrides.authRateLimitWindowMs ?? 60 * 1000,
        authRateLimitMax: overrides.authRateLimitMax ?? 40,
        maxRooms: overrides.maxRooms ?? (Number(process.env.MAX_ROOMS) || 100),
        maxConnectionsPerIp: overrides.maxConnectionsPerIp ?? (Number(process.env.MAX_CONNECTIONS_PER_IP) || 20),
        jsonBodyLimit: overrides.jsonBodyLimit || '256kb',
        avatarMaxLength: overrides.avatarMaxLength ?? 100000,
        usernameMinLength: overrides.usernameMinLength ?? 3,
        usernameMaxLength: overrides.usernameMaxLength ?? 30,
        passwordMinLength: overrides.passwordMinLength ?? 6,
        passwordMaxLength: overrides.passwordMaxLength ?? 100,
        roomNameMaxLength: overrides.roomNameMaxLength ?? 30,
        roomPasswordMaxLength: overrides.roomPasswordMaxLength ?? 32,
        targetScore: overrides.targetScore ?? 100,
        trickDelayMs: overrides.trickDelayMs ?? 1500,
        nextRoundDelayMs: overrides.nextRoundDelayMs ?? 5000,
        autoStartCountdownSec: overrides.autoStartCountdownSec ?? 3,
        gameOverRestartDelayMs: overrides.gameOverRestartDelayMs ?? 5000,
        botThinkDelayMs: overrides.botThinkDelayMs ?? 650,
        turnTimeoutMs: overrides.turnTimeoutMs ?? 30000,
        passTimeoutMs: overrides.passTimeoutMs ?? 35000,
        moonTimeoutMs: overrides.moonTimeoutMs ?? 20000,
        doubleTimeoutMs: overrides.doubleTimeoutMs ?? 6000,
        abandonedRoomCleanupMs: overrides.abandonedRoomCleanupMs ?? 5 * 60 * 1000
    };
}

module.exports = { createConfig, DEFAULT_JWT_SECRET };
