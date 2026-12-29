const {
    SUITS,
    RANKS,
    getCardPoints,
    getLegalCards
} = require('./rules');

const QUEEN_VALUE = RANKS.indexOf('Q'); // 10
const KING_VALUE = RANKS.indexOf('K');  // 11
const ACE_VALUE = RANKS.indexOf('A');   // 12

function isQueenOfSpades(card) {
    return card.suit === 'S' && card.rank === 'Q';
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
        queenOfSpadesPlayed: false
    };
}

function recordPlayInMemory(memory, playerId, card, leadSuit) {
    if (!memory || !card) return;
    memory.played.add(cardKey(card));
    if (isQueenOfSpades(card)) {
        memory.queenOfSpadesPlayed = true;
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
 * Returns { shooterId, isSelf } or null.
 */
function detectMoonThreat(players, selfId) {
    if (!Array.isArray(players)) return null;
    const scorers = players.filter(p => p && p.roundScore > 0);
    if (scorers.length !== 1) return null;

    const soleScorer = scorers[0];
    // Threat is clear once one player holds 13+ points while everyone else has 0
    if (soleScorer.roundScore >= 13) {
        return {
            shooterId: soleScorer.id,
            points: soleScorer.roundScore,
            isSelf: soleScorer.id === selfId
        };
    }
    return null;
}

/**
 * Evaluate if an initial 13-card hand is strong enough to attempt Shooting the Moon.
 */
function shouldAttemptMoonPass(hand) {
    const hearts = hand.filter(c => c.suit === 'H');
    const highHearts = hearts.filter(c => c.value >= 8).length; // 10, J, Q, K, A
    const topOffSuit = hand.filter(c => c.suit !== 'H' && c.value >= KING_VALUE).length;
    const hasQS = hand.some(isQueenOfSpades);
    const controlCards = topOffSuit + (hasQS ? 1 : 0);
    return hearts.length >= 6 && highHearts >= 4 && controlCards >= 3;
}

/**
 * Expert passing strategy:
 * - Evaluates Shoot-the-Moon hands (passes 3 lowest off-suit losers)
 * - Otherwise scores cards by Spade danger (unprotected Q/K/A♠), short-suit voiding,
 *   high Hearts, and high trick-taking cards.
 */
function choosePassCards(hand) {
    if (!Array.isArray(hand) || hand.length < 3) {
        return hand ? [...hand] : [];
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

    // Identify best non-heart, non-spade suit that can be voided in <= 3 cards
    const voidableBonus = new Map();
    for (const suit of ['D', 'C']) {
        const cards = bySuit[suit];
        if (cards.length >= 1 && cards.length <= 3) {
            const avgVal = cards.reduce((sum, c) => sum + c.value, 0) / cards.length;
            // Voiding a 1-2 card suit (or 3 high cards) is very valuable
            const suitBonus = cards.length === 1 ? 34 : cards.length === 2 ? 26 : (avgVal >= 7 ? 18 : 6);
            cards.forEach(c => voidableBonus.set(cardKey(c), suitBonus));
        }
    }

    const scored = hand.map(card => {
        let danger = card.value * 2.2;

        if (isQueenOfSpades(card)) {
            danger += spadesProtected ? 35 : 95;
        } else if (card.suit === 'S' && card.value > QUEEN_VALUE) {
            // A♠ and K♠ are major liabilities unless well-protected
            danger += spadesProtected ? 22 : (card.value === ACE_VALUE ? 85 : 75);
        } else if (card.suit === 'S') {
            // Keep low spades to protect against Q♠ or flush it later
            danger -= 14;
        } else if (card.suit === 'H') {
            if (card.value >= 9) danger += 32 + (card.value - 9) * 8; // J, Q, K, A♥
            else if (card.value >= 6) danger += 12;
            else danger -= 8; // Keep low hearts as safe exits
        } else {
            // Clubs / Diamonds
            if (card.suit === 'C' && card.rank === '2') {
                danger -= 10; // 2♣ is a guaranteed zero-point lead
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

function chooseLeadCard({ legalCards, hand, heartsBroken, tricksPlayed, playerId, memory, moonThreat }) {
    // Own moon attempt: lead highest control cards to run the table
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

    // Pro Hearts tactic: flush Q♠ by leading highest safe spade (<= J♠) when Q♠ is still out and we don't hold Q/K/A♠
    if (qsOut && !holdsHighSpade) {
        const safeSpades = legalCards.filter(c => c.suit === 'S' && c.value < QUEEN_VALUE);
        const unseenSpades = getUnseenCardsInSuit('S', hand, memory);
        if (safeSpades.length > 0 && unseenSpades.length > 0) {
            safeSpades.sort((a, b) => b.value - a.value);
            return safeSpades[0];
        }
    }

    // Score each candidate lead (higher score = better lead)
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

        // Strong preference for cards that will lose the trick safely (many unseen higher cards, few unseen lower)
        score += unseenHigher * 7 - unseenLower * 5;
        score -= card.value * 2.5;

        // Penalize leading suits where opponents are known void (they can dump Q♠ or Hearts on us!)
        if (voidOpponents > 0) {
            score -= voidOpponents * (qsOut ? 18 : 9);
        }

        // Strongly avoid leading A♠, K♠, Q♠ while Q♠ is unplayed
        if (qsOut && isHighSpade(card)) {
            score -= 60;
        }

        // Avoid leading Hearts unless it's very low (or stopping a moon threat)
        if (card.suit === 'H') {
            if (moonThreat && !moonThreat.isSelf) {
                // Leading a high heart can force us or someone else to win 1 heart and stop the moon!
                score += unseenHigher === 0 ? 25 : -5;
            } else {
                score -= 10 + card.value * 1.5;
            }
        }

        // If nobody has any cards left in this suit, we automatically win it for 0 points — great unless opponents dump points
        if (unseenInSuit.length === 0) {
            score -= qsOut ? 40 : (heartsBroken ? 25 : 5);
        }

        // Slight bonus for leading from shorter non-heart suits early to create a void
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

function chooseFollowCard({ legalCards, hand, currentTrick, tricksPlayed, playerId, memory, moonThreat }) {
    const leadSuit = currentTrick[0].card.suit;
    const leader = getCurrentTrickLeader(currentTrick);
    const highestOnTable = leader.card.value;
    const trickPoints = currentTrick.reduce((sum, play) => sum + getCardPoints(play.card), 0);
    const isLastToAct = currentTrick.length === 3;
    const qsOut = memory ? !memory.queenOfSpadesPlayed : true;

    const sortedAsc = [...legalCards].sort((a, b) => a.value - b.value);
    const sortedDesc = [...legalCards].sort((a, b) => b.value - a.value);
    const duckCards = sortedDesc.filter(c => c.value < highestOnTable); // Highest duck first
    const winCards = sortedAsc.filter(c => c.value > highestOnTable);   // Lowest win first

    // Own moon attempt: win with lowest winning card (or highest if safe) to stay in control
    if (moonThreat && moonThreat.isSelf) {
        if (winCards.length > 0) {
            return isLastToAct ? winCards[0] : sortedDesc[0];
        }
        return sortedAsc[0];
    }

    // Defending against an opponent shooting the moon: if the trick has points and shooter is winning,
    // deliberately take the trick with a winning card to break their 26-point run!
    if (moonThreat && !moonThreat.isSelf && trickPoints > 0 && leader.playerId === moonThreat.shooterId) {
        if (winCards.length > 0) {
            return isLastToAct ? winCards[0] : sortedDesc[0];
        }
    }

    // Special Spades rule: if K♠ or A♠ is already on the table and we hold Q♠, drop Q♠ immediately!
    if (leadSuit === 'S' && highestOnTable > QUEEN_VALUE) {
        const qs = legalCards.find(isQueenOfSpades);
        if (qs) return qs;
    }

    // Trick 1 is essentially point-free: safely shed our highest club!
    if (tricksPlayed === 0) {
        return sortedDesc[0];
    }

    // 4th player (perfect information on trick outcome)
    if (isLastToAct) {
        if (trickPoints === 0) {
            // Safe to win for 0 points — shed our highest non-Q♠ card!
            const nonQS = sortedDesc.filter(c => !isQueenOfSpades(c));
            return nonQS[0] || sortedDesc[0];
        }

        // Trick has points: duck with highest card below current winner
        if (duckCards.length > 0) {
            return duckCards[0];
        }

        // Must win the points anyway — dump our highest card (avoiding Q♠ if another winning spade exists)
        const nonQS = sortedDesc.filter(c => !isQueenOfSpades(c));
        return nonQS[0] || sortedDesc[0];
    }

    // 2nd or 3rd player: check if remaining players are known void in leadSuit
    const remainingOpps = getRemainingOpponents(playerId, currentTrick);
    const anyRemainingVoid = memory
        ? remainingOpps.some(id => memory.voidSuits[id]?.has(leadSuit))
        : false;
    const allRemainingVoid = memory
        ? remainingOpps.every(id => memory.voidSuits[id]?.has(leadSuit))
        : false;

    // On Spades while Q♠ is still unplayed, strongly prefer ducking under Q♠
    if (leadSuit === 'S' && qsOut) {
        const safeDucks = duckCards.filter(c => c.value < QUEEN_VALUE);
        if (safeDucks.length > 0) return safeDucks[0];

        const safeLowSpades = sortedDesc.filter(c => c.value < QUEEN_VALUE);
        if (safeLowSpades.length > 0) return safeLowSpades[0];

        // Only holding Q/K/A♠: prefer playing A♠/K♠ over Q♠ if not forced, or lowest among K/A if Q♠ not yet played
        const nonQS = sortedAsc.filter(c => !isQueenOfSpades(c));
        return nonQS[0] || sortedAsc[0];
    }

    // If points are already in the trick or someone behind us is void, duck with highest safe duck
    if (trickPoints > 0 || anyRemainingVoid || leadSuit === 'H') {
        if (duckCards.length > 0) {
            return duckCards[0];
        }
        // Forced to beat current leader: if nobody behind can overtake us (all void or highest unseen < our lowest),
        // dump our highest card; otherwise play lowest winning card hoping someone overtakes!
        const unseenHigher = getUnseenCardsInSuit(leadSuit, hand, memory)
            .filter(c => c.value > winCards[0].value);
        if (allRemainingVoid || unseenHigher.length === 0) {
            const nonQS = sortedDesc.filter(c => !isQueenOfSpades(c));
            return nonQS[0] || sortedDesc[0];
        }
        return winCards[0];
    }

    // Clean trick so far with opponents still holding this suit:
    // Prefer ducking high; if we can't duck, play lowest winning card (unless it's early and clean)
    if (duckCards.length > 0) {
        return duckCards[0];
    }

    // Early trick (tricks 1–3) in C/D where nobody is known void: shedding high card is often safe if Q♠ is gone
    if (!qsOut && tricksPlayed <= 3 && (leadSuit === 'C' || leadSuit === 'D')) {
        return sortedDesc[0];
    }

    return winCards[0] || sortedAsc[0];
}

function chooseSloughCard({ legalCards, hand, currentTrick, memory, moonThreat }) {
    const leader = getCurrentTrickLeader(currentTrick);
    const qsOut = memory ? !memory.queenOfSpadesPlayed : true;

    // If an opponent is threatening to shoot the moon and is currently winning this trick,
    // DO NOT feed them points! Dump a safe low non-point card instead.
    if (moonThreat && !moonThreat.isSelf && leader && leader.playerId === moonThreat.shooterId) {
        const nonPoints = legalCards.filter(c => getCardPoints(c) === 0);
        if (nonPoints.length > 0) {
            nonPoints.sort((a, b) => b.value - a.value);
            return nonPoints[0];
        }
    }

    // 1. Always dump Q♠ first!
    const qs = legalCards.find(isQueenOfSpades);
    if (qs) return qs;

    // 2. Dump A♠ / K♠ if Q♠ is still unplayed (eliminates massive risk!)
    if (qsOut) {
        const highSpades = legalCards
            .filter(c => c.suit === 'S' && c.value > QUEEN_VALUE)
            .sort((a, b) => b.value - a.value);
        if (highSpades.length > 0) return highSpades[0];
    }

    // 3. Dump highest Heart
    const hearts = legalCards
        .filter(c => c.suit === 'H')
        .sort((a, b) => b.value - a.value);
    if (hearts.length > 0) return hearts[0];

    // 4. Otherwise dump the highest-risk card (high cards in short suits to create voids)
    const suitCounts = { C: 0, D: 0, S: 0, H: 0 };
    hand.forEach(c => { suitCounts[c.suit] += 1; });

    let bestCard = legalCards[0];
    let bestScore = -Infinity;
    for (const card of legalCards) {
        let score = card.value * 3;
        if (suitCounts[card.suit] === 1) score += 12; // Creates a void immediately
        else if (suitCounts[card.suit] === 2) score += 6;
        if (card.suit === 'S' && card.value < QUEEN_VALUE && qsOut) score -= 10; // Keep spade guards
        if (score > bestScore) {
            bestScore = score;
            bestCard = card;
        }
    }
    return bestCard;
}

/**
 * Main AI decision entry point for playing a card.
 */
function choosePlayCard({ hand, currentTrick, heartsBroken, tricksPlayed, playerId = 0, players = [], roundMemory = null }) {
    const legalCards = getLegalCards({ hand, currentTrick, heartsBroken, tricksPlayed });
    if (legalCards.length === 0) {
        throw new Error('No legal cards available for AI');
    }
    if (legalCards.length === 1) {
        return legalCards[0];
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
            moonThreat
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
            moonThreat
        });
    }

    return chooseSloughCard({
        legalCards,
        hand,
        currentTrick,
        memory: roundMemory,
        moonThreat
    });
}

/**
 * Smart Shoot-the-Moon reward choice ('add' vs 'subtract').
 */
function chooseMoonOption({ players, shooterId, targetScore = 100 }) {
    const shooter = players.find(p => p && p.id === shooterId);
    if (!shooter) return 'add';

    const opponents = players.filter(p => p && p.id !== shooterId);
    const addEndsGame = opponents.some(p => p.score + 26 >= targetScore);
    const addMinOpponent = Math.min(...opponents.map(p => p.score + 26));

    // If adding 26 finishes the game and we have the lowest score, lock in the win!
    if (addEndsGame && shooter.score <= addMinOpponent) {
        return 'add';
    }

    // If adding 26 finishes the game AND someone else would beat us, subtract 26 instead!
    if (addEndsGame && shooter.score > addMinOpponent) {
        return 'subtract';
    }

    // If our own score is high (>= 50), subtracting 26 gives massive breathing room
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
