const { createDeck, sortHand, findCardInHand } = require('../game/rules');

const ROUND_LADDERS = {
    3: [3, 5, 3],
    5: [2, 4, 6, 4, 2],
    9: [1, 2, 4, 6, 8, 6, 4, 2, 1]
};

function normalizeTargetRounds(value) {
    const n = Number(value);
    return ROUND_LADDERS[n] ? n : 5;
}

function getLadder(targetRounds) {
    return ROUND_LADDERS[normalizeTargetRounds(targetRounds)];
}

function getForbiddenBid(bidsSoFar, handSize, seatCount = 4) {
    // Hook Rule: last bidder cannot make total bids equal handSize
    if (bidsSoFar.length !== seatCount - 1) return null;
    const sum = bidsSoFar.reduce((a, b) => a + b, 0);
    const forbidden = handSize - sum;
    return forbidden >= 0 && forbidden <= handSize ? forbidden : null;
}

function getLegalCards(hand, currentTrick) {
    if (!Array.isArray(hand) || hand.length === 0) return [];
    if (!currentTrick || currentTrick.length === 0) return [...hand];
    const leadSuit = currentTrick[0].card.suit;
    const sameSuit = hand.filter(c => c.suit === leadSuit);
    return sameSuit.length > 0 ? sameSuit : [...hand];
}

function validatePlay(hand, card, currentTrick) {
    const real = findCardInHand(hand, card);
    if (!real) return { ok: false, error: 'Card not in hand' };
    const legal = getLegalCards(hand, currentTrick);
    if (!legal.some(c => c.suit === real.suit && c.rank === real.rank)) {
        return { ok: false, error: 'Must follow lead suit' };
    }
    return { ok: true, card: real };
}

function getTrickWinner(trick, trumpSuit) {
    const leadSuit = trick[0].card.suit;
    let best = trick[0];
    for (let i = 1; i < trick.length; i++) {
        const cur = trick[i];
        const curIsTrump = trumpSuit && cur.card.suit === trumpSuit;
        const bestIsTrump = trumpSuit && best.card.suit === trumpSuit;
        if (curIsTrump && !bestIsTrump) {
            best = cur;
        } else if (curIsTrump === bestIsTrump && cur.card.suit === best.card.suit && cur.card.value > best.card.value) {
            best = cur;
        }
    }
    return best.playerId;
}

function scoreRound(players) {
    return players.map(p => {
        const bid = p.bid ?? 0;
        const won = p.tricksWon ?? 0;
        const exact = bid === won;
        const roundScore = exact ? (10 + bid * 3) : -(Math.abs(bid - won) * 3);
        return {
            playerId: p.id,
            username: p.username,
            name: p.name,
            bid,
            tricksWon: won,
            exact,
            roundScore
        };
    });
}

function chooseAiBid(hand, trumpSuit, handSize, forbiddenBid) {
    let expected = 0;
    for (const c of hand) {
        if (trumpSuit && c.suit === trumpSuit) {
            if (c.value >= 10) expected += 0.95; // Q/K/A trump
            else if (c.value >= 6) expected += 0.6;
            else expected += 0.35;
        } else {
            if (c.rank === 'A') expected += 0.8;
            else if (c.rank === 'K') expected += 0.45;
            else if (c.rank === 'Q') expected += 0.18;
        }
    }
    let bid = Math.max(0, Math.min(handSize, Math.round(expected)));
    if (bid === forbiddenBid) {
        if (bid + 1 <= handSize && (expected - bid >= 0 || bid === 0)) bid += 1;
        else if (bid - 1 >= 0) bid -= 1;
        else bid = 0;
    }
    return bid;
}

function chooseAiPlay(hand, currentTrick, trumpSuit, bid, tricksWon) {
    const legal = getLegalCards(hand, currentTrick);
    if (legal.length === 1) return legal[0];
    const needMore = tricksWon < bid;

    const cardStrength = (c) => (trumpSuit && c.suit === trumpSuit ? 20 + c.value : c.value);

    if (!currentTrick || currentTrick.length === 0) {
        const sorted = [...legal].sort((a, b) => cardStrength(a) - cardStrength(b));
        return needMore ? sorted[sorted.length - 1] : sorted[0];
    }

    const currentBestId = getTrickWinner(currentTrick, trumpSuit);
    const currentBestCard = currentTrick.find(p => p.playerId === currentBestId).card;
    const leadSuit = currentTrick[0].card.suit;

    const beatsCurrent = (c) => {
        const cTrump = trumpSuit && c.suit === trumpSuit;
        const bTrump = trumpSuit && currentBestCard.suit === trumpSuit;
        if (cTrump && !bTrump) return true;
        if (!cTrump && bTrump) return false;
        return c.suit === currentBestCard.suit && c.value > currentBestCard.value;
    };

    const winningCards = legal.filter(beatsCurrent).sort((a, b) => cardStrength(a) - cardStrength(b));
    const losingCards = legal.filter(c => !beatsCurrent(c)).sort((a, b) => cardStrength(b) - cardStrength(a));

    if (needMore) {
        if (winningCards.length > 0) return winningCards[0];
        // Cannot win -> shed weakest card
        return [...legal].sort((a, b) => cardStrength(a) - cardStrength(b))[0];
    }

    // Already met bid -> dump highest losing card!
    if (losingCards.length > 0) {
        // Avoid wasting non-lead trump if void unless forced
        const nonTrumpLose = losingCards.filter(c => c.suit !== trumpSuit || c.suit === leadSuit);
        return (nonTrumpLose.length > 0 ? nonTrumpLose : losingCards)[0];
    }
    return winningCards[0];
}

module.exports = {
    ROUND_LADDERS,
    createDeck,
    sortHand,
    normalizeTargetRounds,
    getLadder,
    getForbiddenBid,
    getLegalCards,
    validatePlay,
    getTrickWinner,
    scoreRound,
    chooseAiBid,
    chooseAiPlay
};
