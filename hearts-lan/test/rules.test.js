const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
    createDeck,
    sortHand,
    getCardPoints,
    validatePassCards,
    validatePlayCard,
    getTrickWinner,
    getPassTargetIndex,
    rankPlayers
} = require('../src/game/rules');
const {
    validateUsername,
    validatePassword,
    validateAvatar,
    sanitizeUser
} = require('../src/utils/validation');
const GameRoom = require('../src/game/GameRoom');

function card(suit, rank) {
    const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    return { suit, rank, value: ranks.indexOf(rank) };
}

describe('Hearts Rules', () => {
    it('creates a shuffled 52-card unique deck with 26 total points', () => {
        const deck = createDeck();
        assert.equal(deck.length, 52);
        const keys = new Set(deck.map(c => `${c.suit}-${c.rank}`));
        assert.equal(keys.size, 52);
        const totalPoints = deck.reduce((sum, c) => sum + getCardPoints(c), 0);
        assert.equal(totalPoints, 26);
    });

    it('sorts hands by suit (C, D, S, H) then ascending rank', () => {
        const hand = [card('H', 'A'), card('C', '2'), card('S', 'Q'), card('C', 'K')];
        sortHand(hand);
        assert.deepEqual(
            hand.map(c => `${c.suit}${c.rank}`),
            ['C2', 'CK', 'SQ', 'HA']
        );
    });

    it('rejects card value spoofing and returns canonical server card', () => {
        const hand = [card('C', '2'), card('D', '5')];
        const result = validatePlayCard({
            hand,
            card: { suit: 'C', rank: '2', value: 999 },
            currentTrick: [],
            heartsBroken: false,
            tricksPlayed: 0
        });
        assert.equal(result.ok, true);
        assert.equal(result.card.value, 0);
    });

    it('requires 2 of Clubs to lead trick 1', () => {
        const hand = [card('C', '2'), card('C', '5'), card('D', '9')];
        const bad = validatePlayCard({
            hand,
            card: card('C', '5'),
            currentTrick: [],
            heartsBroken: false,
            tricksPlayed: 0
        });
        assert.equal(bad.ok, false);
        assert.match(bad.error, /2 of Clubs/);

        const good = validatePlayCard({
            hand,
            card: card('C', '2'),
            currentTrick: [],
            heartsBroken: false,
            tricksPlayed: 0
        });
        assert.equal(good.ok, true);
    });

    it('blocks non-lead players from dumping Hearts or Queen of Spades on trick 1 when void in Clubs', () => {
        const currentTrick = [{ playerId: 0, card: card('C', '2') }];
        const hand = [card('H', 'A'), card('S', 'Q'), card('D', '4')];

        const heartPlay = validatePlayCard({
            hand,
            card: card('H', 'A'),
            currentTrick,
            heartsBroken: false,
            tricksPlayed: 0
        });
        assert.equal(heartPlay.ok, false);
        assert.match(heartPlay.error, /first trick/);

        const qsPlay = validatePlayCard({
            hand,
            card: card('S', 'Q'),
            currentTrick,
            heartsBroken: false,
            tricksPlayed: 0
        });
        assert.equal(qsPlay.ok, false);
        assert.match(qsPlay.error, /first trick/);

        const safePlay = validatePlayCard({
            hand,
            card: card('D', '4'),
            currentTrick,
            heartsBroken: false,
            tricksPlayed: 0
        });
        assert.equal(safePlay.ok, true);
    });

    it('allows penalty card on trick 1 only when player holds exclusively penalty cards', () => {
        const currentTrick = [{ playerId: 0, card: card('C', '2') }];
        const allPointsHand = [card('H', '2'), card('H', '3'), card('S', 'Q')];

        const play = validatePlayCard({
            hand: allPointsHand,
            card: card('S', 'Q'),
            currentTrick,
            heartsBroken: false,
            tricksPlayed: 0
        });
        assert.equal(play.ok, true);
    });

    it('enforces following suit and hearts-broken rules on later tricks', () => {
        const hand = [card('D', '7'), card('H', '10')];
        const offSuit = validatePlayCard({
            hand,
            card: card('H', '10'),
            currentTrick: [{ playerId: 1, card: card('D', '3') }],
            heartsBroken: false,
            tricksPlayed: 2
        });
        assert.equal(offSuit.ok, false);
        assert.match(offSuit.error, /Must follow suit/);

        const leadHeartBeforeBreak = validatePlayCard({
            hand,
            card: card('H', '10'),
            currentTrick: [],
            heartsBroken: false,
            tricksPlayed: 2
        });
        assert.equal(leadHeartBeforeBreak.ok, false);
        assert.match(leadHeartBeforeBreak.error, /Hearts not broken/);

        const leadOnlyHearts = validatePlayCard({
            hand: [card('H', '10'), card('H', 'A')],
            card: card('H', '10'),
            currentTrick: [],
            heartsBroken: false,
            tricksPlayed: 2
        });
        assert.equal(leadOnlyHearts.ok, true);
    });

    it('validates pass cards strictly (3 unique owned cards)', () => {
        const hand = [card('C', '2'), card('D', '5'), card('S', 'Q'), card('H', 'A')];
        assert.equal(validatePassCards(hand, [card('C', '2')]).ok, false);
        assert.equal(validatePassCards(hand, [card('C', '2'), card('C', '2'), card('D', '5')]).ok, false);
        assert.equal(validatePassCards(hand, [card('C', '2'), card('D', '5'), card('S', 'K')]).ok, false);

        const ok = validatePassCards(hand, [
            { suit: 'C', rank: '2' },
            { suit: 'D', rank: '5' },
            { suit: 'S', rank: 'Q' }
        ]);
        assert.equal(ok.ok, true);
        assert.equal(ok.cards[2].value, 10);
    });

    it('computes trick winner, pass targets, and tie-aware rankings', () => {
        const winner = getTrickWinner([
            { playerId: 0, card: card('C', '5') },
            { playerId: 1, card: card('C', 'K') },
            { playerId: 2, card: card('H', 'A') },
            { playerId: 3, card: card('C', '10') }
        ], 'C');
        assert.equal(winner, 1);

        assert.equal(getPassTargetIndex(0, 0), 1); // Left
        assert.equal(getPassTargetIndex(0, 1), 3); // Right
        assert.equal(getPassTargetIndex(0, 2), 2); // Across
        assert.equal(getPassTargetIndex(0, 3), 0); // Hold

        const ranked = rankPlayers([
            { name: 'A', username: 'A', score: 105, shotMoonInMatch: false },
            { name: 'B', username: 'B', score: 40, shotMoonInMatch: true },
            { name: 'C', username: 'C', score: 40, shotMoonInMatch: false },
            { name: 'D', username: 'D', score: 80, shotMoonInMatch: false }
        ], 100);

        assert.deepEqual(ranked.map(r => [r.name, r.rank, r.isWinner, r.isBust]), [
            ['B', 1, true, false],
            ['C', 1, true, false],
            ['D', 3, false, false],
            ['A', 4, false, true]
        ]);
    });
});

describe('Validation & GameRoom', () => {
    it('validates usernames without silent truncation and strips password_hash', () => {
        assert.equal(validateUsername('ab').ok, false);
        assert.equal(validateUsername('a'.repeat(31)).ok, false);
        assert.equal(validateUsername('bad@name').ok, false);
        assert.deepEqual(validateUsername('  player_123  '), { ok: true, value: 'player_123' });

        assert.equal(validatePassword('12345').ok, false);
        assert.equal(validatePassword('123456').ok, true);

        const safe = sanitizeUser({ id: 1, username: 'alice', password_hash: 'secret', wins: 3 });
        assert.equal('password_hash' in safe, false);
        assert.equal(safe.username, 'alice');
    });

    it('rejects oversized, non-image, and script-bearing SVG avatars', () => {
        assert.equal(validateAvatar('not-a-data-uri', 100000).ok, false);
        assert.equal(validateAvatar('data:image/png;base64,' + 'A'.repeat(100001), 100000).ok, false);

        const evilSvg = `data:image/svg+xml;base64,${Buffer.from('<svg><script>alert(1)</script></svg>').toString('base64')}`;
        assert.equal(validateAvatar(evilSvg, 100000).ok, false);

        const okSvg = `data:image/svg+xml;base64,${Buffer.from('<svg><circle cx="50" cy="50" r="50"/></svg>').toString('base64')}`;
        assert.equal(validateAvatar(okSvg, 100000).ok, true);
    });

    it('handles host transfer, null-safe snapshots, and timer cleanup in GameRoom', () => {
        const room = new GameRoom('room_test', 'Test', 'alice');
        room.seatPlayerRandomly('s1', 'alice');
        room.seatPlayerRandomly('s2', 'bob');

        assert.equal(room.seatCount(), 2);
        const pub = room.getPublicState();
        assert.equal(pub.players.length, 4);

        room.removePlayerByUsername('alice');
        assert.equal(room.hostId, 'bob');

        let fired = false;
        room.scheduleTimer(() => { fired = true; }, 50);
        room.clearTimers();
        assert.equal(room.timers.size, 0);
        assert.equal(fired, false);
    });

    it('freezes and restores timers cleanly across pause and resume in GameRoom', async () => {
        const room = new GameRoom('room_pause', 'Pause Test', 'alice');
        room.status = 'playing';
        room.gamePhase = 'playing';

        let generalFired = false;
        let turnFired = false;
        room.scheduleTimer(() => { generalFired = true; }, 60);
        room.scheduleTurnTimer(() => { turnFired = true; }, 80);

        assert.equal(room.pause('alice'), true);
        assert.equal(room.paused, true);
        assert.equal(room.pausedBy, 'alice');
        assert.equal(room.timers.size, 0);
        assert.equal(room.turnDeadline, null);
        assert.ok(room.pausedTurnRemainingMs >= 1000);

        // Wait longer than original delays — neither callback may fire while paused
        await new Promise(resolve => setTimeout(resolve, 120));
        assert.equal(generalFired, false);
        assert.equal(turnFired, false);

        assert.equal(room.resume(), true);
        assert.equal(room.paused, false);
        assert.ok(room.turnDeadline > Date.now());

        // General timer should fire shortly after resume
        await new Promise(resolve => setTimeout(resolve, 120));
        assert.equal(generalFired, true);

        room.clearTimers();
    });

    it('detects moon threats, climax Q♠ snipes, and sanitizes danmaku safely', () => {
        const {
            evaluateMoonThreat,
            detectClimaxPlay,
            sanitizeDanmaku
        } = require('../src/game/social');

        const threat = evaluateMoonThreat([
            { id: 0, name: 'A', penaltyPoints: 18 },
            { id: 1, name: 'B', penaltyPoints: 0 },
            { id: 2, name: 'C', penaltyPoints: 0 },
            { id: 3, name: 'D', penaltyPoints: 0 }
        ]);
        assert.deepEqual(threat, { seatId: 0, name: 'A', points: 18 });

        const blocked = evaluateMoonThreat([
            { id: 0, name: 'A', penaltyPoints: 18 },
            { id: 1, name: 'B', penaltyPoints: 1 },
            { id: 2, name: 'C', penaltyPoints: 0 },
            { id: 3, name: 'D', penaltyPoints: 0 }
        ]);
        assert.equal(blocked, null);

        assert.equal(
            detectClimaxPlay({ card: { suit: 'S', rank: 'Q' }, leadSuit: 'C', tricksPlayed: 6, moonThreat: null }),
            'qsSnipe'
        );
        assert.equal(
            detectClimaxPlay({ card: { suit: 'H', rank: 'K' }, leadSuit: 'H', tricksPlayed: 10, moonThreat: { seatId: 0, points: 25 } }),
            'moonClimax'
        );
        assert.equal(sanitizeDanmaku('  hello \n  world  ', 10), 'hello worl');
        assert.equal(sanitizeDanmaku('   '), '');
    });
});
