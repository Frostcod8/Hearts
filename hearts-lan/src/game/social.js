const ALLOWED_EMOTES = new Set([
    '👍 Nice!',
    '😱 Watch out!',
    '😈 Q♠ Incoming',
    '⚡ Hurry up!',
    '🌙 Shoot the Moon!',
    '😂 GG',
    '🛡️ Stop the Moon!',
    '🙏 Spare me Q♠!',
    '🐷 Precision Q♠!',
    '🃏 Void in Clubs!',
    '💐 Thanks boss!',
    '🔥 Going all in!'
]);

const ALLOWED_ITEMS = new Set(['flower', 'tomato', 'bomb', 'cheers']);

const MOON_THREAT_THRESHOLD = 16;

function evaluateMoonThreat(players) {
    if (!Array.isArray(players)) return null;
    const pointHolders = players.filter(p => p && (p.penaltyPoints || 0) > 0);
    if (pointHolders.length !== 1) return null;
    const contender = pointHolders[0];
    if ((contender.penaltyPoints || 0) < MOON_THREAT_THRESHOLD) return null;
    return {
        seatId: contender.id,
        name: contender.name,
        points: contender.penaltyPoints
    };
}

function detectClimaxPlay({ card, leadSuit, tricksPlayed, moonThreat }) {
    if (!card) return null;
    if (
        moonThreat &&
        moonThreat.points >= 24 &&
        (card.suit === 'H' || (card.suit === 'S' && card.rank === 'Q'))
    ) {
        return 'moonClimax';
    }
    if (
        card.suit === 'S' &&
        card.rank === 'Q' &&
        leadSuit &&
        leadSuit !== 'S' &&
        tricksPlayed >= 5
    ) {
        return 'qsSnipe';
    }
    return null;
}

function sanitizeDanmaku(raw, maxLen = 24) {
    if (typeof raw !== 'string') return '';
    return raw
        .replace(/[\u0000-\u001F\u007F]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLen);
}

module.exports = {
    ALLOWED_EMOTES,
    ALLOWED_ITEMS,
    MOON_THREAT_THRESHOLD,
    evaluateMoonThreat,
    detectClimaxPlay,
    sanitizeDanmaku
};
