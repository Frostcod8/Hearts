const { getLegalCards, getCardPenaltyPoints } = require('./rules');
const { choosePlayCard } = require('./ai');

const SUIT_GLYPHS = { S: '♠', H: '♥', D: '♦', C: '♣' };

function formatCard(card) {
    if (!card) return '?';
    return `${card.rank}${SUIT_GLYPHS[card.suit] || card.suit}`;
}

function createRoundReviewLog() {
    return {
        plays: []
    };
}

function recordPlayForReview({
    reviewLog,
    player,
    handBefore,
    chosenCard,
    currentTrickBefore,
    heartsBroken,
    tricksPlayed,
    players,
    roundMemory,
    jackOfDiamonds,
    moonThreat,
    reverseRanks = false,
    doublePig = false,
    qsDoubled = false,
    jdDoubled = false,
    teamMode = false
}) {
    if (!reviewLog || !player || player.isBot || player.isAutoPlay) return;
    const legal = getLegalCards({
        hand: handBefore,
        currentTrick: currentTrickBefore,
        heartsBroken,
        tricksPlayed,
        doublePig
    });
    if (legal.length < 2) return;

    // Ask local Expert AI what it would play in this exact position (<0.5ms)
    let aiChoice = null;
    try {
        aiChoice = choosePlayCard({
            hand: handBefore,
            currentTrick: currentTrickBefore,
            heartsBroken,
            tricksPlayed,
            playerId: player.id,
            players,
            roundMemory,
            difficulty: 'expert',
            jackOfDiamonds,
            reverseRanks,
            doublePig,
            qsDoubled,
            jdDoubled,
            teamMode
        });
    } catch (err) {
        return;
    }

    reviewLog.plays.push({
        trickNumber: tricksPlayed + 1,
        playerId: player.id,
        playerName: player.name,
        username: player.username,
        chosenCard: { suit: chosenCard.suit, rank: chosenCard.rank, value: chosenCard.value },
        aiCard: aiChoice ? { suit: aiChoice.suit, rank: aiChoice.rank, value: aiChoice.value } : null,
        matchedAi: Boolean(aiChoice && aiChoice.suit === chosenCard.suit && aiChoice.rank === chosenCard.rank),
        leadSuit: currentTrickBefore.length > 0 ? currentTrickBefore[0].card.suit : chosenCard.suit,
        moonThreatActive: Boolean(moonThreat && moonThreat.seatId !== player.id),
        trickOutcomePoints: 0,
        wonTrick: false,
        brokeMoon: false
    });
}

function attachTrickOutcomeToReview(reviewLog, trickNumber, winnerId, trickPenaltyPoints, brokeMoonByWinner) {
    if (!reviewLog || !Array.isArray(reviewLog.plays)) return;
    reviewLog.plays.forEach(entry => {
        if (entry.trickNumber !== trickNumber) return;
        entry.wonTrick = entry.playerId === winnerId;
        entry.trickOutcomePoints = entry.wonTrick ? trickPenaltyPoints : 0;
        entry.brokeMoon = Boolean(entry.wonTrick && brokeMoonByWinner);
    });
}

function buildRoundReview(reviewLog, players, roundNumber) {
    const plays = (reviewLog && Array.isArray(reviewLog.plays)) ? reviewLog.plays : [];
    const byPlayer = {};

    (players || []).forEach(p => {
        if (!p || p.isBot) return;
        byPlayer[p.username] = {
            username: p.username,
            name: p.name,
            decisions: 0,
            matched: 0,
            brilliancies: 0,
            blunders: 0,
            penaltyLoss: 0
        };
    });

    const moments = [];

    plays.forEach(p => {
        const bucket = byPlayer[p.username];
        if (!bucket) return;
        bucket.decisions += 1;
        if (p.matchedAi) {
            bucket.matched += 1;
        }

        // Brilliancy (!!) — broke an active moon threat or cleanly dumped Q♠ onto someone else
        if (p.brokeMoon && p.trickOutcomePoints > 0 && p.trickOutcomePoints <= 5) {
            bucket.brilliancies += 1;
            moments.push({
                tag: '!!',
                severity: 120,
                playerName: p.playerName,
                textZh: `第 ${p.trickNumber} 墩 ${p.playerName} 出 ${formatCard(p.chosenCard)} 主动吃下 ${p.trickOutcomePoints} 分成功断月，堪称神之一手！`,
                textEn: `T${p.trickNumber}: ${p.playerName} played ${formatCard(p.chosenCard)} to take ${p.trickOutcomePoints} pt and shatter a Moon run!`
            });
            return;
        }

        if (!p.wonTrick && p.chosenCard.suit === 'S' && p.chosenCard.rank === 'Q' && p.leadSuit !== 'S') {
            bucket.brilliancies += 1;
            moments.push({
                tag: '!!',
                severity: 95,
                playerName: p.playerName,
                textZh: `第 ${p.trickNumber} 墩 ${p.playerName} 精准甩出 ${formatCard(p.chosenCard)}，完美避雷送大礼！`,
                textEn: `T${p.trickNumber}: ${p.playerName} dumped ${formatCard(p.chosenCard)} cleanly off-suit!`
            });
            return;
        }

        // Blunder (??) — diverged from Expert AI and ate big penalty points on that trick
        if (!p.matchedAi && p.wonTrick && p.trickOutcomePoints >= 4 && p.aiCard) {
            const penaltyWeight = p.trickOutcomePoints >= 13 ? 130 : 80 + p.trickOutcomePoints * 3;
            bucket.blunders += 1;
            bucket.penaltyLoss += p.trickOutcomePoints;
            const chosePts = getCardPenaltyPoints(p.chosenCard);
            const reasonZh = p.trickOutcomePoints >= 13
                ? `硬生生吃下 ${p.trickOutcomePoints} 分（含 ♠Q），AI 建议改出 ${formatCard(p.aiCard)} 避险`
                : `白吃 ${p.trickOutcomePoints} 分，AI 建议改出 ${formatCard(p.aiCard)}${chosePts ? ' 少吃罚分' : ''}`;
            moments.push({
                tag: '??',
                severity: penaltyWeight,
                playerName: p.playerName,
                textZh: `第 ${p.trickNumber} 墩 ${p.playerName} 出 ${formatCard(p.chosenCard)} 酿成大错：${reasonZh}`,
                textEn: `T${p.trickNumber}: ${p.playerName} played ${formatCard(p.chosenCard)} (+${p.trickOutcomePoints} pts); AI preferred ${formatCard(p.aiCard)}`
            });
        }
    });

    const playerSummaries = Object.values(byPlayer).map(b => {
        const baseAcc = b.decisions > 0 ? Math.round((b.matched / b.decisions) * 100) : 95;
        const adjusted = Math.max(
            48,
            Math.min(100, Math.round(baseAcc * 0.72 + 28 + b.brilliancies * 4 - b.blunders * 11))
        );
        return {
            username: b.username,
            name: b.name,
            accuracy: adjusted,
            brilliancies: b.brilliancies,
            blunders: b.blunders
        };
    }).sort((a, b) => b.accuracy - a.accuracy);

    const keyMoments = moments
        .sort((a, b) => b.severity - a.severity)
        .slice(0, 3)
        .map(({ tag, playerName, textZh, textEn }) => ({ tag, playerName, textZh, textEn }));

    return {
        round: roundNumber + 1,
        players: playerSummaries,
        keyMoments
    };
}

module.exports = {
    createRoundReviewLog,
    recordPlayForReview,
    attachTrickOutcomeToReview,
    buildRoundReview
};
