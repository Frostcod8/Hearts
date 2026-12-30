const ELO_TIERS = [
    { min: 1700, id: 'grandmaster', icon: '👑', nameZh: '红心宗师', nameEn: 'Grandmaster' },
    { min: 1500, id: 'diamond', icon: '🔮', nameZh: '钻石', nameEn: 'Diamond' },
    { min: 1350, id: 'platinum', icon: '💎', nameZh: '铂金', nameEn: 'Platinum' },
    { min: 1200, id: 'gold', icon: '🥇', nameZh: '黄金', nameEn: 'Gold' },
    { min: 1050, id: 'bronze', icon: '🥈', nameZh: '青铜', nameEn: 'Bronze' },
    { min: 0, id: 'iron', icon: '🥉', nameZh: '黑铁', nameEn: 'Iron' }
];

function getEloTier(elo) {
    const val = Number.isFinite(Number(elo)) ? Number(elo) : 1200;
    return ELO_TIERS.find(t => val >= t.min) || ELO_TIERS[ELO_TIERS.length - 1];
}

function computeCosmetics(stats = {}) {
    const wins = Number(stats.wins) || 0;
    const shootMoons = Number(stats.shoot_moons) || 0;
    const elo = Number.isFinite(Number(stats.elo)) ? Number(stats.elo) : 1200;
    const qsFedTotal = Number(stats.qs_fed_total) || 0;
    const moonBlockedTotal = Number(stats.moon_blocked_total) || 0;

    const unlockedCardBacks = ['classic'];
    if (wins >= 5) unlockedCardBacks.push('crimson_royal');
    if (qsFedTotal >= 10 || wins >= 15) unlockedCardBacks.push('amethyst_queen');
    if (shootMoons >= 5 || elo >= 1450) unlockedCardBacks.push('starlight_gold');

    const unlockedAvatarFrames = ['default'];
    if (wins >= 3) unlockedAvatarFrames.push('emerald');
    if (wins >= 10 || elo >= 1350) unlockedAvatarFrames.push('gold');
    if (elo >= 1500 || shootMoons >= 10) unlockedAvatarFrames.push('grandmaster');

    const preferredBack = typeof stats.equipped_card_back === 'string' ? stats.equipped_card_back.trim() : '';
    const preferredFrame = typeof stats.equipped_avatar_frame === 'string' ? stats.equipped_avatar_frame.trim() : '';

    const cardBack = unlockedCardBacks.includes(preferredBack)
        ? preferredBack
        : unlockedCardBacks[unlockedCardBacks.length - 1];
    const avatarFrame = unlockedAvatarFrames.includes(preferredFrame)
        ? preferredFrame
        : unlockedAvatarFrames[unlockedAvatarFrames.length - 1];

    const badges = [];
    if (shootMoons >= 3) badges.push('🌙');
    if (qsFedTotal >= 5) badges.push('😈');
    if (moonBlockedTotal >= 3) badges.push('🏹');
    if (wins >= 10) badges.push('👑');

    return {
        cardBack,
        avatarFrame,
        unlockedCardBacks,
        unlockedAvatarFrames,
        badges,
        tier: getEloTier(elo)
    };
}

function calculateFourPlayerElo(rankedResults, eloMap = {}, options = {}) {
    if (!Array.isArray(rankedResults) || rankedResults.length !== 4) {
        return { applied: false, changes: {} };
    }

    const registeredHumans = rankedResults.filter(
        entry => entry.username && !entry.player?.isBot && !entry.player?.isGuest
    );
    // Strict anti-farming rule: ELO only counts when at least 2 registered human players compete
    if (registeredHumans.length < 2) {
        return { applied: false, changes: {} };
    }

    const aiBaseline = options.aiDifficulty === 'casual' ? 1050 : 1250;
    const kFactor = registeredHumans.length === 4 ? 24 : 18;

    const ratings = rankedResults.map(entry => {
        if (entry.player?.isBot) return aiBaseline;
        const stored = eloMap[entry.username];
        return Number.isFinite(Number(stored)) ? Number(stored) : 1200;
    });

    const changes = {};
    rankedResults.forEach((entry, i) => {
        if (!entry.username || entry.player?.isBot || entry.player?.isGuest) return;
        let expectedSum = 0;
        let actualSum = 0;
        for (let j = 0; j < 4; j++) {
            if (i === j) continue;
            const expected = 1 / (1 + Math.pow(10, (ratings[j] - ratings[i]) / 400));
            let actual = 0.5;
            if (entry.score < rankedResults[j].score) actual = 1;
            else if (entry.score > rankedResults[j].score) actual = 0;
            expectedSum += expected;
            actualSum += actual;
        }
        const rawDelta = Math.round((kFactor / 3) * (actualSum - expectedSum));
        const before = ratings[i];
        const after = Math.max(800, before + rawDelta);
        changes[entry.username] = {
            before,
            after,
            delta: after - before
        };
    });

    return { applied: true, changes };
}

function createMatchStats() {
    return {
        byUsername: {},
        rivalryDeltas: [],
        highlights: []
    };
}

function ensurePlayerMatchStat(matchStats, username) {
    if (!matchStats.byUsername[username]) {
        matchStats.byUsername[username] = {
            qsFed: 0,
            qsTaken: 0,
            heartsFed: 0,
            zeroRounds: 0,
            moonsShot: 0,
            moonsBlocked: 0,
            biggestTrickHit: 0,
            totalTurnMs: 0,
            turnsTaken: 0
        };
    }
    return matchStats.byUsername[username];
}

function recordTrickStats({
    matchStats,
    trickSnapshot,
    winner,
    netPoints,
    roundNumber,
    trickNumber,
    leadSuit
}) {
    if (!matchStats || !winner) return;
    const winnerStat = ensurePlayerMatchStat(matchStats, winner.username);
    if (netPoints > winnerStat.biggestTrickHit) {
        winnerStat.biggestTrickHit = netPoints;
    }

    trickSnapshot.forEach(play => {
        const actor = play.player;
        if (!actor) return;
        const card = play.card;
        if (card.suit === 'S' && card.rank === 'Q') {
            winnerStat.qsTaken += 1;
            if (actor.username !== winner.username) {
                const feederStat = ensurePlayerMatchStat(matchStats, actor.username);
                feederStat.qsFed += 1;
                if (!actor.isBot && !actor.isGuest && !winner.isBot && !winner.isGuest) {
                    matchStats.rivalryDeltas.push({
                        fromUser: actor.username,
                        toUser: winner.username,
                        qsFed: 1,
                        heartsFed: 0,
                        moonBlocked: 0
                    });
                }
                const snipeTag = leadSuit && leadSuit !== 'S' ? '跨花色盲狙' : '精准空投';
                matchStats.highlights.push({
                    priority: 100 + Math.max(0, netPoints),
                    textZh: `第 ${roundNumber + 1} 轮第 ${trickNumber} 墩：${actor.name} ${snipeTag} ♠Q，${winner.name} 含泪收下 +${netPoints} 分`,
                    textEn: `R${roundNumber + 1} T${trickNumber}: ${actor.name} dropped ♠Q onto ${winner.name} (+${netPoints} pts)`
                });
            }
        } else if (card.suit === 'H' && actor.username !== winner.username) {
            const feederStat = ensurePlayerMatchStat(matchStats, actor.username);
            feederStat.heartsFed += 1;
            if (!actor.isBot && !actor.isGuest && !winner.isBot && !winner.isGuest) {
                matchStats.rivalryDeltas.push({
                    fromUser: actor.username,
                    toUser: winner.username,
                    qsFed: 0,
                    heartsFed: 1,
                    moonBlocked: 0
                });
            }
        }
    });
}

function recordMoonBlockedStat(matchStats, blocker, target, roundNumber, trickNumber) {
    if (!matchStats || !blocker || !target) return;
    const blockerStat = ensurePlayerMatchStat(matchStats, blocker.username);
    blockerStat.moonsBlocked += 1;
    if (!blocker.isBot && !blocker.isGuest && !target.isBot && !target.isGuest) {
        matchStats.rivalryDeltas.push({
            fromUser: blocker.username,
            toUser: target.username,
            qsFed: 0,
            heartsFed: 0,
            moonBlocked: 1
        });
    }
    matchStats.highlights.push({
        priority: 140,
        textZh: `第 ${roundNumber + 1} 轮第 ${trickNumber} 墩：${blocker.name} 挺身而出，残忍打断了 ${target.name} 的射月美梦！`,
        textEn: `R${roundNumber + 1} T${trickNumber}: ${blocker.name} heroically shattered ${target.name}'s Shoot the Moon!`
    });
}

function recordRoundEndStats(matchStats, players, moonShooter, roundNumber) {
    if (!matchStats || !Array.isArray(players)) return;
    players.forEach(p => {
        if (!p) return;
        const stat = ensurePlayerMatchStat(matchStats, p.username);
        if (p.penaltyPoints === 0) {
            stat.zeroRounds += 1;
        }
    });
    if (moonShooter) {
        const stat = ensurePlayerMatchStat(matchStats, moonShooter.username);
        stat.moonsShot += 1;
        matchStats.highlights.push({
            priority: 200,
            textZh: `第 ${roundNumber + 1} 轮：${moonShooter.name} 独揽全部罚分，霸气完成射月！🌙`,
            textEn: `Round ${roundNumber + 1}: ${moonShooter.name} Shot the Moon! 🌙`
        });
    }
}

function assignMatchTitles(rankedResults, matchStats) {
    const used = new Set();
    const titles = {};
    const statsMap = (matchStats && matchStats.byUsername) || {};

    const pickWinnerFor = (titleObj, scoreFn) => {
        let best = null;
        let bestScore = 0;
        rankedResults.forEach(entry => {
            if (used.has(entry.username)) return;
            const s = statsMap[entry.username] || {};
            const val = scoreFn(entry, s);
            if (val > bestScore) {
                bestScore = val;
                best = entry;
            }
        });
        if (best) {
            used.add(best.username);
            titles[best.username] = titleObj;
        }
    };

    pickWinnerFor({ icon: '🌙', zh: '月球漫步者', en: 'Moon Walker' }, (e, s) => s.moonsShot || 0);
    pickWinnerFor({ icon: '🏹', zh: '断月无情手', en: 'Moon Breaker' }, (e, s) => s.moonsBlocked || 0);
    pickWinnerFor({ icon: '😈', zh: '精准喂猪王', en: 'Queen Sniper' }, (e, s) => s.qsFed || 0);
    pickWinnerFor({ icon: '💣', zh: '慈善接盘侠', en: 'Charity Magnet' }, (e, s) => (s.qsTaken || 0) * 10 + (s.biggestTrickHit >= 13 ? 5 : 0));
    pickWinnerFor({ icon: '🛡️', zh: '滴水不漏', en: 'Untouchable' }, (e, s) => s.zeroRounds || 0);
    pickWinnerFor({ icon: '⚡', zh: '闪电快手', en: 'Speed Demon' }, (e, s) => (
        !e.player?.isBot && s.turnsTaken >= 5 ? (100000 / Math.max(200, s.totalTurnMs / s.turnsTaken)) : 0
    ));

    rankedResults.forEach(entry => {
        if (!titles[entry.username]) {
            titles[entry.username] = entry.isWinner
                ? { icon: '🏆', zh: '牌桌大赢家', en: 'Table Champion' }
                : { icon: '♠', zh: '稳健牌友', en: 'Steady Player' };
        }
    });

    return titles;
}

function getTopHighlights(matchStats, limit = 2) {
    if (!matchStats || !Array.isArray(matchStats.highlights)) return [];
    return [...matchStats.highlights]
        .sort((a, b) => b.priority - a.priority)
        .slice(0, limit)
        .map(({ textZh, textEn }) => ({ textZh, textEn }));
}

module.exports = {
    ELO_TIERS,
    getEloTier,
    computeCosmetics,
    calculateFourPlayerElo,
    createMatchStats,
    ensurePlayerMatchStat,
    recordTrickStats,
    recordMoonBlockedStat,
    recordRoundEndStats,
    assignMatchTitles,
    getTopHighlights
};
