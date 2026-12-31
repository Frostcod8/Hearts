const { createDeck } = require('../game/rules');

const DDZ_RANK_ORDER = {
    '3': 0, '4': 1, '5': 2, '6': 3, '7': 4, '8': 5, '9': 6,
    '10': 7, J: 8, Q: 9, K: 10, A: 11, '2': 12, B: 13, R: 14
};

function cardVal(card) {
    return DDZ_RANK_ORDER[card.rank] ?? -1;
}

function createDdzDeck() {
    const base = createDeck().map(c => ({ suit: c.suit, rank: c.rank, value: cardVal(c) }));
    base.push({ suit: 'J', rank: 'B', value: 13 }); // Black Joker (小王)
    base.push({ suit: 'J', rank: 'R', value: 14 }); // Red Joker (大王)
    for (let i = base.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [base[i], base[j]] = [base[j], base[i]];
    }
    return base;
}

function sortHand(hand) {
    const suitOrd = { S: 3, H: 2, C: 1, D: 0, J: 4 };
    // Sort descending like classic Dou Dizhu (Big cards on left!)
    return hand.sort((a, b) => (cardVal(b) - cardVal(a)) || ((suitOrd[b.suit] ?? 0) - (suitOrd[a.suit] ?? 0)));
}

function normalizeTargetRounds(value) {
    const n = Number(value);
    return [1, 3, 5].includes(n) ? n : 3;
}

function isConsecutive(values) {
    if (values.length < 2) return true;
    for (let i = 1; i < values.length; i++) {
        if (values[i] !== values[i - 1] + 1) return false;
    }
    return values[values.length - 1] <= 11; // Max A (11); cannot include 2 or Jokers
}

function classifyCombo(cards) {
    if (!Array.isArray(cards) || cards.length === 0) return null;
    const n = cards.length;
    const counts = new Map();
    cards.forEach(c => {
        const v = cardVal(c);
        counts.set(v, (counts.get(v) || 0) + 1);
    });
    const byCount = (k) => Array.from(counts.entries())
        .filter(([, cnt]) => cnt === k)
        .map(([v]) => v)
        .sort((a, b) => a - b);

    const ones = byCount(1);
    const twos = byCount(2);
    const threes = byCount(3);
    const fours = byCount(4);

    // Rocket (王炸)
    if (n === 2 && counts.has(13) && counts.has(14)) {
        return { type: 'rocket', main: 14, length: 2, isBomb: true, labelZh: '🚀 王炸', labelEn: '🚀 Rocket' };
    }

    // Single
    if (n === 1) {
        return { type: 'single', main: ones[0], length: 1, labelZh: '单张', labelEn: 'Single' };
    }

    // Pair
    if (n === 2 && twos.length === 1) {
        return { type: 'pair', main: twos[0], length: 2, labelZh: '对子', labelEn: 'Pair' };
    }

    // Triple
    if (n === 3 && threes.length === 1) {
        return { type: 'triple', main: threes[0], length: 3, labelZh: '三张', labelEn: 'Triple' };
    }

    // Bomb (炸弹)
    if (n === 4 && fours.length === 1) {
        return { type: 'bomb', main: fours[0], length: 4, isBomb: true, labelZh: '💣 炸弹', labelEn: '💣 Bomb' };
    }

    // Triple + 1
    if (n === 4 && threes.length === 1 && ones.length === 1) {
        return { type: 'triple1', main: threes[0], length: 4, labelZh: '三带一', labelEn: 'Triple+1' };
    }

    // Triple + Pair
    if (n === 5 && threes.length === 1 && twos.length === 1) {
        return { type: 'triple2', main: threes[0], length: 5, labelZh: '三带二', labelEn: 'Triple+Pair' };
    }

    // Straight (顺子: >=5 singles up to A)
    if (n >= 5 && ones.length === n && isConsecutive(ones)) {
        return { type: 'straight', main: ones[ones.length - 1], length: n, labelZh: `顺子(${n}张)`, labelEn: `Straight(${n})` };
    }

    // Double Straight (连对: >=3 pairs up to A)
    if (n >= 6 && n % 2 === 0 && twos.length === n / 2 && isConsecutive(twos)) {
        return { type: 'doubleStraight', main: twos[twos.length - 1], length: n, labelZh: `连对(${twos.length}对)`, labelEn: `Pairs(${twos.length})` };
    }

    // Four + 2 singles (四带二单)
    if (n === 6 && fours.length === 1) {
        return { type: 'four2Single', main: fours[0], length: 6, labelZh: '四带二', labelEn: 'Four+2' };
    }

    // Four + 2 pairs (四带两对)
    if (n === 8 && fours.length === 1 && twos.length === 2) {
        return { type: 'four2Pair', main: fours[0], length: 8, labelZh: '四带两对', labelEn: 'Four+2Pairs' };
    }

    // Airplane (飞机: >=2 consecutive triples, with 0 / N singles / N pairs)
    const tripleCandidates = Array.from(counts.entries())
        .filter(([v, cnt]) => cnt >= 3 && v <= 11)
        .map(([v]) => v)
        .sort((a, b) => a - b);

    if (tripleCandidates.length >= 2) {
        // Find longest consecutive run matching n === 3k, 4k, or 5k
        for (let k = tripleCandidates.length; k >= 2; k--) {
            for (let start = 0; start <= tripleCandidates.length - k; start++) {
                const run = tripleCandidates.slice(start, start + k);
                if (!isConsecutive(run)) continue;
                const high = run[run.length - 1];
                if (n === k * 3) {
                    return { type: 'airplane', main: high, length: n, seqLen: k, labelZh: '✈️ 飞机', labelEn: '✈️ Airplane' };
                }
                if (n === k * 4) {
                    return { type: 'airplane1', main: high, length: n, seqLen: k, labelZh: '✈️ 飞机带单', labelEn: '✈️ Airplane+1s' };
                }
                if (n === k * 5) {
                    const remPairs = Array.from(counts.entries()).every(([v, cnt]) => {
                        const used = run.includes(v) ? 3 : 0;
                        return (cnt - used) % 2 === 0;
                    });
                    if (remPairs) {
                        return { type: 'airplane2', main: high, length: n, seqLen: k, labelZh: '✈️ 飞机带对', labelEn: '✈️ Airplane+Pairs' };
                    }
                }
            }
        }
    }

    return null;
}

function canBeat(prevCombo, nextCombo) {
    if (!nextCombo) return false;
    if (!prevCombo) return true;
    if (nextCombo.type === 'rocket') return true;
    if (prevCombo.type === 'rocket') return false;
    if (nextCombo.type === 'bomb' && prevCombo.type !== 'bomb') return true;
    if (nextCombo.type === prevCombo.type && nextCombo.length === prevCombo.length) {
        return nextCombo.main > prevCombo.main;
    }
    return false;
}

function validatePlay(hand, rawCards, lastCombo) {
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
    if (!combo) return { ok: false, error: 'Invalid Dou Dizhu combo' };
    if (lastCombo && !canBeat(lastCombo, combo)) {
        return { ok: false, error: 'Combo does not beat current play' };
    }
    return { ok: true, cards: picked, combo };
}

function chooseAiBid(hand, currentHighBid) {
    let strength = 0;
    const counts = new Map();
    hand.forEach(c => {
        const v = cardVal(c);
        counts.set(v, (counts.get(v) || 0) + 1);
        if (v === 14) strength += 4;
        else if (v === 13) strength += 3;
        else if (v === 12) strength += 2;
        else if (v === 11) strength += 0.6;
    });
    for (const cnt of counts.values()) {
        if (cnt === 4) strength += 4.5;
    }
    let desired = 0;
    if (strength >= 9.5) desired = 3;
    else if (strength >= 6.5) desired = 2;
    else if (strength >= 4.2) desired = 1;
    return desired > currentHighBid ? desired : 0;
}

function buildHandGroups(hand) {
    const groups = new Map();
    hand.forEach(c => {
        const v = cardVal(c);
        if (!groups.has(v)) groups.set(v, []);
        groups.get(v).push(c);
    });
    return groups;
}

function findBeatingPlay(hand, lastCombo, preferSaveBomb = false) {
    const groups = buildHandGroups(hand);
    const ascVals = Array.from(groups.keys()).sort((a, b) => a - b);

    const tryNormal = () => {
        if (!lastCombo) return null;
        if (lastCombo.type === 'single') {
            for (const v of ascVals) {
                if (v > lastCombo.main && groups.get(v).length < 4) {
                    const cards = [groups.get(v)[0]];
                    return { cards, combo: classifyCombo(cards) };
                }
            }
            for (const v of ascVals) {
                if (v > lastCombo.main) {
                    const cards = [groups.get(v)[0]];
                    return { cards, combo: classifyCombo(cards) };
                }
            }
        }
        if (lastCombo.type === 'pair') {
            for (const v of ascVals) {
                if (v > lastCombo.main && groups.get(v).length >= 2 && groups.get(v).length < 4) {
                    const cards = groups.get(v).slice(0, 2);
                    return { cards, combo: classifyCombo(cards) };
                }
            }
        }
        if (lastCombo.type === 'triple') {
            for (const v of ascVals) {
                if (v > lastCombo.main && groups.get(v).length >= 3 && groups.get(v).length < 4) {
                    const cards = groups.get(v).slice(0, 3);
                    return { cards, combo: classifyCombo(cards) };
                }
            }
        }
        if (lastCombo.type === 'triple1') {
            for (const v of ascVals) {
                if (v > lastCombo.main && groups.get(v).length >= 3 && groups.get(v).length < 4) {
                    const wingVal = ascVals.find(w => w !== v && groups.get(w).length === 1) ?? ascVals.find(w => w !== v);
                    if (wingVal !== undefined) {
                        const cards = [...groups.get(v).slice(0, 3), groups.get(wingVal)[0]];
                        return { cards, combo: classifyCombo(cards) };
                    }
                }
            }
        }
        if (lastCombo.type === 'triple2') {
            for (const v of ascVals) {
                if (v > lastCombo.main && groups.get(v).length >= 3 && groups.get(v).length < 4) {
                    const pairVal = ascVals.find(w => w !== v && groups.get(w).length >= 2 && groups.get(w).length < 4);
                    if (pairVal !== undefined) {
                        const cards = [...groups.get(v).slice(0, 3), ...groups.get(pairVal).slice(0, 2)];
                        return { cards, combo: classifyCombo(cards) };
                    }
                }
            }
        }
        if (lastCombo.type === 'straight') {
            const len = lastCombo.length;
            const startMin = lastCombo.main - len + 2;
            for (let s = Math.max(0, startMin); s + len - 1 <= 11; s++) {
                let ok = true;
                const cards = [];
                for (let d = 0; d < len; d++) {
                    const list = groups.get(s + d);
                    if (!list || list.length === 0) { ok = false; break; }
                    cards.push(list[0]);
                }
                if (ok) {
                    const combo = classifyCombo(cards);
                    if (combo && canBeat(lastCombo, combo)) return { cards, combo };
                }
            }
        }
        if (lastCombo.type === 'doubleStraight') {
            const pairCount = lastCombo.length / 2;
            const startMin = lastCombo.main - pairCount + 2;
            for (let s = Math.max(0, startMin); s + pairCount - 1 <= 11; s++) {
                let ok = true;
                const cards = [];
                for (let d = 0; d < pairCount; d++) {
                    const list = groups.get(s + d);
                    if (!list || list.length < 2) { ok = false; break; }
                    cards.push(list[0], list[1]);
                }
                if (ok) {
                    const combo = classifyCombo(cards);
                    if (combo && canBeat(lastCombo, combo)) return { cards, combo };
                }
            }
        }
        return null;
    };

    const normal = tryNormal();
    if (normal) return normal;

    if (preferSaveBomb) return null;

    // Try Bomb
    if (lastCombo.type !== 'rocket') {
        for (const v of ascVals) {
            if (groups.get(v).length === 4) {
                const cards = groups.get(v).slice(0, 4);
                const combo = classifyCombo(cards);
                if (canBeat(lastCombo, combo)) return { cards, combo };
            }
        }
    }
    // Try Rocket
    if (groups.has(13) && groups.has(14)) {
        const cards = [groups.get(13)[0], groups.get(14)[0]];
        return { cards, combo: classifyCombo(cards) };
    }
    return null;
}

function chooseAiMove(hand, lastCombo, { isTeammateWinning = false, lastPlayerCardsLeft = 10 } = {}) {
    // If whole hand is a single valid winning play, play it immediately!
    const allCombo = classifyCombo(hand);
    if (allCombo && canBeat(lastCombo, allCombo)) {
        return { action: 'play', cards: [...hand], combo: allCombo };
    }

    if (lastCombo) {
        if (isTeammateWinning && lastPlayerCardsLeft <= 6) {
            return { action: 'pass' }; // Let Peasant partner run out!
        }
        const beat = findBeatingPlay(hand, lastCombo, isTeammateWinning);
        if (!beat) return { action: 'pass' };
        if (isTeammateWinning && (beat.combo.isBomb || beat.combo.main >= 11)) {
            return { action: 'pass' };
        }
        return { action: 'play', cards: beat.cards, combo: beat.combo };
    }

    // Free lead: prefer lowest straight, double straight, triple+1/2, pair, then lowest single
    const groups = buildHandGroups(hand);
    const ascVals = Array.from(groups.keys()).sort((a, b) => a - b);

    // 1. Check for 5+ straight
    for (let s = 0; s <= 7; s++) {
        let len = 0;
        while (s + len <= 11 && groups.has(s + len) && groups.get(s + len).length < 4) len++;
        if (len >= 5) {
            const cards = [];
            for (let d = 0; d < len; d++) cards.push(groups.get(s + d)[0]);
            const combo = classifyCombo(cards);
            if (combo) return { action: 'play', cards, combo };
        }
    }

    // 2. Triple + single or pair
    const lowTriple = ascVals.find(v => groups.get(v).length === 3 && v <= 10);
    if (lowTriple !== undefined) {
        const wingSingle = ascVals.find(v => v !== lowTriple && groups.get(v).length === 1 && v <= 10);
        if (wingSingle !== undefined) {
            const cards = [...groups.get(lowTriple), groups.get(wingSingle)[0]];
            return { action: 'play', cards, combo: classifyCombo(cards) };
        }
        const wingPair = ascVals.find(v => v !== lowTriple && groups.get(v).length === 2 && v <= 10);
        if (wingPair !== undefined) {
            const cards = [...groups.get(lowTriple), ...groups.get(wingPair)];
            return { action: 'play', cards, combo: classifyCombo(cards) };
        }
        const cards = [...groups.get(lowTriple)];
        return { action: 'play', cards, combo: classifyCombo(cards) };
    }

    // 3. Lowest pair
    const lowPair = ascVals.find(v => groups.get(v).length === 2 && v <= 10);
    if (lowPair !== undefined) {
        const cards = [...groups.get(lowPair)];
        return { action: 'play', cards, combo: classifyCombo(cards) };
    }

    // 4. Lowest single (avoid breaking bombs if possible)
    const lowSingle = ascVals.find(v => groups.get(v).length < 4) ?? ascVals[0];
    const cards = [groups.get(lowSingle)[0]];
    return { action: 'play', cards, combo: classifyCombo(cards) };
}

module.exports = {
    DDZ_RANK_ORDER,
    cardVal,
    createDdzDeck,
    sortHand,
    normalizeTargetRounds,
    classifyCombo,
    canBeat,
    validatePlay,
    chooseAiBid,
    findBeatingPlay,
    chooseAiMove
};
