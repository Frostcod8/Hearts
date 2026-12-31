const { createDeck } = require('../game/rules');

const BT_RANK_ORDER = {
    '3': 0, '4': 1, '5': 2, '6': 3, '7': 4, '8': 5, '9': 6,
    '10': 7, J: 8, Q: 9, K: 10, A: 11, '2': 12
};

const BT_SUIT_ORDER = { D: 0, C: 1, H: 2, S: 3 };

function cardRankVal(card) {
    return BT_RANK_ORDER[card.rank] ?? -1;
}

function cardSuitVal(card) {
    return BT_SUIT_ORDER[card.suit] ?? -1;
}

function cardPower(card) {
    return cardRankVal(card) * 4 + cardSuitVal(card);
}

function sortHand(hand) {
    return hand.sort((a, b) => cardPower(a) - cardPower(b));
}

function normalizeTargetRounds(value) {
    const n = Number(value);
    return [1, 3, 5].includes(n) ? n : 3;
}

function classifyCombo(cards) {
    if (!Array.isArray(cards) || cards.length === 0) return null;
    const sorted = [...cards].sort((a, b) => cardPower(a) - cardPower(b));
    const n = sorted.length;

    if (n === 1) {
        return {
            type: 'single',
            tier: 0,
            length: 1,
            power: cardPower(sorted[0]),
            labelZh: '单张',
            labelEn: 'Single'
        };
    }

    if (n === 2) {
        if (sorted[0].rank !== sorted[1].rank) return null;
        return {
            type: 'pair',
            tier: 0,
            length: 2,
            power: cardPower(sorted[1]),
            labelZh: '对子',
            labelEn: 'Pair'
        };
    }

    if (n === 3) {
        if (sorted[0].rank === sorted[1].rank && sorted[1].rank === sorted[2].rank) {
            return {
                type: 'triple',
                tier: 0,
                length: 3,
                power: cardPower(sorted[2]),
                labelZh: '三条',
                labelEn: 'Triple'
            };
        }
        return null;
    }

    if (n === 5) {
        const counts = new Map();
        sorted.forEach(c => {
            const r = cardRankVal(c);
            counts.set(r, (counts.get(r) || 0) + 1);
        });
        const entries = Array.from(counts.entries()).sort((a, b) => (b[1] - a[1]) || (b[0] - a[0]));
        const isFlush = sorted.every(c => c.suit === sorted[0].suit);

        // Straight detection (standard 3..2 or wrap A-2-3-4-5 / 2-3-4-5-6)
        let isStraight = false;
        let straightHighPower = cardPower(sorted[4]);
        if (entries.length === 5) {
            const ranks = sorted.map(cardRankVal);
            if (ranks[4] - ranks[0] === 4 && ranks[4] < 12) {
                // Classic 3-4-5-6-7 up to 10-J-Q-K-A (no 2 inside normal straight)
                isStraight = true;
                straightHighPower = cardPower(sorted[4]);
            } else if (ranks.join(',') === '0,1,2,11,12') {
                // A-2-3-4-5 (2 is high card in Big Two or 5-high; we treat as lowest straight with 5-high tiebreak)
                isStraight = true;
                straightHighPower = cardPower(sorted[2]) - 100;
            } else if (ranks.join(',') === '0,1,2,3,12') {
                // 2-3-4-5-6
                isStraight = true;
                straightHighPower = cardPower(sorted[3]) - 50;
            }
        }

        if (isStraight && isFlush) {
            return {
                type: 'straightFlush',
                tier: 5,
                length: 5,
                power: straightHighPower,
                labelZh: '同花顺',
                labelEn: 'Straight Flush'
            };
        }
        if (entries[0][1] === 4) {
            return {
                type: 'fourOfAKind',
                tier: 4,
                length: 5,
                power: entries[0][0] * 4 + 3,
                labelZh: '铁支四带一',
                labelEn: 'Four of a Kind'
            };
        }
        if (entries[0][1] === 3 && entries[1][1] === 2) {
            return {
                type: 'fullHouse',
                tier: 3,
                length: 5,
                power: entries[0][0] * 4 + 3,
                labelZh: '葫芦',
                labelEn: 'Full House'
            };
        }
        if (isFlush) {
            return {
                type: 'flush',
                tier: 2,
                length: 5,
                power: cardSuitVal(sorted[0]) * 100 + cardRankVal(sorted[4]),
                labelZh: '同花',
                labelEn: 'Flush'
            };
        }
        if (isStraight) {
            return {
                type: 'straight',
                tier: 1,
                length: 5,
                power: straightHighPower,
                labelZh: '顺子',
                labelEn: 'Straight'
            };
        }
    }

    return null;
}

function canBeat(prevCombo, nextCombo) {
    if (!nextCombo) return false;
    if (!prevCombo) return true;
    if (prevCombo.length !== nextCombo.length) return false;
    if (nextCombo.length === 5) {
        if (nextCombo.tier !== prevCombo.tier) {
            return nextCombo.tier > prevCombo.tier;
        }
    }
    return nextCombo.power > prevCombo.power;
}

function validatePlay(hand, rawCards, lastCombo, mustIncludeD3 = false) {
    if (!Array.isArray(rawCards) || rawCards.length === 0) {
        return { ok: false, error: 'Select cards to play' };
    }
    const picked = [];
    const used = new Set();
    for (const rc of rawCards) {
        const idx = hand.findIndex((c, i) => !used.has(i) && c.suit === rc.suit && c.rank === rc.rank);
        if (idx === -1) return { ok: false, error: 'Card not in hand' };
        used.add(idx);
        picked.push(hand[idx]);
    }

    const combo = classifyCombo(picked);
    if (!combo) {
        return { ok: false, error: 'Invalid Big Two combo (1/2/3/5 cards)' };
    }
    if (mustIncludeD3 && !picked.some(c => c.suit === 'D' && c.rank === '3')) {
        return { ok: false, error: 'Opening play must include ♦3' };
    }
    if (lastCombo && !canBeat(lastCombo, combo)) {
        return { ok: false, error: 'Selected combo does not beat the current play' };
    }
    return { ok: true, cards: picked, combo };
}

function generateCandidateCombos(hand, targetLength = null) {
    const sorted = [...hand].sort((a, b) => cardPower(a) - cardPower(b));
    const results = [];

    // Group by rank
    const byRank = new Map();
    sorted.forEach(c => {
        const list = byRank.get(c.rank) || [];
        list.push(c);
        byRank.set(c.rank, list);
    });

    if (!targetLength || targetLength === 1) {
        sorted.forEach(c => results.push({ cards: [c], combo: classifyCombo([c]) }));
    }

    if (!targetLength || targetLength === 2) {
        for (const list of byRank.values()) {
            if (list.length >= 2) {
                for (let i = 0; i < list.length - 1; i++) {
                    for (let j = i + 1; j < list.length; j++) {
                        const pair = [list[i], list[j]];
                        results.push({ cards: pair, combo: classifyCombo(pair) });
                    }
                }
            }
        }
    }

    if (!targetLength || targetLength === 3) {
        for (const list of byRank.values()) {
            if (list.length >= 3) {
                const triple = list.slice(0, 3);
                results.push({ cards: triple, combo: classifyCombo(triple) });
            }
        }
    }

    if (!targetLength || targetLength === 5) {
        // 1. Straights (rank values 0..11)
        const rankBuckets = new Map();
        sorted.forEach(c => {
            const rv = cardRankVal(c);
            if (!rankBuckets.has(rv)) rankBuckets.set(rv, []);
            rankBuckets.get(rv).push(c);
        });
        for (let start = 0; start <= 7; start++) {
            if ([0, 1, 2, 3, 4].every(d => rankBuckets.has(start + d))) {
                const cards = [0, 1, 2, 3, 4].map(d => rankBuckets.get(start + d)[0]);
                const combo = classifyCombo(cards);
                if (combo) results.push({ cards, combo });
            }
        }
        // 2. Flushes
        const bySuit = { D: [], C: [], H: [], S: [] };
        sorted.forEach(c => bySuit[c.suit].push(c));
        Object.values(bySuit).forEach(list => {
            if (list.length >= 5) {
                const cards = list.slice(0, 5);
                const combo = classifyCombo(cards);
                if (combo) results.push({ cards, combo });
            }
        });
        // 3. Full Houses
        const triples = [];
        const pairs = [];
        for (const [rank, list] of byRank.entries()) {
            if (list.length >= 3) triples.push({ rank, cards: list.slice(0, 3) });
            if (list.length >= 2) pairs.push({ rank, cards: list.slice(0, 2) });
        }
        triples.forEach(t => {
            pairs.forEach(p => {
                if (p.rank !== t.rank) {
                    const cards = [...t.cards, ...p.cards];
                    const combo = classifyCombo(cards);
                    if (combo) results.push({ cards, combo });
                }
            });
        });
        // 4. Four of a kind + 1
        for (const [rank, list] of byRank.entries()) {
            if (list.length === 4) {
                const kicker = sorted.find(c => c.rank !== rank);
                if (kicker) {
                    const cards = [...list, kicker];
                    const combo = classifyCombo(cards);
                    if (combo) results.push({ cards, combo });
                }
            }
        }
    }

    return results.filter(r => r.combo);
}

function chooseAiMove(hand, lastCombo, mustIncludeD3 = false) {
    const targetLen = lastCombo ? lastCombo.length : null;
    let candidates = generateCandidateCombos(hand, targetLen);
    if (mustIncludeD3) {
        candidates = candidates.filter(c => c.cards.some(card => card.suit === 'D' && card.rank === '3'));
    }
    if (lastCombo) {
        candidates = candidates.filter(c => canBeat(lastCombo, c.combo));
        if (candidates.length === 0) return { action: 'pass' };
        // Play lowest beating combo
        candidates.sort((a, b) => (a.combo.tier - b.combo.tier) || (a.combo.power - b.combo.power));
        return { action: 'play', cards: candidates[0].cards, combo: candidates[0].combo };
    }

    // Free lead: prefer 5-card combos, then pairs/triples, then lowest single
    const fiveCards = candidates.filter(c => c.combo.length === 5);
    if (fiveCards.length > 0) {
        fiveCards.sort((a, b) => (a.combo.tier - b.combo.tier) || (a.combo.power - b.combo.power));
        return { action: 'play', cards: fiveCards[0].cards, combo: fiveCards[0].combo };
    }
    const multi = candidates.filter(c => c.combo.length >= 2 && c.combo.power < 44);
    if (multi.length > 0) {
        multi.sort((a, b) => (b.combo.length - a.combo.length) || (a.combo.power - b.combo.power));
        return { action: 'play', cards: multi[0].cards, combo: multi[0].combo };
    }
    candidates.sort((a, b) => a.combo.power - b.combo.power);
    return candidates.length > 0
        ? { action: 'play', cards: candidates[0].cards, combo: candidates[0].combo }
        : { action: 'pass' };
}

function scoreRound(players, winnerId) {
    let totalPool = 0;
    const rawPenalties = players.map(p => {
        if (p.id === winnerId) return 0;
        const left = p.hand.length;
        let mult = 1;
        if (left >= 13) mult = 4;
        else if (left >= 10) mult = 3;
        else if (left >= 8) mult = 2;
        const pen = left * mult;
        totalPool += pen;
        return -pen;
    });

    return players.map((p, idx) => ({
        playerId: p.id,
        username: p.username,
        name: p.name,
        cardsLeft: p.hand.length,
        roundScore: p.id === winnerId ? totalPool : rawPenalties[idx]
    }));
}

module.exports = {
    BT_RANK_ORDER,
    BT_SUIT_ORDER,
    createDeck,
    cardPower,
    sortHand,
    normalizeTargetRounds,
    classifyCombo,
    canBeat,
    validatePlay,
    chooseAiMove,
    scoreRound
};
