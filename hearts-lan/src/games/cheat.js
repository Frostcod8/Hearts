const CHEAT_RANKS = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const CHEAT_SUITS = ['S', 'H', 'C', 'D'];

function createCheatDeck() {
    const deck = [];
    for (const suit of CHEAT_SUITS) {
        CHEAT_RANKS.forEach((rank, idx) => {
            deck.push({ suit, rank, value: idx });
        });
    }
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

function sortHand(hand) {
    const suitOrd = { S: 0, H: 1, C: 2, D: 3 };
    return hand.sort((a, b) => (a.value - b.value) || (suitOrd[a.suit] - suitOrd[b.suit]));
}

function normalizeTargetRounds(value) {
    const n = Number(value);
    return [1, 3].includes(n) ? n : 1;
}

function validatePlay(hand, rawCards, activeClaimRank, declaredRank) {
    if (!Array.isArray(rawCards) || rawCards.length < 1 || rawCards.length > 4) {
        return { ok: false, error: 'Select 1 to 4 cards to play face-down' };
    }
    const picked = [];
    const used = new Set();
    for (const rc of rawCards) {
        const idx = hand.findIndex((c, i) => !used.has(i) && c.suit === rc.suit && c.rank === rc.rank);
        if (idx === -1) return { ok: false, error: 'Card not in hand' };
        used.add(idx);
        picked.push(hand[idx]);
    }

    const claim = activeClaimRank || declaredRank;
    if (!CHEAT_RANKS.includes(claim)) {
        return { ok: false, error: 'Choose a valid rank (7 through A) to claim' };
    }
    return { ok: true, cards: picked, claimRank: claim };
}

function resolveChallenge(lastPlay) {
    if (!lastPlay || !Array.isArray(lastPlay.cards)) return null;
    const isBluff = lastPlay.cards.some(c => c.rank !== lastPlay.claimRank);
    return {
        isBluff,
        revealedCards: lastPlay.cards,
        claimRank: lastPlay.claimRank,
        actorId: lastPlay.playerId
    };
}

function chooseAiMove(hand, { activeClaimRank, lastPlay, pendingWinSeat }) {
    const myMatchCount = activeClaimRank
        ? hand.filter(c => c.rank === activeClaimRank).length
        : 0;

    // 1. Decide whether to Challenge lastPlay!
    if (lastPlay) {
        const claimedCount = lastPlay.cards.length;
        // 100% mathematical proof of bluff: more than 4 cards of the same rank cannot exist!
        if (myMatchCount + claimedCount > 4) {
            return { action: 'challenge' };
        }
        // If someone is about to win on their final play, challenge with balanced tension across 3 opponents
        if (pendingWinSeat !== null && pendingWinSeat === lastPlay.playerId) {
            return Math.random() < 0.36 ? { action: 'challenge' } : { action: 'pass' };
        }
        // Suspicious large claim (3 or 4 cards)
        if (claimedCount >= 3 && Math.random() < 0.34) {
            return { action: 'challenge' };
        }
        if (claimedCount === 2 && myMatchCount >= 2 && Math.random() < 0.25) {
            return { action: 'challenge' };
        }
        if (Math.random() < 0.08) {
            return { action: 'challenge' };
        }
    }

    if (pendingWinSeat !== null) {
        return { action: 'pass' };
    }

    // 2. Free lead -> pick rank with most copies in hand (truthful lead)
    if (!activeClaimRank) {
        const counts = new Map();
        hand.forEach(c => {
            if (!counts.has(c.rank)) counts.set(c.rank, []);
            counts.get(c.rank).push(c);
        });
        const best = Array.from(counts.entries()).sort((a, b) => b[1].length - a[1].length)[0];
        return {
            action: 'play',
            cards: best[1].slice(0, Math.min(3, best[1].length)),
            claimRank: best[0]
        };
    }

    // 3. Following activeClaimRank -> play real matching cards if held
    const matching = hand.filter(c => c.rank === activeClaimRank);
    if (matching.length > 0) {
        return {
            action: 'play',
            cards: matching.slice(0, Math.min(2, matching.length)),
            claimRank: activeClaimRank
        };
    }

    // 4. No matching cards -> either bluff 1 card or pass
    if (hand.length <= 2 || Math.random() < 0.42) {
        return {
            action: 'play',
            cards: [hand[0]],
            claimRank: activeClaimRank
        };
    }
    return { action: 'pass' };
}

module.exports = {
    CHEAT_RANKS,
    createCheatDeck,
    sortHand,
    normalizeTargetRounds,
    validatePlay,
    resolveChallenge,
    chooseAiMove
};
