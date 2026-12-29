const {
    RANKS,
    getCardPenaltyPoints,
    getLegalCards
} = require('./rules');

const QUEEN_VALUE = RANKS.indexOf('Q'); // 10
const KING_VALUE = RANKS.indexOf('K');  // 11
const ACE_VALUE = RANKS.indexOf('A');   // 12

function isQueenOfSpades(card) {
    return card.suit === 'S' && card.rank === 'Q';
}

function isJackOfDiamonds(card) {
    return card.suit === 'D' && card.rank === 'J';
}

function isHighSpade(card) {
    return card.suit === 'S' && card.value >= QUEEN_VALUE;
}

function cardKey(card) {
    return `${card.suit}-${card.rank}`;
}

function createRoundMemory() {
    return {
        played: new Set(),
        voidSuits: [new Set(), new Set(), new Set(), new Set()],
        queenOfSpadesPlayed: false,
        jackOfDiamondsPlayed: false
    };
}

function recordPlayInMemory(memory, playerId, card, leadSuit) {
    if (!memory || !card) return;
    memory.played.add(cardKey(card));
    if (isQueenOfSpades(card)) {
        memory.queenOfSpadesPlayed = true;
    }
    if (isJackOfDiamonds(card)) {
        memory.jackOfDiamondsPlayed = true;
    }
    if (leadSuit && card.suit !== leadSuit && memory.voidSuits[playerId]) {
        memory.voidSuits[playerId].add(leadSuit);
    }
}

function getUnseenCardsInSuit(suit, hand, memory) {
    const handKeys = new Set(hand.map(cardKey));
    const unseen = [];
    for (let value = 0; value < RANKS.length; value++) {
        const key = `${suit}-${RANKS[value]}`;
        if (!handKeys.has(key) && (!memory || !memory.played.has(key))) {
            unseen.push({ suit, rank: RANKS[value], value });
        }
    }
    return unseen;
}

/**
 * Detect whether a player is attempting to Shoot the Moon.
 * Uses penaltyPoints when available (important for Jack of Diamonds variant).
 */
function detectMoonThreat(players, selfId) {
    if (!Array.isArray(players)) return null;
    const getPen = p => (typeof p.penaltyPoints === 'number' ? p.penaltyPoints : Math.max(0, p.roundScore || 0));
    const scorers = players.filter(p => p && getPen(p) > 0);
    if (scorers.length !== 1) return null;

    const soleScorer = scorers[0];
    const pts = getPen(soleScorer);
    if (pts >= 13) {
        return {
            shooterId: soleScorer.id,
            points: pts,
            isSelf: soleScorer.id === selfId
        };
    }
    return null;
}

function shouldAttemptMoonPass(hand) {
    const hearts = hand.filter(c => c.suit === 'H');
    const highHearts = hearts.filter(c => c.value >= 8).length; // 10, J, Q, K, A
    const topOffSuit = hand.filter(c => c.suit !== 'H' && c.value >= KING_VALUE).length;
    const hasQS = hand.some(isQueenOfSpades);
    const controlCards = topOffSuit + (hasQS ? 1 : 0);
    return hearts.length >= 6 && highHearts >= 4 && controlCards >= 3;
}

/**
 * Passing strategy supporting both 'expert' and 'casual' difficulty and Jack of Diamonds.
 */
function choosePassCards(hand, options = {}) {
    if (!Array.isArray(hand) || hand.length < 3) {
        return hand ? [...hand] : [];
    }

    const difficulty = options.difficulty || 'expert';
    const jackOfDiamonds = Boolean(options.jackOfDiamonds);

    if (difficulty === 'casual') {
        const sorted = [...hand].sort((a, b) => {
            const aScore = (isQueenOfSpades(a) ? 50 : 0) + (jackOfDiamonds && isJackOfDiamonds(a) ? -30 : 0) + a.value;
            const bScore = (isQueenOfSpades(b) ? 50 : 0) + (jackOfDiamonds && isJackOfDiamonds(b) ? -30 : 0) + b.value;
            return bScore - aScore;
        });
        return sorted.slice(0, 3);
    }

    if (shouldAttemptMoonPass(hand)) {
        const sortedLow = [...hand].sort((a, b) => {
            const aKeep = (a.suit === 'H' ? 5 : 0) + (isQueenOfSpades(a) ? 10 : 0);
            const bKeep = (b.suit === 'H' ? 5 : 0) + (isQueenOfSpades(b) ? 10 : 0);
            if (a.value !== b.value) return a.value - b.value;
            return aKeep - bKeep;
        });
        return sortedLow.slice(0, 3);
    }

    const bySuit = { C: [], D: [], S: [], H: [] };
    hand.forEach(c => bySuit[c.suit].push(c));

    const lowSpadesCount = bySuit.S.filter(c => c.value < QUEEN_VALUE).length;
    const spadesProtected = lowSpadesCount >= 3;

    const voidableBonus = new Map();
    for (const suit of ['D', 'C']) {
        const cards = bySuit[suit];
        if (suit === 'D' && jackOfDiamonds && cards.some(isJackOfDiamonds)) continue;
        if (cards.length >= 1 && cards.length <= 3) {
            const avgVal = cards.reduce((sum, c) => sum + c.value, 0) / cards.length;
            const suitBonus = cards.length === 1 ? 34 : cards.length === 2 ? 26 : (avgVal >= 7 ? 18 : 6);
            cards.forEach(c => voidableBonus.set(cardKey(c), suitBonus));
        }
    }

    const scored = hand.map(card => {
        let danger = card.value * 2.2;

        if (isQueenOfSpades(card)) {
            danger += spadesProtected ? 35 : 95;
        } else if (jackOfDiamonds && isJackOfDiamonds(card)) {
            // Keep Jack of Diamonds (-10 bonus!) and high diamond guards
            danger -= 40;
        } else if (jackOfDiamonds && card.suit === 'D' && card.value > RANKS.indexOf('J')) {
            danger -= 12; // Q/K/A♦ can capture ♦J!
        } else if (card.suit === 'S' && card.value > QUEEN_VALUE) {
            danger += spadesProtected ? 22 : (card.value === ACE_VALUE ? 85 : 75);
        } else if (card.suit === 'S') {
            danger -= 14;
        } else if (card.suit === 'H') {
            if (card.value >= 9) danger += 32 + (card.value - 9) * 8;
            else if (card.value >= 6) danger += 12;
            else danger -= 8;
        } else {
            if (card.suit === 'C' && card.rank === '2') {
                danger -= 10;
            }
            if (card.value >= 10) danger += 14;
            danger += voidableBonus.get(cardKey(card)) || 0;
        }

        return { card, danger };
    });

    scored.sort((a, b) => b.danger - a.danger);
    return scored.slice(0, 3).map(entry => entry.card);
}

function getCurrentTrickLeader(currentTrick) {
    if (!currentTrick || currentTrick.length === 0) return null;
    const leadSuit = currentTrick[0].card.suit;
    let best = currentTrick[0];
    for (let i = 1; i < currentTrick.length; i++) {
        if (currentTrick[i].card.suit === leadSuit && currentTrick[i].card.value > best.card.value) {
            best = currentTrick[i];
        }
    }
    return best;
}

function getRemainingOpponents(playerId, currentTrick) {
    const playedIds = new Set(currentTrick.map(p => p.playerId));
    playedIds.add(playerId);
    const remaining = [];
    for (let offset = 1; offset <= 3; offset++) {
        const seat = (playerId + offset) % 4;
        if (!playedIds.has(seat)) remaining.push(seat);
    }
    return remaining;
}

function chooseCasualCard({ legalCards, currentTrick, jackOfDiamonds }) {
    const sortedAsc = [...legalCards].sort((a, b) => a.value - b.value);
    const sortedDesc = [...legalCards].sort((a, b) => b.value - a.value);

    if (currentTrick.length === 0) {
        return sortedAsc[0];
    }

    const leadSuit = currentTrick[0].card.suit;
    const isFollowing = legalCards[0].suit === leadSuit;
    const trickHasJD = jackOfDiamonds && currentTrick.some(p => isJackOfDiamonds(p.card));

    if (isFollowing) {
        const leader = getCurrentTrickLeader(currentTrick);
        if (trickHasJD) {
            const winCards = sortedDesc.filter(c => c.value > leader.card.value);
            if (winCards.length > 0) return winCards[0];
        }
        const duckCards = sortedDesc.filter(c => c.value < leader.card.value);
        if (duckCards.length > 0) return duckCards[0];
        return sortedAsc[0];
    }

    // Void: dump Q♠ or highest heart, else highest non-♦J card
    const qs = legalCards.find(isQueenOfSpades);
    if (qs) return qs;
    const hearts = sortedDesc.filter(c => c.suit === 'H');
    if (hearts.length > 0) return hearts[0];
    const nonJD = jackOfDiamonds ? sortedDesc.filter(c => !isJackOfDiamonds(c)) : sortedDesc;
    return nonJD[0] || sortedDesc[0];
}

function chooseLeadCard({ legalCards, hand, heartsBroken, tricksPlayed, playerId, memory, moonThreat, jackOfDiamonds }) {
    if (moonThreat && moonThreat.isSelf) {
        const sortedHigh = [...legalCards].sort((a, b) => b.value - a.value);
        const guaranteedWinner = sortedHigh.find(c => {
            const unseen = getUnseenCardsInSuit(c.suit, hand, memory);
            return unseen.every(u => u.value < c.value);
        });
        return guaranteedWinner || sortedHigh[0];
    }

    const remainingOpps = [0, 1, 2, 3].filter(id => id !== playerId);
    const qsOut = memory ? !memory.queenOfSpadesPlayed : true;
    const holdsHighSpade = hand.some(isHighSpade);

    // Flush Q♠ by leading highest safe spade (<= J♠) when Q♠ is still out
    if (qsOut && !holdsHighSpade) {
        const safeSpades = legalCards.filter(c => c.suit === 'S' && c.value < QUEEN_VALUE);
        const unseenSpades = getUnseenCardsInSuit('S', hand, memory);
        if (safeSpades.length > 0 && unseenSpades.length > 0) {
            safeSpades.sort((a, b) => b.value - a.value);
            return safeSpades[0];
        }
    }

    let bestCard = legalCards[0];
    let bestScore = -Infinity;

    for (const card of legalCards) {
        const unseenInSuit = getUnseenCardsInSuit(card.suit, hand, memory);
        const unseenHigher = unseenInSuit.filter(c => c.value > card.value).length;
        const unseenLower = unseenInSuit.filter(c => c.value < card.value).length;
        const voidOpponents = memory
            ? remainingOpps.filter(id => memory.voidSuits[id]?.has(card.suit)).length
            : 0;

        let score = 0;
        score += unseenHigher * 7 - unseenLower * 5;
        score -= card.value * 2.5;

        if (voidOpponents > 0) {
            score -= voidOpponents * (qsOut ? 18 : 9);
        }
        if (qsOut && isHighSpade(card)) {
            score -= 60;
        }
        if (jackOfDiamonds && isJackOfDiamonds(card) && unseenHigher > 0) {
            score -= 28; // Don't give away ♦J into higher unseen diamonds
        }
        if (card.suit === 'H') {
            if (moonThreat && !moonThreat.isSelf) {
                score += unseenHigher === 0 ? 25 : -5;
            } else {
                score -= 10 + card.value * 1.5;
            }
        }
        if (unseenInSuit.length === 0) {
            score -= qsOut ? 40 : (heartsBroken ? 25 : 5);
        }
        if (tricksPlayed < 5 && card.suit !== 'H' && card.suit !== 'S') {
            const mySuitCount = hand.filter(c => c.suit === card.suit).length;
            if (mySuitCount <= 2) score += 6;
        }

        if (score > bestScore) {
            bestScore = score;
            bestCard = card;
        }
    }

    return bestCard;
}

function chooseFollowCard({ legalCards, hand, currentTrick, tricksPlayed, playerId, memory, moonThreat, jackOfDiamonds }) {
    const leadSuit = currentTrick[0].card.suit;
    const leader = getCurrentTrickLeader(currentTrick);
    const highestOnTable = leader.card.value;
    const trickPenalties = currentTrick.reduce((sum, play) => sum + getCardPenaltyPoints(play.card), 0);
    const trickHasJD = jackOfDiamonds && currentTrick.some(p => isJackOfDiamonds(p.card));
    const isLastToAct = currentTrick.length === 3;
    const qsOut = memory ? !memory.queenOfSpadesPlayed : true;

    const sortedAsc = [...legalCards].sort((a, b) => a.value - b.value);
    const sortedDesc = [...legalCards].sort((a, b) => b.value - a.value);
    const duckCards = sortedDesc.filter(c => c.value < highestOnTable);
    const winCards = sortedAsc.filter(c => c.value > highestOnTable);

    // Jack of Diamonds capture opportunity! If ♦J is on the table and net value is favorable (< 10 penalty pts), capture it!
    if (trickHasJD && trickPenalties < 10 && winCards.length > 0 && !(moonThreat && !moonThreat.isSelf)) {
        return isLastToAct ? winCards[0] : sortedDesc[0];
    }

    if (moonThreat && moonThreat.isSelf) {
        if (winCards.length > 0) {
            return isLastToAct ? winCards[0] : sortedDesc[0];
        }
        return sortedAsc[0];
    }

    if (moonThreat && !moonThreat.isSelf && trickPenalties > 0 && leader.playerId === moonThreat.shooterId) {
        if (winCards.length > 0) {
            return isLastToAct ? winCards[0] : sortedDesc[0];
        }
    }

    if (leadSuit === 'S' && highestOnTable > QUEEN_VALUE) {
        const qs = legalCards.find(isQueenOfSpades);
        if (qs) return qs;
    }

    if (tricksPlayed === 0) {
        return sortedDesc[0];
    }

    if (isLastToAct) {
        if (trickPenalties === 0) {
            const nonQS = sortedDesc.filter(c => !isQueenOfSpades(c));
            return nonQS[0] || sortedDesc[0];
        }
        if (duckCards.length > 0) {
            return duckCards[0];
        }
        const nonQS = sortedDesc.filter(c => !isQueenOfSpades(c));
        return nonQS[0] || sortedDesc[0];
    }

    const remainingOpps = getRemainingOpponents(playerId, currentTrick);
    const anyRemainingVoid = memory
        ? remainingOpps.some(id => memory.voidSuits[id]?.has(leadSuit))
        : false;
    const allRemainingVoid = memory
        ? remainingOpps.every(id => memory.voidSuits[id]?.has(leadSuit))
        : false;

    if (leadSuit === 'S' && qsOut) {
        const safeDucks = duckCards.filter(c => c.value < QUEEN_VALUE);
        if (safeDucks.length > 0) return safeDucks[0];

        const safeLowSpades = sortedDesc.filter(c => c.value < QUEEN_VALUE);
        if (safeLowSpades.length > 0) return safeLowSpades[0];

        const nonQS = sortedAsc.filter(c => !isQueenOfSpades(c));
        return nonQS[0] || sortedAsc[0];
    }

    if (trickPenalties > 0 || anyRemainingVoid || leadSuit === 'H') {
        if (duckCards.length > 0) {
            return duckCards[0];
        }
        const unseenHigher = getUnseenCardsInSuit(leadSuit, hand, memory)
            .filter(c => c.value > winCards[0].value);
        if (allRemainingVoid || unseenHigher.length === 0) {
            const nonQS = sortedDesc.filter(c => !isQueenOfSpades(c));
            return nonQS[0] || sortedDesc[0];
        }
        return winCards[0];
    }

    if (duckCards.length > 0) {
        return duckCards[0];
    }

    if (!qsOut && tricksPlayed <= 3 && (leadSuit === 'C' || leadSuit === 'D')) {
        return sortedDesc[0];
    }

    return winCards[0] || sortedAsc[0];
}

function chooseSloughCard({ legalCards, hand, currentTrick, memory, moonThreat, jackOfDiamonds }) {
    const leader = getCurrentTrickLeader(currentTrick);
    const qsOut = memory ? !memory.queenOfSpadesPlayed : true;

    if (moonThreat && !moonThreat.isSelf && leader && leader.playerId === moonThreat.shooterId) {
        const nonPoints = legalCards.filter(c => getCardPenaltyPoints(c) === 0);
        if (nonPoints.length > 0) {
            nonPoints.sort((a, b) => b.value - a.value);
            return nonPoints[0];
        }
    }

    const qs = legalCards.find(isQueenOfSpades);
    if (qs) return qs;

    if (qsOut) {
        const highSpades = legalCards
            .filter(c => c.suit === 'S' && c.value > QUEEN_VALUE)
            .sort((a, b) => b.value - a.value);
        if (highSpades.length > 0) return highSpades[0];
    }

    const hearts = legalCards
        .filter(c => c.suit === 'H')
        .sort((a, b) => b.value - a.value);
    if (hearts.length > 0) return hearts[0];

    const suitCounts = { C: 0, D: 0, S: 0, H: 0 };
    hand.forEach(c => { suitCounts[c.suit] += 1; });

    let bestCard = legalCards[0];
    let bestScore = -Infinity;
    for (const card of legalCards) {
        let score = card.value * 3;
        if (jackOfDiamonds && isJackOfDiamonds(card)) score -= 60; // Never throw away -10 bonus!
        if (suitCounts[card.suit] === 1) score += 12;
        else if (suitCounts[card.suit] === 2) score += 6;
        if (card.suit === 'S' && card.value < QUEEN_VALUE && qsOut) score -= 10;
        if (score > bestScore) {
            bestScore = score;
            bestCard = card;
        }
    }
    return bestCard;
}

function choosePlayCard({
    hand,
    currentTrick,
    heartsBroken,
    tricksPlayed,
    playerId = 0,
    players = [],
    roundMemory = null,
    difficulty = 'expert',
    jackOfDiamonds = false
}) {
    const legalCards = getLegalCards({ hand, currentTrick, heartsBroken, tricksPlayed });
    if (legalCards.length === 0) {
        throw new Error('No legal cards available for AI');
    }
    if (legalCards.length === 1) {
        return legalCards[0];
    }

    if (difficulty === 'casual') {
        return chooseCasualCard({ legalCards, currentTrick, jackOfDiamonds });
    }

    const moonThreat = detectMoonThreat(players, playerId);

    if (currentTrick.length === 0) {
        return chooseLeadCard({
            legalCards,
            hand,
            heartsBroken,
            tricksPlayed,
            playerId,
            memory: roundMemory,
            moonThreat,
            jackOfDiamonds
        });
    }

    const leadSuit = currentTrick[0].card.suit;
    const isFollowingSuit = legalCards[0].suit === leadSuit;

    if (isFollowingSuit) {
        return chooseFollowCard({
            legalCards,
            hand,
            currentTrick,
            tricksPlayed,
            playerId,
            memory: roundMemory,
            moonThreat,
            jackOfDiamonds
        });
    }

    return chooseSloughCard({
        legalCards,
        hand,
        currentTrick,
        memory: roundMemory,
        moonThreat,
        jackOfDiamonds
    });
}

function chooseMoonOption({ players, shooterId, targetScore = 100 }) {
    const shooter = players.find(p => p && p.id === shooterId);
    if (!shooter) return 'add';

    const opponents = players.filter(p => p && p.id !== shooterId);
    const addEndsGame = opponents.some(p => p.score + 26 >= targetScore);
    const addMinOpponent = Math.min(...opponents.map(p => p.score + 26));

    if (addEndsGame && shooter.score <= addMinOpponent) {
        return 'add';
    }
    if (addEndsGame && shooter.score > addMinOpponent) {
        return 'subtract';
    }
    if (shooter.score >= 50) {
        return 'subtract';
    }

    return 'add';
}

module.exports = {
    createRoundMemory,
    recordPlayInMemory,
    choosePassCards,
    choosePlayCard,
    chooseMoonOption,
    detectMoonThreat
};
