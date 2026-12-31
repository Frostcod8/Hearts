const { createDeck, sortHand, findCardInHand } = require('../game/rules');

const SELLABLE_CARDS = {
    SQ: { code: 'SQ', suit: 'S', rank: 'Q', icon: '🐷', nameZh: '黑桃Q(猪)', nameEn: '♠Q Pig' },
    DJ: { code: 'DJ', suit: 'D', rank: 'J', icon: '🐑', nameZh: '方块J(羊)', nameEn: '♦J Sheep' },
    C10: { code: 'C10', suit: 'C', rank: '10', icon: '⚡', nameZh: '梅花10(变压器)', nameEn: '♣10 x2' },
    HA: { code: 'HA', suit: 'H', rank: 'A', icon: '♥', nameZh: '红桃A(红桃翻倍)', nameEn: '♥A Hearts x2' }
};

const HEART_PENALTIES = {
    A: -50,
    K: -40,
    Q: -30,
    J: -20,
    '10': -10,
    '9': -10,
    '8': -10,
    '7': -10,
    '6': -10,
    '5': -10,
    '4': 0,
    '3': 0,
    '2': 0
};

function getSellableInHand(hand) {
    const out = [];
    for (const def of Object.values(SELLABLE_CARDS)) {
        if (hand.some(c => c.suit === def.suit && c.rank === def.rank)) {
            out.push(def.code);
        }
    }
    return out;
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

function getTrickWinner(trick) {
    const leadSuit = trick[0].card.suit;
    let best = trick[0];
    for (let i = 1; i < trick.length; i++) {
        if (trick[i].card.suit === leadSuit && trick[i].card.value > best.card.value) {
            best = trick[i];
        }
    }
    return best.playerId;
}

function scoreRound(players, exposedSet) {
    const sqMult = exposedSet.has('SQ') ? 2 : 1;
    const djMult = exposedSet.has('DJ') ? 2 : 1;
    const c10Mult = exposedSet.has('C10') ? 4 : 2;
    const haMult = exposedSet.has('HA') ? 2 : 1;

    return players.map(p => {
        const taken = p.takenCards || [];
        const hearts = taken.filter(c => c.suit === 'H');
        const hasSQ = taken.some(c => c.suit === 'S' && c.rank === 'Q');
        const hasDJ = taken.some(c => c.suit === 'D' && c.rank === 'J');
        const hasC10 = taken.some(c => c.suit === 'C' && c.rank === '10');
        const allHearts = hearts.length === 13;

        let heartScore = hearts.reduce((acc, c) => acc + (HEART_PENALTIES[c.rank] || 0), 0);
        if (allHearts) {
            heartScore = 200; // All 13 hearts flips negative to +200!
        }
        heartScore *= haMult;

        const sqScore = hasSQ ? -100 * sqMult : 0;
        const djScore = hasDJ ? 100 * djMult : 0;
        const hasOtherScoring = hasSQ || hasDJ || hearts.some(c => (HEART_PENALTIES[c.rank] || 0) !== 0);

        let total;
        let special = null;
        if (allHearts && hasSQ && hasDJ && hasC10) {
            // Grand Slam (大满贯)!
            total = 1000;
            special = 'grandSlam';
        } else {
            total = heartScore + sqScore + djScore;
            if (allHearts) special = 'allHearts';
            if (hasC10) {
                total = hasOtherScoring ? total * c10Mult : (exposedSet.has('C10') ? 100 : 50);
            }
        }

        return {
            playerId: p.id,
            username: p.username,
            name: p.name,
            roundScore: total,
            hasSQ,
            hasDJ,
            hasC10,
            heartsCount: hearts.length,
            special
        };
    });
}

function chooseAiSellCards(hand) {
    const available = getSellableInHand(hand);
    const chosen = [];
    for (const code of available) {
        if (code === 'DJ') {
            const diamonds = hand.filter(c => c.suit === 'D');
            if (diamonds.some(c => c.value >= 10) || diamonds.length >= 4) chosen.push('DJ');
        } else if (code === 'SQ') {
            const spades = hand.filter(c => c.suit === 'S');
            if (spades.length <= 2) chosen.push('SQ'); // short spades -> safe to sell pig!
        } else if (code === 'C10') {
            const clubs = hand.filter(c => c.suit === 'C');
            if (clubs.length <= 2) chosen.push('C10');
        } else if (code === 'HA') {
            const hearts = hand.filter(c => c.suit === 'H');
            if (hearts.length <= 2 || hearts.length >= 8) chosen.push('HA');
        }
    }
    return chosen;
}

function chooseAiPlay(hand, currentTrick, takenSoFar = []) {
    const legal = getLegalCards(hand, currentTrick);
    if (legal.length === 1) return legal[0];

    const hasNegativeTaken = takenSoFar.some(c =>
        (c.suit === 'S' && c.rank === 'Q') || (c.suit === 'H' && (HEART_PENALTIES[c.rank] || 0) < 0)
    );

    if (!currentTrick || currentTrick.length === 0) {
        // Lead: avoid leading high spades if holding SQ risk, lead medium/low safe suits or hunt DJ with high diamond
        const safe = legal.filter(c => !(c.suit === 'S' && c.value >= 10) && !(c.suit === 'H' && c.value >= 9));
        const pool = safe.length > 0 ? safe : legal;
        return [...pool].sort((a, b) => a.value - b.value)[0];
    }

    const leadSuit = currentTrick[0].card.suit;
    const isFollowing = legal[0].suit === leadSuit;

    if (!isFollowing) {
        // Void! Dump SQ first, then C10 if negative, then highest Heart, then highest card (never dump DJ!)
        const sq = legal.find(c => c.suit === 'S' && c.rank === 'Q');
        if (sq) return sq;
        if (hasNegativeTaken) {
            const c10 = legal.find(c => c.suit === 'C' && c.rank === '10');
            if (c10) return c10;
        }
        const highHeart = legal.filter(c => c.suit === 'H').sort((a, b) => b.value - a.value)[0];
        if (highHeart) return highHeart;
        const nonDj = legal.filter(c => !(c.suit === 'D' && c.rank === 'J'));
        const dumpPool = nonDj.length > 0 ? nonDj : legal;
        return [...dumpPool].sort((a, b) => b.value - a.value)[0];
    }

    // Following suit
    const highestInTrick = Math.max(...currentTrick.filter(p => p.card.suit === leadSuit).map(p => p.card.value));
    const trickHasDJ = currentTrick.some(p => p.card.suit === 'D' && p.card.rank === 'J');
    const trickHasDanger = currentTrick.some(p =>
        (p.card.suit === 'S' && p.card.rank === 'Q') ||
        (p.card.suit === 'H' && (HEART_PENALTIES[p.card.rank] || 0) < 0) ||
        (p.card.suit === 'C' && p.card.rank === '10' && hasNegativeTaken)
    );

    if (trickHasDJ && !trickHasDanger) {
        // Try to win the Sheep!
        const winners = legal.filter(c => c.value > highestInTrick).sort((a, b) => a.value - b.value);
        if (winners.length > 0) return winners[0];
    }

    // Otherwise try to duck below highestInTrick
    const duckers = legal.filter(c => c.value < highestInTrick).sort((a, b) => b.value - a.value);
    if (duckers.length > 0) {
        // Don't waste DJ under someone else's high diamond unless forced
        const safeDuck = duckers.find(c => !(c.suit === 'D' && c.rank === 'J'));
        return safeDuck || duckers[0];
    }

    // Forced to win or play higher -> play lowest non-SQ if possible
    const sorted = [...legal].sort((a, b) => a.value - b.value);
    if (currentTrick.length === 3 && !trickHasDanger) {
        return sorted[sorted.length - 1];
    }
    return sorted[0];
}

function normalizeTargetRounds(value) {
    const n = Number(value);
    return [1, 3, 5].includes(n) ? n : 3;
}

module.exports = {
    SELLABLE_CARDS,
    HEART_PENALTIES,
    createDeck,
    sortHand,
    getSellableInHand,
    getLegalCards,
    validatePlay,
    getTrickWinner,
    scoreRound,
    chooseAiSellCards,
    chooseAiPlay,
    normalizeTargetRounds
};
