const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
    createDeck,
    sortHand,
    getCardPoints,
    validatePassCards,
    validatePlayCard,
    getLegalCards,
    getTrickWinner,
    getPassTargetIndex
} = require('../src/game/rules');
const {
    createRoundMemory,
    recordPlayInMemory,
    choosePassCards,
    choosePlayCard,
    chooseMoonOption
} = require('../src/game/ai');

function card(suit, rank) {
    const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    return { suit, rank, value: ranks.indexOf(rank) };
}

describe('Expert Hearts AI', () => {
    it('passes unprotected Queen/King/Ace of Spades defensively', () => {
        const hand = [
            card('C', '2'), card('C', '5'), card('C', '8'), card('C', '10'),
            card('D', '3'), card('D', '6'), card('D', '9'),
            card('S', 'Q'), card('S', 'A'),
            card('H', '2'), card('H', '4'), card('H', '7'), card('H', 'K')
        ];
        const passed = choosePassCards(hand);
        assert.equal(validatePassCards(hand, passed).ok, true);
        const passedKeys = new Set(passed.map(c => `${c.suit}${c.rank}`));
        assert.equal(passedKeys.has('SQ'), true, 'Should pass unprotected Q♠');
        assert.equal(passedKeys.has('SA'), true, 'Should pass unprotected A♠');
    });

    it('keeps monster high cards and passes low losers when attempting Shoot the Moon', () => {
        const hand = [
            card('C', '3'), card('D', '2'), card('D', '4'),
            card('S', 'A'), card('S', 'K'), card('S', 'Q'),
            card('H', 'A'), card('H', 'K'), card('H', 'Q'), card('H', 'J'), card('H', '10'), card('H', '9'), card('H', '8')
        ];
        const passed = choosePassCards(hand);
        assert.equal(validatePassCards(hand, passed).ok, true);
        assert.deepEqual(
            passed.map(c => `${c.suit}${c.rank}`).sort(),
            ['C3', 'D2', 'D4']
        );
    });

    it('immediately drops Queen of Spades when void in lead suit after trick 1', () => {
        const hand = [card('S', 'Q'), card('H', 'A'), card('D', '9')];
        const chosen = choosePlayCard({
            hand,
            currentTrick: [{ playerId: 0, card: card('C', 'K') }],
            heartsBroken: false,
            tricksPlayed: 2,
            playerId: 1,
            players: [
                { id: 0, roundScore: 0 },
                { id: 1, roundScore: 0 },
                { id: 2, roundScore: 0 },
                { id: 3, roundScore: 0 }
            ],
            roundMemory: createRoundMemory()
        });
        assert.equal(chosen.suit, 'S');
        assert.equal(chosen.rank, 'Q');
    });

    it('slaps Queen of Spades onto K♠ or A♠ already on the table', () => {
        const hand = [card('S', '4'), card('S', 'Q'), card('S', '9')];
        const chosen = choosePlayCard({
            hand,
            currentTrick: [{ playerId: 0, card: card('S', 'A') }],
            heartsBroken: false,
            tricksPlayed: 3,
            playerId: 1,
            players: [
                { id: 0, roundScore: 0 },
                { id: 1, roundScore: 0 },
                { id: 2, roundScore: 0 },
                { id: 3, roundScore: 0 }
            ],
            roundMemory: createRoundMemory()
        });
        assert.equal(`${chosen.suit}${chosen.rank}`, 'SQ');
    });

    it('flushes Queen of Spades by leading highest safe spade when not holding high spades', () => {
        const hand = [card('S', '3'), card('S', 'J'), card('C', '7'), card('D', '8')];
        const chosen = choosePlayCard({
            hand,
            currentTrick: [],
            heartsBroken: false,
            tricksPlayed: 2,
            playerId: 0,
            players: [
                { id: 0, roundScore: 0 },
                { id: 1, roundScore: 0 },
                { id: 2, roundScore: 0 },
                { id: 3, roundScore: 0 }
            ],
            roundMemory: createRoundMemory()
        });
        assert.equal(`${chosen.suit}${chosen.rank}`, 'SJ');
    });

    it('ducks a point trick cleanly as 4th player and sheds highest card on a clean 4th-seat trick', () => {
        const memory = createRoundMemory();
        const players = [0, 1, 2, 3].map(id => ({ id, roundScore: 0 }));

        // Point trick: 10♥ is currently winning -> duck with 9♥ (highest below 10♥)
        const duckChoice = choosePlayCard({
            hand: [card('H', '3'), card('H', '9'), card('H', 'K')],
            currentTrick: [
                { playerId: 0, card: card('H', '6') },
                { playerId: 1, card: card('H', '10') },
                { playerId: 2, card: card('H', '4') }
            ],
            heartsBroken: true,
            tricksPlayed: 5,
            playerId: 3,
            players,
            roundMemory: memory
        });
        assert.equal(`${duckChoice.suit}${duckChoice.rank}`, 'H9');

        // Clean 4th-seat diamond trick -> shed A♦ safely for 0 points!
        const shedChoice = choosePlayCard({
            hand: [card('D', '3'), card('D', 'A')],
            currentTrick: [
                { playerId: 0, card: card('D', '5') },
                { playerId: 1, card: card('D', '9') },
                { playerId: 2, card: card('D', '7') }
            ],
            heartsBroken: false,
            tricksPlayed: 4,
            playerId: 3,
            players,
            roundMemory: memory
        });
        assert.equal(`${shedChoice.suit}${shedChoice.rank}`, 'DA');
    });

    it('blocks an opponent threatening to Shoot the Moon instead of feeding them hearts', () => {
        const players = [
            { id: 0, roundScore: 18 }, // Threatening Shoot the Moon!
            { id: 1, roundScore: 0 },
            { id: 2, roundScore: 0 },
            { id: 3, roundScore: 0 }
        ];
        const memory = createRoundMemory();
        memory.queenOfSpadesPlayed = true;

        // Following hearts where seat 0 is winning with K♥ -> AI should win with A♥ to break the moon run!
        const blockChoice = choosePlayCard({
            hand: [card('H', '2'), card('H', 'A')],
            currentTrick: [{ playerId: 0, card: card('H', 'K') }],
            heartsBroken: true,
            tricksPlayed: 8,
            playerId: 1,
            players,
            roundMemory: memory
        });
        assert.equal(`${blockChoice.suit}${blockChoice.rank}`, 'HA');

        // Void in clubs while seat 0 (moon threat) is winning -> DO NOT dump hearts onto seat 0!
        const noFeedChoice = choosePlayCard({
            hand: [card('H', 'A'), card('D', '9')],
            currentTrick: [{ playerId: 0, card: card('C', 'A') }],
            heartsBroken: true,
            tricksPlayed: 8,
            playerId: 1,
            players,
            roundMemory: memory
        });
        assert.equal(`${noFeedChoice.suit}${noFeedChoice.rank}`, 'D9');
    });

    it('makes smart Shoot-the-Moon reward decisions', () => {
        // Adding 26 finishes game and AI (score 40) beats lowest opponent (20+26=46) -> choose add!
        assert.equal(
            chooseMoonOption({
                shooterId: 0,
                targetScore: 100,
                players: [
                    { id: 0, score: 40 },
                    { id: 1, score: 80 },
                    { id: 2, score: 20 },
                    { id: 3, score: 50 }
                ]
            }),
            'add'
        );

        // Adding 26 finishes game but opponent 2 (10+26=36) would beat AI (score 45) -> subtract!
        assert.equal(
            chooseMoonOption({
                shooterId: 0,
                targetScore: 100,
                players: [
                    { id: 0, score: 45 },
                    { id: 1, score: 80 },
                    { id: 2, score: 10 },
                    { id: 3, score: 50 }
                ]
            }),
            'subtract'
        );
    });

    it('plays 40 full rounds cleanly with 100% legal moves and outperforms random play decisively', () => {
        // Seat 0 = Smart AI, Seats 1..3 = Random legal players
        let smartTotal = 0;
        let randomTotal = 0;
        const ROUNDS = 40;

        for (let r = 0; r < ROUNDS; r++) {
            const deck = createDeck();
            const hands = [[], [], [], []];
            for (let i = 0; i < 52; i++) hands[i % 4].push(deck[i]);
            hands.forEach(sortHand);

            // Passing phase (rounds 0,1,2 mod 4)
            const passDir = r % 4;
            if (passDir !== 3) {
                const passed = hands.map((h, seat) => (
                    seat === 0 ? choosePassCards(h) : h.slice(0, 3)
                ));
                const incoming = [[], [], [], []];
                for (let s = 0; s < 4; s++) {
                    const target = getPassTargetIndex(s, passDir);
                    incoming[target].push(...passed[s]);
                    passed[s].forEach(c => {
                        hands[s] = hands[s].filter(x => !(x.suit === c.suit && x.rank === c.rank));
                    });
                }
                for (let s = 0; s < 4; s++) {
                    hands[s].push(...incoming[s]);
                    sortHand(hands[s]);
                }
            }

            const players = [0, 1, 2, 3].map(id => ({ id, roundScore: 0 }));
            const memory = createRoundMemory();
            let heartsBroken = false;
            let currentTurn = hands.findIndex(h => h.some(c => c.suit === 'C' && c.rank === '2'));

            for (let trickIdx = 0; trickIdx < 13; trickIdx++) {
                const trick = [];
                for (let step = 0; step < 4; step++) {
                    const seat = currentTurn;
                    const hand = hands[seat];
                    let chosen;
                    if (seat === 0) {
                        chosen = choosePlayCard({
                            hand,
                            currentTrick: trick,
                            heartsBroken,
                            tricksPlayed: trickIdx,
                            playerId: seat,
                            players,
                            roundMemory: memory
                        });
                    } else {
                        const legals = getLegalCards({
                            hand,
                            currentTrick: trick,
                            heartsBroken,
                            tricksPlayed: trickIdx
                        });
                        chosen = legals[Math.floor(Math.random() * legals.length)];
                    }

                    const check = validatePlayCard({
                        hand,
                        card: chosen,
                        currentTrick: trick,
                        heartsBroken,
                        tricksPlayed: trickIdx
                    });
                    assert.equal(check.ok, true, `Seat ${seat} played illegal card: ${check.error}`);

                    const leadSuit = trick.length > 0 ? trick[0].card.suit : null;
                    hands[seat] = hand.filter(c => !(c.suit === chosen.suit && c.rank === chosen.rank));
                    trick.push({ playerId: seat, card: chosen });
                    recordPlayInMemory(memory, seat, chosen, leadSuit);
                    if (chosen.suit === 'H') heartsBroken = true;

                    currentTurn = (currentTurn + 1) % 4;
                }

                const winnerId = getTrickWinner(trick, trick[0].card.suit);
                const pts = trick.reduce((sum, p) => sum + getCardPoints(p.card), 0);
                players[winnerId].roundScore += pts;
                currentTurn = winnerId;
            }

            // Apply moon scoring if anyone shot the moon
            const shooter = players.find(p => p.roundScore === 26);
            if (shooter) {
                shooter.roundScore = 0;
                players.forEach(p => { if (p.id !== shooter.id) p.roundScore = 26; });
            }

            smartTotal += players[0].roundScore;
            randomTotal += (players[1].roundScore + players[2].roundScore + players[3].roundScore) / 3;
        }

        // Smart AI should score significantly LOWER than average random opponents
        assert.ok(
            smartTotal < randomTotal,
            `Expected Smart AI (${smartTotal}) to beat average random opponent (${randomTotal.toFixed(1)})`
        );
    });

    it('captures Jack of Diamonds (-10) when variant is enabled and supports casual difficulty', () => {
        const players = [0, 1, 2, 3].map(id => ({ id, roundScore: 0, penaltyPoints: 0 }));
        const memory = createRoundMemory();

        // ♦J is on the table in a clean trick -> Expert AI should win it with A♦!
        const capture = choosePlayCard({
            hand: [card('D', '3'), card('D', 'A')],
            currentTrick: [
                { playerId: 0, card: card('D', '5') },
                { playerId: 1, card: card('D', 'J') }
            ],
            heartsBroken: false,
            tricksPlayed: 3,
            playerId: 2,
            players,
            roundMemory: memory,
            difficulty: 'expert',
            jackOfDiamonds: true
        });
        assert.equal(`${capture.suit}${capture.rank}`, 'DA');

        // Casual AI returns valid pass cards and legal play cards
        const casualHand = [
            card('C', '2'), card('C', '8'), card('D', '4'), card('D', 'J'),
            card('S', 'Q'), card('H', '9')
        ];
        const casualPass = choosePassCards(casualHand, { difficulty: 'casual', jackOfDiamonds: true });
        assert.equal(casualPass.length, 3);
        assert.equal(casualPass.some(c => c.suit === 'S' && c.rank === 'Q'), true);

        const casualPlay = choosePlayCard({
            hand: [card('D', '3'), card('D', 'K')],
            currentTrick: [{ playerId: 0, card: card('D', '9') }],
            heartsBroken: false,
            tricksPlayed: 2,
            difficulty: 'casual',
            jackOfDiamonds: false
        });
        assert.equal(`${casualPlay.suit}${casualPlay.rank}`, 'D3');
    });
});

