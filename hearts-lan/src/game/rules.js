const SUITS = ['C', 'D', 'S', 'H'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SUIT_SET = new Set(SUITS);
const RANK_INDEX = new Map(RANKS.map((rank, index) => [rank, index]));

function createDeck() {
    const deck = [];
    for (const suit of SUITS) {
        for (let i = 0; i < RANKS.length; i++) {
            deck.push({ suit, rank: RANKS[i], value: i });
        }
    }
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

function sortHand(hand) {
    return hand.sort((a, b) => {
        if (a.suit === b.suit) return a.value - b.value;
        return SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit);
    });
}

function getCardPenaltyPoints(card) {
    if (card.suit === 'S' && card.rank === 'Q') return 13;
    if (card.suit === 'H') return 1;
    return 0;
}

function getCardPoints(card, options = {}) {
    if (options.jackOfDiamonds && card.suit === 'D' && card.rank === 'J') {
        return -10;
    }
    return getCardPenaltyPoints(card);
}

function isValidCardShape(card) {
    if (!card || typeof card !== 'object') return false;
    return SUIT_SET.has(card.suit) && RANK_INDEX.has(card.rank);
}

function findCardInHand(hand, card) {
    if (!Array.isArray(hand) || !isValidCardShape(card)) return null;
    return hand.find(c => c.suit === card.suit && c.rank === card.rank) || null;
}

function validatePassCards(hand, cards) {
    if (!Array.isArray(cards) || cards.length !== 3 || !cards.every(isValidCardShape)) {
        return { ok: false, error: 'Must pass exactly 3 valid cards' };
    }

    const uniqueKeys = new Set(cards.map(c => `${c.suit}-${c.rank}`));
    if (uniqueKeys.size !== 3) {
        return { ok: false, error: 'Cannot pass duplicate cards' };
    }

    const resolved = [];
    for (const card of cards) {
        const canonical = findCardInHand(hand, card);
        if (!canonical) {
            return { ok: false, error: 'You do not have all these cards' };
        }
        resolved.push(canonical);
    }

    return { ok: true, cards: resolved };
}

function validatePlayCard({ hand, card, currentTrick, heartsBroken, tricksPlayed }) {
    if (!isValidCardShape(card)) {
        return { ok: false, error: 'Invalid card data' };
    }

    const canonicalCard = findCardInHand(hand, card);
    if (!canonicalCard) {
        return { ok: false, error: 'You do not have this card' };
    }

    const leadCard = currentTrick.length > 0 ? currentTrick[0].card : null;
    const isFirstTrick = tricksPlayed === 0;

    if (leadCard) {
        const hasLeadSuit = hand.some(c => c.suit === leadCard.suit);
        if (hasLeadSuit && canonicalCard.suit !== leadCard.suit) {
            return { ok: false, error: `Must follow suit (${leadCard.suit})` };
        }
    } else {
        if (isFirstTrick && (canonicalCard.suit !== 'C' || canonicalCard.rank !== '2')) {
            const hasTwoOfClubs = hand.some(c => c.suit === 'C' && c.rank === '2');
            if (hasTwoOfClubs) {
                return { ok: false, error: 'Must start with 2 of Clubs' };
            }
        }

        if (canonicalCard.suit === 'H' && !heartsBroken) {
            const onlyHearts = hand.every(c => c.suit === 'H');
            if (!onlyHearts) {
                return { ok: false, error: 'Hearts not broken yet!' };
            }
        }
    }

    if (isFirstTrick && getCardPenaltyPoints(canonicalCard) > 0) {
        const hasNonPointCards = hand.some(c => getCardPenaltyPoints(c) === 0);
        if (hasNonPointCards) {
            return { ok: false, error: 'Cannot play points on first trick' };
        }
    }

    return { ok: true, card: canonicalCard };
}

function getLegalCards({ hand, currentTrick, heartsBroken, tricksPlayed }) {
    if (!Array.isArray(hand)) return [];
    return hand.filter(card => validatePlayCard({
        hand,
        card,
        currentTrick,
        heartsBroken,
        tricksPlayed
    }).ok);
}

function getTrickWinner(trick, leadSuit) {
    let winnerIndex = -1;
    let highestValue = -1;
    trick.forEach((play, index) => {
        if (play.card.suit === leadSuit && play.card.value > highestValue) {
            highestValue = play.card.value;
            winnerIndex = index;
        }
    });
    if (winnerIndex === -1) {
        throw new Error('Unable to determine trick winner');
    }
    return trick[winnerIndex].playerId;
}

function getPassTargetIndex(seatIndex, passDirection) {
    if (passDirection === 0) return (seatIndex + 1) % 4; // Left
    if (passDirection === 1) return (seatIndex + 3) % 4; // Right
    if (passDirection === 2) return (seatIndex + 2) % 4; // Across
    return seatIndex; // Hold
}

function rankPlayers(players, targetScore = 100) {
    const sorted = [...players].sort((a, b) => a.score - b.score);
    const minScore = sorted.length > 0 ? sorted[0].score : 0;

    let currentRank = 1;
    return sorted.map((player, index) => {
        if (index > 0 && player.score > sorted[index - 1].score) {
            currentRank = index + 1;
        }
        return {
            player,
            name: player.name,
            username: player.username,
            score: player.score,
            rank: currentRank,
            isWinner: player.score === minScore,
            isBust: player.score >= targetScore,
            shotMoon: Boolean(player.shotMoonInMatch)
        };
    });
}

const HeartsRules = {
    SUITS,
    RANKS,
    createDeck,
    sortHand,
    getCardPenaltyPoints,
    getCardPoints,
    isValidCardShape,
    findCardInHand,
    validatePassCards,
    validatePlayCard,
    getLegalCards,
    getTrickWinner,
    getPassTargetIndex,
    rankPlayers
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = HeartsRules;
} else if (typeof window !== 'undefined') {
    window.HeartsRules = HeartsRules;
}
