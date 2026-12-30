const CHAOS_EVENTS = [
    {
        id: 'reverseRanks',
        icon: '🔁',
        nameZh: '天地倒转',
        nameEn: 'Reverse Ranks',
        descZh: '本轮 2 最大、A 最小（梅花2依然先出）',
        descEn: '2 is highest, A is lowest this round (♣2 still leads)'
    },
    {
        id: 'doublePig',
        icon: '💣',
        nameZh: '双猪降临',
        nameEn: 'Double Pig',
        descZh: '本轮梅花 Q 也算 +13 分！（射月阈值提升）',
        descEn: '♣Q also counts as +13 pts this round!'
    },
    {
        id: 'blindPass',
        icon: '🌀',
        nameZh: '盲盒传牌',
        nameEn: 'Blind Pass',
        descZh: '系统随机互传 3 张牌，直接开打！',
        descEn: '3 random cards auto-passed immediately!'
    },
    {
        id: 'blitz',
        icon: '⚡',
        nameZh: '8秒闪电战',
        nameEn: '8s Blitz',
        descZh: '本轮出牌限时 8 秒，手慢自动托管！',
        descEn: '8-second turn timer this round!'
    }
];

const SECRET_BOUNTIES = [
    {
        id: 'zeroShield',
        icon: '🛡️',
        nameZh: '金身不破',
        nameEn: 'Untouchable',
        descZh: '本轮自己罚分为 0（且无人射月）',
        descEn: 'Take 0 penalty points this round (no Moon)',
        reward: -6
    },
    {
        id: 'razorEdge',
        icon: '🎯',
        nameZh: '刀尖起舞',
        nameEn: 'Razor Edge',
        descZh: '本轮自己罚分恰好在 1~3 分之间',
        descEn: 'Finish with 1 to 3 penalty points',
        reward: -6
    },
    {
        id: 'cleanSweep',
        icon: '🏁',
        nameZh: '完美收官',
        nameEn: 'Final Trick',
        descZh: '拿下第 13 墩且该墩罚分为 0',
        descEn: 'Win Trick 13 with 0 penalty points',
        reward: -6
    },
    {
        id: 'snipeLeader',
        icon: '🏹',
        nameZh: '狙击榜首',
        nameEn: 'Snipe Leader',
        descZh: '开局领先的对手本轮吃到 ≥8 罚分',
        descEn: 'Round leader opponent takes 8+ penalty pts',
        reward: -6
    }
];

function drawChaosEvent(forcedId = null) {
    if (forcedId) {
        const found = CHAOS_EVENTS.find(e => e.id === forcedId);
        if (found) return { ...found };
    }
    const idx = Math.floor(Math.random() * CHAOS_EVENTS.length);
    return { ...CHAOS_EVENTS[idx] };
}

function drawBountyChoices() {
    const pool = [...SECRET_BOUNTIES];
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 2).map(b => ({ ...b }));
}

function getBountyById(id) {
    return SECRET_BOUNTIES.find(b => b.id === id) || null;
}

function evaluateBounty(bountyId, context = {}) {
    const {
        player,
        players = [],
        roundStartLeaderId = null,
        lastTrickWinnerId = null,
        lastTrickPenalty = 0,
        moonShot = false
    } = context;
    if (!player || !bountyId) return false;

    if (bountyId === 'zeroShield') {
        return !moonShot && (player.penaltyPoints || 0) === 0;
    }
    if (bountyId === 'razorEdge') {
        const pen = player.penaltyPoints || 0;
        return pen >= 1 && pen <= 3;
    }
    if (bountyId === 'cleanSweep') {
        return lastTrickWinnerId === player.id && lastTrickPenalty === 0;
    }
    if (bountyId === 'snipeLeader') {
        const target = players.find(p => p && p.id === roundStartLeaderId);
        if (!target || target.id === player.id) {
            // If player was the leader themselves, succeed if any opponent ate >= 10 penalty pts
            return players.some(p => p && p.id !== player.id && (p.penaltyPoints || 0) >= 10);
        }
        return (target.penaltyPoints || 0) >= 8;
    }
    return false;
}

function getTeamId(seatIndex) {
    return seatIndex % 2; // 0 = Blue Team (seats 0 & 2), 1 = Gold Team (seats 1 & 3)
}

function getTeammateSeat(seatIndex) {
    return (seatIndex + 2) % 4;
}

function getTeamScores(players) {
    const totals = [0, 0];
    const rounds = [0, 0];
    (players || []).forEach((p, idx) => {
        if (!p) return;
        const tid = getTeamId(idx);
        totals[tid] += Number(p.score) || 0;
        rounds[tid] += Number(p.roundScore) || 0;
    });
    return { totals, rounds };
}

function rankTeamPlayers(players, targetScore = 100) {
    const { totals } = getTeamScores(players);
    const minTeamScore = Math.min(totals[0], totals[1]);

    const entries = (players || []).filter(Boolean).map(player => {
        const teamId = getTeamId(player.id);
        const teamScore = totals[teamId];
        const isWinner = teamScore === minTeamScore;
        return {
            player,
            name: player.name,
            username: player.username,
            score: teamScore,
            individualScore: player.score,
            teamId,
            teamScore,
            rank: isWinner ? 1 : 3,
            isWinner,
            isBust: targetScore >= 30 && teamScore >= targetScore,
            shotMoon: Boolean(player.shotMoonInMatch)
        };
    });

    entries.sort((a, b) => {
        if (a.teamScore !== b.teamScore) return a.teamScore - b.teamScore;
        return a.individualScore - b.individualScore;
    });
    return entries;
}

function shouldAiDoubleCard(hand, cardCode) {
    if (!Array.isArray(hand)) return false;
    if (cardCode === 'SQ') {
        const spades = hand.filter(c => c.suit === 'S');
        const hearts = hand.filter(c => c.suit === 'H');
        const highHearts = hearts.filter(c => c.value >= 8).length;
        // Double ♠Q if holding a strong moon hand or 1-2 short spades to dump cleanly
        if (hearts.length >= 6 && highHearts >= 4) return true;
        return spades.length <= 2 && Math.random() < 0.35;
    }
    if (cardCode === 'DJ') {
        const diamonds = hand.filter(c => c.suit === 'D');
        const highDiamonds = diamonds.filter(c => c.value >= 10).length; // Q/K/A♦
        return highDiamonds >= 1 || diamonds.length >= 4;
    }
    return false;
}

const VALID_TARGET_SCORES = [1, 30, 50, 100];
const VALID_SERIES_LENGTHS = [1, 3, 5];

function normalizeTargetScore(value, fallback = 100) {
    const n = Number(value);
    if (VALID_TARGET_SCORES.includes(n)) return n;
    return VALID_TARGET_SCORES.includes(Number(fallback)) ? Number(fallback) : 100;
}

function normalizeSeriesLength(value) {
    const n = Number(value);
    return VALID_SERIES_LENGTHS.includes(n) ? n : 1;
}

const ROUND_FLAGS = [
    {
        id: 'zero',
        icon: '🛡️',
        nameZh: '本轮零分',
        nameEn: 'Zero Points'
    },
    {
        id: 'moon',
        icon: '🌙',
        nameZh: '我要射月',
        nameEn: 'Shoot Moon'
    },
    {
        id: 'feedQs',
        icon: '😈',
        nameZh: '必喂♠Q',
        nameEn: 'Feed ♠Q'
    },
    {
        id: 'dodgeQs',
        icon: '🙏',
        nameZh: '绝不接猪',
        nameEn: 'Dodge ♠Q'
    }
];

function getRoundFlagById(id) {
    return ROUND_FLAGS.find(f => f.id === id) || null;
}

function evaluateRoundFlag(flagId, context = {}) {
    const {
        player,
        moonShooter = null,
        roundQsTakenBy = null,
        roundQsFedBy = null
    } = context;
    if (!player || !flagId) return false;
    if (flagId === 'zero') {
        return !moonShooter && (player.penaltyPoints || 0) === 0;
    }
    if (flagId === 'moon') {
        return Boolean(moonShooter && moonShooter.id === player.id);
    }
    if (flagId === 'feedQs') {
        return roundQsFedBy === player.id && roundQsTakenBy !== player.id;
    }
    if (flagId === 'dodgeQs') {
        return roundQsTakenBy !== player.id;
    }
    return false;
}

function createSeriesState(seriesLength = 1) {
    const length = normalizeSeriesLength(seriesLength);
    return {
        length,
        currentGame: 1,
        gamesCompleted: 0,
        isComplete: false,
        standings: {},
        history: []
    };
}

function recordSeriesGame(series, publicResults, matchStats) {
    if (!series || series.length <= 1 || !Array.isArray(publicResults)) return series;
    series.gamesCompleted += 1;
    const statsByUser = (matchStats && matchStats.byUsername) || {};

    publicResults.forEach(entry => {
        if (!entry || !entry.username) return;
        if (!series.standings[entry.username]) {
            series.standings[entry.username] = {
                username: entry.username,
                name: entry.name || entry.username,
                wins: 0,
                totalScore: 0,
                qsFed: 0,
                qsTaken: 0,
                moons: 0,
                prophecyHits: 0,
                backfires: 0,
                ranks: []
            };
        }
        const s = series.standings[entry.username];
        s.name = entry.name || s.name;
        if (entry.isWinner) s.wins += 1;
        s.totalScore += Number(entry.score) || 0;
        s.ranks.push(entry.rank);
        const mStat = statsByUser[entry.username];
        if (mStat) {
            s.qsFed += mStat.qsFed || 0;
            s.qsTaken += mStat.qsTaken || 0;
            s.moons += mStat.moonsShot || 0;
            s.prophecyHits += mStat.prophecyHits || 0;
            s.backfires += mStat.backfires || 0;
        }
    });

    const winners = publicResults.filter(r => r.isWinner).map(r => r.name);
    series.history.push({
        gameNumber: series.gamesCompleted,
        winners
    });

    series.isComplete = series.gamesCompleted >= series.length;
    series.currentGame = series.isComplete ? series.length : series.gamesCompleted + 1;
    return series;
}

function buildSeriesSummary(series) {
    if (!series || series.length <= 1) return null;
    const standings = Object.values(series.standings).sort((a, b) => {
        if (b.wins !== a.wins) return b.wins - a.wins;
        return a.totalScore - b.totalScore;
    });

    const pickTop = (field) => {
        const sorted = [...standings].filter(s => (s[field] || 0) > 0).sort((a, b) => b[field] - a[field]);
        return sorted.length > 0 ? { name: sorted[0].name, username: sorted[0].username, value: sorted[0][field] } : null;
    };

    return {
        length: series.length,
        currentGame: series.currentGame,
        gamesCompleted: series.gamesCompleted,
        isComplete: Boolean(series.isComplete),
        standings,
        champion: series.isComplete && standings.length > 0 ? standings[0] : null,
        awards: series.isComplete ? {
            topFeeder: pickTop('qsFed'),
            topVictim: pickTop('qsTaken'),
            topMoon: pickTop('moons'),
            topProphet: pickTop('prophecyHits'),
            topBackfire: pickTop('backfires')
        } : null,
        history: series.history
    };
}

module.exports = {
    CHAOS_EVENTS,
    SECRET_BOUNTIES,
    ROUND_FLAGS,
    VALID_TARGET_SCORES,
    VALID_SERIES_LENGTHS,
    drawChaosEvent,
    drawBountyChoices,
    getBountyById,
    evaluateBounty,
    getRoundFlagById,
    evaluateRoundFlag,
    normalizeTargetScore,
    normalizeSeriesLength,
    createSeriesState,
    recordSeriesGame,
    buildSeriesSummary,
    getTeamId,
    getTeammateSeat,
    getTeamScores,
    rankTeamPlayers,
    shouldAiDoubleCard
};
