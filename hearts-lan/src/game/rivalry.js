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
            turnsTaken: 0,
            prophecyHits: 0,
            backfires: 0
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
    pickWinnerFor({ icon: '🔮', zh: '神预言大师', en: 'Oracle Prophet' }, (e, s) => (s.prophecyHits || 0) >= 1 && (s.prophecyHits || 0) > (s.backfires || 0) ? s.prophecyHits : 0);
    pickWinnerFor({ icon: '🤡', zh: '毒奶打脸王', en: 'Jinxed Talker' }, (e, s) => s.backfires || 0);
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

function clampScore(val, min = 15, max = 100) {
    return Math.round(Math.max(min, Math.min(max, Number(val) || min)));
}

function computePlaystyleProfile({ user = {}, matchAgg = {}, rivalryAgg = {} } = {}) {
    const games = Math.max(0, Number(user.games_played) || 0);
    const wins = Math.max(0, Number(user.wins) || 0);
    const moons = Math.max(0, Number(user.shoot_moons) || 0);
    const busts = Math.max(0, Number(user.busts) || 0);
    const elo = Number.isFinite(Number(user.elo)) ? Number(user.elo) : 1200;

    const histCount = Math.max(0, Number(matchAgg.total_matches) || 0);
    const avgScore = histCount > 0 && Number.isFinite(Number(matchAgg.avg_score))
        ? Number(matchAgg.avg_score)
        : 55;
    const top2Rate = histCount > 0
        ? (Number(matchAgg.top2_count) || 0) / histCount
        : (games > 0 ? Math.min(1, (wins / games) * 1.8) : 0.5);

    const qsFed = Number(rivalryAgg.qs_fed_total) || 0;
    const heartsFed = Number(rivalryAgg.hearts_fed_total) || 0;
    const moonBlocked = Number(rivalryAgg.moon_blocked_total) || 0;
    const rivalMatches = Math.max(1, Number(rivalryAgg.matches_together) || games || 1);

    const winRate = games > 0 ? wins / games : 0.25;
    const bustRate = games > 0 ? busts / games : 0.25;

    let axes;
    if (games === 0) {
        axes = { safety: 50, snipe: 50, moon: 40, guard: 50, clutch: 50 };
    } else {
        const safetyRaw = (1 - Math.min(1, bustRate)) * 58 + Math.max(0, (100 - avgScore) * 0.52);
        const snipeRaw = qsFed > 0 || heartsFed > 0
            ? 32 + (qsFed / Math.max(1, rivalMatches)) * 55 + (heartsFed / Math.max(1, rivalMatches)) * 5.2
            : 35 + winRate * 38;
        const moonRaw = 22 + (moons / Math.max(1, games)) * 280 + Math.min(28, moons * 6);
        const guardRaw = 34 + Math.min(36, moonBlocked * 14) + top2Rate * 30;
        const clutchRaw = 25 + winRate * 95 + top2Rate * 25 + Math.max(-15, Math.min(25, (elo - 1200) / 14));

        axes = {
            safety: clampScore(safetyRaw),
            snipe: clampScore(snipeRaw),
            moon: clampScore(moonRaw),
            guard: clampScore(guardRaw),
            clutch: clampScore(clutchRaw)
        };
    }

    let persona;
    if (games < 3) {
        persona = { icon: '🌱', zh: '牌桌新秀', en: 'Rising Rookie' };
    } else if (Object.values(axes).every(v => v >= 74)) {
        persona = { icon: '👑', zh: '六边形牌圣', en: 'All-Round Grandmaster' };
    } else {
        const entries = Object.entries(axes).sort((a, b) => b[1] - a[1]);
        const topAxis = entries[0][0];
        if (topAxis === 'moon' && moons >= 1) {
            persona = { icon: '🌙', zh: '赌狗射月仙', en: 'Moon Daredevil' };
        } else if (topAxis === 'snipe') {
            persona = { icon: '😈', zh: '冷血喂猪手', en: 'Cold-Blooded Sniper' };
        } else if (topAxis === 'safety') {
            persona = { icon: '🛡️', zh: '铁壁避险宗师', en: 'Iron Fortress' };
        } else if (topAxis === 'guard') {
            persona = { icon: '🏹', zh: '断月铁闸', en: 'Moon Guardian' };
        } else {
            persona = { icon: '🏆', zh: '大心脏收割机', en: 'Clutch Finisher' };
        }
    }

    return { axes, persona };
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
    getTopHighlights,
    computePlaystyleProfile
};
