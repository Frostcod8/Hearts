const AVATAR_DATA_URI_RE = /^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
const USERNAME_RE = /^[a-zA-Z0-9_]+$/;

function sanitizeString(str, maxLength = 50) {
    if (typeof str !== 'string') return '';
    return str.trim().slice(0, maxLength);
}

function validateUsername(username, config = {}) {
    const min = config.usernameMinLength ?? 3;
    const max = config.usernameMaxLength ?? 30;

    if (typeof username !== 'string') {
        return { ok: false, error: 'Username is required' };
    }

    const trimmed = username.trim();
    if (trimmed.length < min) {
        return { ok: false, error: `Username must be at least ${min} characters` };
    }
    if (trimmed.length > max) {
        return { ok: false, error: `Username must be at most ${max} characters` };
    }
    if (!USERNAME_RE.test(trimmed)) {
        return { ok: false, error: 'Username can only contain letters, numbers, and underscores' };
    }

    return { ok: true, value: trimmed };
}

function validatePassword(password, config = {}) {
    const min = config.passwordMinLength ?? 6;
    const max = config.passwordMaxLength ?? 100;

    if (typeof password !== 'string') {
        return { ok: false, error: 'Password is required' };
    }

    const trimmed = password.trim();
    if (trimmed.length < min) {
        return { ok: false, error: `Password must be at least ${min} characters` };
    }
    if (trimmed.length > max) {
        return { ok: false, error: `Password must be at most ${max} characters` };
    }

    return { ok: true, value: trimmed };
}

function validateAvatar(avatar, maxLength = 100000) {
    if (typeof avatar !== 'string' || avatar.length === 0 || avatar.length > maxLength) {
        return { ok: false, error: 'Invalid avatar data' };
    }

    const match = AVATAR_DATA_URI_RE.exec(avatar);
    if (!match) {
        return { ok: false, error: 'Invalid avatar format (must be base64 image data URI)' };
    }

    // Defense-in-depth for SVG avatars: reject embedded scripts or event handlers
    if (match[1] === 'svg+xml') {
        const base64Part = avatar.slice(avatar.indexOf(',') + 1);
        const decoded = Buffer.from(base64Part, 'base64').toString('utf8');
        if (/<script\b|javascript:|on[a-z]+\s*=/i.test(decoded)) {
            return { ok: false, error: 'Invalid avatar content' };
        }
    }

    return { ok: true };
}

function sanitizeUser(row) {
    if (!row) return null;
    return {
        id: row.id,
        username: row.username,
        games_played: row.games_played ?? 0,
        wins: row.wins ?? 0,
        shoot_moons: row.shoot_moons ?? 0,
        busts: row.busts ?? 0,
        elo: Number.isFinite(Number(row.elo)) ? Number(row.elo) : 1200,
        avatar: row.avatar ?? null
    };
}

module.exports = {
    sanitizeString,
    validateUsername,
    validatePassword,
    validateAvatar,
    sanitizeUser
};
