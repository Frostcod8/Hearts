const { createDeck, sortHand, findCardInHand } = require('../game/rules');

const VALID_TARGETS = [1, 100, 200, 300];

function normalizeTargetScore(value) {
    const n = Number(value);
    return VALID_TARGETS.includes(n) ? n : 200;
}

function getTeamId(seatIndex) {
    return seatIndex % 2; // 0 = Blue (0 & 2), 1 = Gold (1 & 3)
}

function getLegalCards(hand, currentTrick, spadesBroken) {
    if (!Array.isArray(hand) || hand.length === 0) return [];
    if (!currentTrick || currentTrick.length === 0) {
        if (spadesBroken) return [...hand];
        const nonSpades = hand.filter(c => c.suit !== 'S');
        return nonSpades.length > 0 ? nonSpades : [...hand];
    }
    const leadSuit = currentTrick[0].card.suit;
    const sameSuit = hand.filter(c => c.suit === leadSuit);
    return sameSuit.length > 0 ? sameSuit : [...hand];
}

function validatePlay(hand, card, currentTrick, spadesBroken) {
    const real = findCardInHand(hand, card);
    if (!real) return { ok: false, error: 'Card not in hand' };
    const legal = getLegalCards(hand, currentTrick, spadesBroken);
    if (!legal.some(c => c.suit === real.suit && c.rank === real.rank)) {
        if (!currentTrick || currentTrick.length === 0) {
            return { ok: false, error: 'Spades have not been broken yet' };
        }
        return { ok: false, error: 'Must follow lead suit' };
    }
    return { ok: true, card: real };
}

function getTrickWinner(trick) {
    let best = trick[0];
    for (let i = 1; i < trick.length; i++) {
        const cur = trick[i];
        const curSpade = cur.card.suit === 'S';
        const bestSpade = best.card.suit === 'S';
        if (curSpade && !bestSpade) {
            best = cur;
        } else if (curSpade === bestSpade && cur.card.suit === best.card.suit && cur.card.value > best.card.value) {
            best = cur;
        }
    }
    return best.playerId;
}

function scoreRound(players, teamBags = [0, 0]) {
    const nextBags = [...teamBags];
    const teamDeltas = [0, 0];
    const teamBreakdown = [0, 1].map(tid => {
        const members = players.filter(p => p && getTeamId(p.id) === tid);
        let nilDelta = 0;
        let teamBid = 0;
        let teamTricks = 0;
        const nilResults = [];

        members.forEach(m => {
            const bid = m.bid ?? 1;
            const won = m.tricksWon ?? 0;
            if (bid === 0) {
                const ok = won === 0;
                nilDelta += ok ? 100 : -100;
                nilResults.push({ name: m.name, succeeded: ok });
            } else {
                teamBid += bid;
                teamTricks += won;
            }
        });

        let contractDelta = 0;
        let newBags = 0;
        let bagPenalty = 0;
        if (teamBid > 0) {
            if (teamTricks >= teamBid) {
                newBags = teamTricks - teamBid;
                contractDelta = teamBid * 10 + newBags;
                nextBags[tid] += newBags;
                while (nextBags[tid] >= 10) {
                    nextBags[tid] -= 10;
                    bagPenalty -= 100;
                }
            } else {
                contractDelta = -teamBid * 10;
            }
        }

        const totalDelta = contractDelta + nilDelta + bagPenalty;
        teamDeltas[tid] = totalDelta;
        return {
            teamId: tid,
            teamBid,
            teamTricks,
            newBags,
            bagsAfter: nextBags[tid],
            bagPenalty,
            nilResults,
            totalDelta
        };
    });

    return { teamDeltas, nextBags, teamBreakdown };
}

function chooseAiBid(hand, partnerBid = null) {
    const spades = hand.filter(c => c.suit === 'S');
    const highSpades = spades.filter(c => c.value >= 10).length; // Q/K/A♠
    const highOffSuit = hand.filter(c => c.suit !== 'S' && c.value >= 11).length; // K/A

    // Consider Nil if very weak hand with no A/K♠ and few spades
    if (highSpades === 0 && spades.length <= 2 && highOffSuit === 0 && partnerBid !== 0) {
        return 0;
    }

    let est = 0;
    for (const c of hand) {
        if (c.suit === 'S') {
            if (c.rank === 'A') est += 1.0;
            else if (c.rank === 'K') est += 0.9;
            else if (c.rank === 'Q') est += 0.7;
            else if (spades.length >= 4) est += 0.45;
            else est += 0.25;
        } else {
            if (c.rank === 'A') est += 0.85;
            else if (c.rank === 'K') est += 0.55;
        }
    }
    return Math.max(1, Math.min(13, Math.round(est)));
}

function chooseAiPlay(hand, currentTrick, spadesBroken, player, players) {
    const legal = getLegalCards(hand, currentTrick, spadesBroken);
    if (legal.length === 1) return legal[0];

    const myTeam = getTeamId(player.id);
    const partner = players.find(p => p && p.id !== player.id && getTeamId(p.id) === myTeam);
    const isNil = (player.bid ?? 1) === 0;
    const partnerIsNil = partner && (partner.bid ?? 1) === 0;

    const strength = (c) => (c.suit === 'S' ? 20 + c.value : c.value);

    if (!currentTrick || currentTrick.length === 0) {
        const sorted = [...legal].sort((a, b) => strength(a) - strength(b));
        if (isNil) return sorted[0];
        if (partnerIsNil) return sorted[sorted.length - 1];
        // Lead high off-suit winners first
        const highOff = legal.filter(c => c.suit !== 'S' && c.value >= 11).sort((a, b) => b.value - a.value);
        return highOff.length > 0 ? highOff[0] : sorted[Math.floor(sorted.length / 2)];
    }

    const curWinnerId = getTrickWinner(currentTrick);
    const curBestCard = currentTrick.find(p => p.playerId === curWinnerId).card;
    const partnerWinning = partner && curWinnerId === partner.id;

    const beats = (c) => {
        const cS = c.suit === 'S';
        const bS = curBestCard.suit === 'S';
        if (cS && !bS) return true;
        if (!cS && bS) return false;
        return c.suit === curBestCard.suit && c.value > curBestCard.value;
    };

    const winners = legal.filter(beats).sort((a, b) => strength(a) - strength(b));
    const losers = legal.filter(c => !beats(c)).sort((a, b) => strength(b) - strength(a));

    if (isNil) {
        return losers.length > 0 ? losers[0] : winners[0];
    }
    if (partnerIsNil && partnerWinning) {
        // Rescue Nil partner by overtaking!
        return winners.length > 0 ? winners[0] : losers[losers.length - 1];
    }
    if (partnerWinning) {
        // Partner already winning -> dump weakest card
        return [...legal].sort((a, b) => strength(a) - strength(b))[0];
    }
    // Opponents winning -> take cheaply if possible
    return winners.length > 0 ? winners[0] : [...legal].sort((a, b) => strength(a) - strength(b))[0];
}

module.exports = {
    VALID_TARGETS,
    createDeck,
    sortHand,
    normalizeTargetScore,
    getTeamId,
    getLegalCards,
    validatePlay,
    getTrickWinner,
    scoreRound,
    chooseAiBid,
    chooseAiPlay
};
