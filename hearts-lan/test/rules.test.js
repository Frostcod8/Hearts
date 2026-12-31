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

    it('calculates 4-player ELO with >=2 registered humans guard and unlocks cosmetics/titles', () => {
        const {
            calculateFourPlayerElo,
            computeCosmetics,
            createMatchStats,
            recordTrickStats,
            assignMatchTitles,
            getEloTier
        } = require('../src/game/rivalry');

        // Solo human vs 3 bots must NOT apply ELO
        const soloRanked = [
            { username: 'alice', name: 'alice', score: 12, rank: 1, isWinner: true, player: { isBot: false, isGuest: false } },
            { username: 'bot_1', name: 'AI 1', score: 40, rank: 2, isWinner: false, player: { isBot: true } },
            { username: 'bot_2', name: 'AI 2', score: 65, rank: 3, isWinner: false, player: { isBot: true } },
            { username: 'bot_3', name: 'AI 3', score: 102, rank: 4, isWinner: false, player: { isBot: true } }
        ];
        const soloCalc = calculateFourPlayerElo(soloRanked, { alice: 1200 });
        assert.equal(soloCalc.applied, false);

        // 4 registered humans MUST apply ELO (winner gains, last place loses)
        const fullRanked = [
            { username: 'alice', name: 'alice', score: 10, rank: 1, isWinner: true, player: { isBot: false, isGuest: false } },
            { username: 'bob', name: 'bob', score: 32, rank: 2, isWinner: false, player: { isBot: false, isGuest: false } },
            { username: 'carol', name: 'carol', score: 58, rank: 3, isWinner: false, player: { isBot: false, isGuest: false } },
            { username: 'dave', name: 'dave', score: 105, rank: 4, isWinner: false, player: { isBot: false, isGuest: false } }
        ];
        const fullCalc = calculateFourPlayerElo(fullRanked, { alice: 1200, bob: 1200, carol: 1200, dave: 1200 });
        assert.equal(fullCalc.applied, true);
        assert.ok(fullCalc.changes.alice.delta > 0);
        assert.ok(fullCalc.changes.dave.delta < 0);
        assert.equal(getEloTier(1520).id, 'diamond');

        // Cosmetics unlock tiers
        assert.equal(computeCosmetics({ wins: 0, elo: 1200 }).cardBack, 'classic');
        assert.equal(computeCosmetics({ wins: 6, elo: 1220 }).cardBack, 'crimson_royal');
        assert.equal(computeCosmetics({ wins: 15, elo: 1360 }).cardBack, 'amethyst_queen');
        assert.equal(computeCosmetics({ shoot_moons: 5, elo: 1550 }).cardBack, 'starlight_gold');
        assert.equal(computeCosmetics({ shoot_moons: 5, elo: 1550 }).avatarFrame, 'grandmaster');

        // Rivalry & Titles
        const stats = createMatchStats();
        const pAlice = { username: 'alice', name: 'alice', isBot: false, isGuest: false };
        const pDave = { username: 'dave', name: 'dave', isBot: false, isGuest: false };
        recordTrickStats({
            matchStats: stats,
            trickSnapshot: [
                { player: pAlice, card: { suit: 'S', rank: 'Q', value: 12 } },
                { player: pDave, card: { suit: 'C', rank: 'A', value: 14 } }
            ],
            winner: pDave,
            netPoints: 13,
            roundNumber: 0,
            trickNumber: 4,
            leadSuit: 'C'
        });
        assert.equal(stats.rivalryDeltas.length, 1);
        assert.equal(stats.rivalryDeltas[0].qsFed, 1);
        const titles = assignMatchTitles(fullRanked, stats);
        assert.equal(titles.alice.zh, '精准喂猪王');
        assert.equal(titles.dave.zh, '慈善接盘侠');
    });

    it('builds millisecond AI round review with accuracy and key moments', () => {
        const {
            createRoundReviewLog,
            recordPlayForReview,
            attachTrickOutcomeToReview,
            buildRoundReview
        } = require('../src/game/review');
        const { createRoundMemory } = require('../src/game/ai');

        const log = createRoundReviewLog();
        const p0 = { id: 0, username: 'alice', name: 'alice', isBot: false, isAutoPlay: false, score: 0, roundScore: 0, penaltyPoints: 0 };
        const players = [
            p0,
            { id: 1, username: 'b1', name: 'b1', isBot: true, score: 0, roundScore: 0, penaltyPoints: 0 },
            { id: 2, username: 'b2', name: 'b2', isBot: true, score: 0, roundScore: 0, penaltyPoints: 0 },
            { id: 3, username: 'b3', name: 'b3', isBot: true, score: 0, roundScore: 0, penaltyPoints: 0 }
        ];
        recordPlayForReview({
            reviewLog: log,
            player: p0,
            handBefore: [
                { suit: 'S', rank: 'Q', value: 12 },
                { suit: 'D', rank: '3', value: 3 }
            ],
            chosenCard: { suit: 'S', rank: 'Q', value: 12 },
            currentTrickBefore: [{ playerId: 1, card: { suit: 'C', rank: 'K', value: 13 } }],
            heartsBroken: true,
            tricksPlayed: 5,
            players,
            roundMemory: createRoundMemory(),
            jackOfDiamonds: false,
            moonThreat: null
        });
        attachTrickOutcomeToReview(log, 6, 1, 13, false);

        const review = buildRoundReview(log, players, 0);
        assert.equal(review.round, 1);
        assert.equal(review.players.length, 1);
        assert.ok(review.players[0].accuracy >= 50 && review.players[0].accuracy <= 100);
        assert.equal(review.keyMoments[0].tag, '!!');
    });

    it('supports Phase 3 variants: reverseRanks, doublePig, doubling, bounties, and 2v2 AI cooperation', () => {
        const {
            getTrickWinner,
            getCardPoints,
            getCardPenaltyPoints,
            getMoonPenaltyThreshold,
            validatePlayCard
        } = require('../src/game/rules');
        const { choosePlayCard } = require('../src/game/ai');
        const { evaluateBounty, rankTeamPlayers } = require('../src/game/variants');

        // Reverse Ranks: 2 beats Ace!
        const trick = [
            { playerId: 0, card: { suit: 'C', rank: 'A', value: 12 } },
            { playerId: 1, card: { suit: 'C', rank: '2', value: 0 } },
            { playerId: 2, card: { suit: 'C', rank: 'K', value: 11 } },
            { playerId: 3, card: { suit: 'C', rank: '5', value: 3 } }
        ];
        assert.equal(getTrickWinner(trick, 'C', { reverseRanks: false }), 0);
        assert.equal(getTrickWinner(trick, 'C', { reverseRanks: true }), 1);

        // Double Pig & Open Doubling points + moon threshold
        assert.equal(getCardPenaltyPoints({ suit: 'C', rank: 'Q', value: 10 }, { doublePig: true }), 13);
        assert.equal(getCardPenaltyPoints({ suit: 'S', rank: 'Q', value: 10 }, { qsDoubled: true }), 26);
        assert.equal(getCardPoints({ suit: 'D', rank: 'J', value: 9 }, { jackOfDiamonds: true, jdDoubled: true }), -20);
        assert.equal(getMoonPenaltyThreshold({ qsDoubled: true }), 39);
        assert.equal(getMoonPenaltyThreshold({ doublePig: true }), 39);
        assert.equal(getMoonPenaltyThreshold({ qsDoubled: true, doublePig: true }), 52);

        // Double Pig blocks dumping ♣Q on trick 1 when non-point cards exist
        const trick1Check = validatePlayCard({
            hand: [{ suit: 'C', rank: 'Q', value: 10 }, { suit: 'D', rank: '4', value: 2 }],
            card: { suit: 'C', rank: 'Q', value: 10 },
            currentTrick: [{ playerId: 0, card: { suit: 'S', rank: '3', value: 1 } }],
            heartsBroken: false,
            tricksPlayed: 0,
            doublePig: true
        });
        assert.equal(trick1Check.ok, false);

        // Secret Bounty evaluation
        assert.equal(evaluateBounty('zeroShield', { player: { id: 0, penaltyPoints: 0 }, moonShot: false }), true);
        assert.equal(evaluateBounty('razorEdge', { player: { id: 0, penaltyPoints: 2 } }), true);
        assert.equal(evaluateBounty('razorEdge', { player: { id: 0, penaltyPoints: 4 } }), false);
        assert.equal(evaluateBounty('cleanSweep', { player: { id: 2 }, lastTrickWinnerId: 2, lastTrickPenalty: 0 }), true);

        // 2v2 Team Ranking
        const teamRanked = rankTeamPlayers([
            { id: 0, name: 'A', username: 'A', score: 20 },
            { id: 1, name: 'B', username: 'B', score: 60 },
            { id: 2, name: 'C', username: 'C', score: 15 },
            { id: 3, name: 'D', username: 'D', score: 50 }
        ], 100);
        assert.equal(teamRanked[0].teamScore, 35);
        assert.equal(teamRanked[0].isWinner, true);
        assert.equal(teamRanked[1].teamScore, 35);
        assert.equal(teamRanked[1].isWinner, true);
        assert.equal(teamRanked[2].teamScore, 110);
        assert.equal(teamRanked[2].isWinner, false);

        // 2v2 Team AI cooperation: seat 2 must NOT dump ♠Q when teammate (seat 0) is winning the trick
        const aiPick = choosePlayCard({
            hand: [
                { suit: 'S', rank: 'Q', value: 10 },
                { suit: 'D', rank: '9', value: 7 }
            ],
            currentTrick: [
                { playerId: 0, card: { suit: 'C', rank: 'A', value: 12 } },
                { playerId: 1, card: { suit: 'C', rank: '4', value: 2 } }
            ],
            heartsBroken: true,
            tricksPlayed: 5,
            playerId: 2,
            difficulty: 'expert',
            teamMode: true
        });
        assert.equal(aiPick.suit, 'D');
        assert.equal(aiPick.rank, '9');
    });

    it('supports cosmetics wardrobe unlocked lists, equipped overrides, and waiting-room updateRules', () => {
        const { computeCosmetics } = require('../src/game/rivalry');
        const GameRoom = require('../src/game/GameRoom');

        const rookie = computeCosmetics({
            wins: 0,
            elo: 1200,
            equipped_card_back: 'starlight_gold',
            equipped_avatar_frame: 'grandmaster'
        });
        assert.deepEqual(rookie.unlockedCardBacks, ['classic']);
        assert.deepEqual(rookie.unlockedAvatarFrames, ['default']);
        // Locked equipped choices must fall back to unlocked defaults
        assert.equal(rookie.cardBack, 'classic');
        assert.equal(rookie.avatarFrame, 'default');

        const veteran = computeCosmetics({
            wins: 16,
            shoot_moons: 6,
            elo: 1520,
            equipped_card_back: 'crimson_royal',
            equipped_avatar_frame: 'emerald'
        });
        assert.equal(veteran.unlockedCardBacks.length, 4);
        assert.equal(veteran.unlockedAvatarFrames.length, 4);
        // Unlocked manual preference must be respected over highest tier
        assert.equal(veteran.cardBack, 'crimson_royal');
        assert.equal(veteran.avatarFrame, 'emerald');

        // GameRoom.updateRules works in waiting state and rejects once playing
        const room = new GameRoom('r_upd', 'Update Test', 'host1', { targetScore: 100 });
        const ok = room.updateRules({ targetScore: 50, teamMode: true, chaosMode: true, aiDifficulty: 'casual' });
        assert.equal(ok, true);
        assert.equal(room.rules.targetScore, 50);
        assert.equal(room.rules.teamMode, true);
        assert.equal(room.rules.chaosMode, true);
        assert.equal(room.rules.aiDifficulty, 'casual');

        room.status = 'playing';
        assert.equal(room.updateRules({ targetScore: 100 }), false);
        assert.equal(room.rules.targetScore, 50);
    });

    it('supports pre-round Flags, BO3/BO5 Series, Blitz 1-round/30-pt modes, and 5-axis Playstyle profile', () => {
        const {
            evaluateRoundFlag,
            normalizeTargetScore,
            normalizeSeriesLength,
            createSeriesState,
            recordSeriesGame,
            buildSeriesSummary
        } = require('../src/game/variants');
        const { rankPlayers } = require('../src/game/rules');
        const { computePlaystyleProfile } = require('../src/game/rivalry');

        // Blitz & 30-pt normalization + no false bust on 1-round Blitz
        assert.equal(normalizeTargetScore(1), 1);
        assert.equal(normalizeTargetScore(30), 30);
        assert.equal(normalizeTargetScore(50), 50);
        assert.equal(normalizeTargetScore(999, 100), 100);
        assert.equal(normalizeSeriesLength(3), 3);
        assert.equal(normalizeSeriesLength(5), 5);
        assert.equal(normalizeSeriesLength(7), 1);

        const blitzRanked = rankPlayers([
            { id: 0, name: 'A', username: 'A', score: 0 },
            { id: 1, name: 'B', username: 'B', score: 26 },
            { id: 2, name: 'C', username: 'C', score: 0 },
            { id: 3, name: 'D', username: 'D', score: 0 }
        ], 1);
        assert.equal(blitzRanked[0].isWinner, true);
        assert.equal(blitzRanked.every(r => r.isBust === false), true);

        // Pre-round Flags evaluation
        const p0 = { id: 0, penaltyPoints: 0 };
        const p1 = { id: 1, penaltyPoints: 13 };
        assert.equal(evaluateRoundFlag('zero', { player: p0, moonShooter: null }), true);
        assert.equal(evaluateRoundFlag('zero', { player: p1, moonShooter: null }), false);
        assert.equal(evaluateRoundFlag('moon', { player: p1, moonShooter: p1 }), true);
        assert.equal(evaluateRoundFlag('feedQs', { player: p0, roundQsFedBy: 0, roundQsTakenBy: 1 }), true);
        assert.equal(evaluateRoundFlag('feedQs', { player: p1, roundQsFedBy: 0, roundQsTakenBy: 1 }), false);
        assert.equal(evaluateRoundFlag('dodgeQs', { player: p0, roundQsTakenBy: 1 }), true);
        assert.equal(evaluateRoundFlag('dodgeQs', { player: p1, roundQsTakenBy: 1 }), false);

        // BO3 Series standings & Nightly Champion awards
        const series = createSeriesState(3);
        recordSeriesGame(series, [
            { username: 'alice', name: 'Alice', score: 12, rank: 1, isWinner: true },
            { username: 'bob', name: 'Bob', score: 52, rank: 2, isWinner: false }
        ], { byUsername: { alice: { qsFed: 2, prophecyHits: 1 }, bob: { qsTaken: 2, backfires: 1 } } });
        assert.equal(series.isComplete, false);
        assert.equal(series.currentGame, 2);

        recordSeriesGame(series, [
            { username: 'bob', name: 'Bob', score: 18, rank: 1, isWinner: true },
            { username: 'alice', name: 'Alice', score: 45, rank: 2, isWinner: false }
        ], { byUsername: { alice: { qsFed: 1 }, bob: { qsTaken: 1 } } });
        recordSeriesGame(series, [
            { username: 'alice', name: 'Alice', score: 8, rank: 1, isWinner: true },
            { username: 'bob', name: 'Bob', score: 60, rank: 2, isWinner: false }
        ], { byUsername: { alice: { moonsShot: 1 }, bob: { qsTaken: 1 } } });

        const summary = buildSeriesSummary(series);
        assert.equal(summary.isComplete, true);
        assert.equal(summary.champion.username, 'alice');
        assert.equal(summary.champion.wins, 2);
        assert.equal(summary.awards.topFeeder.username, 'alice');
        assert.equal(summary.awards.topVictim.username, 'bob');
        assert.equal(summary.awards.topProphet.username, 'alice');
        assert.equal(summary.awards.topBackfire.username, 'bob');

        // 5-Axis Playstyle Radar profile (pure ratio-based & scale-invariant)
        const rookieProfile = computePlaystyleProfile({ user: { games_played: 1, wins: 0, elo: 1200 } });
        assert.equal(rookieProfile.persona.zh, '牌桌新秀');

        const p10 = computePlaystyleProfile({
            user: { games_played: 10, wins: 3, shoot_moons: 5, busts: 4, elo: 1500 },
            matchAgg: { total_matches: 10, avg_score: 78, top2_count: 4 },
            rivalryAgg: { qs_fed_total: 10, hearts_fed_total: 70, moon_blocked_total: 2, matches_together: 10 }
        });
        const p100 = computePlaystyleProfile({
            user: { games_played: 100, wins: 30, shoot_moons: 50, busts: 40, elo: 1500 },
            matchAgg: { total_matches: 100, avg_score: 78, top2_count: 40 },
            rivalryAgg: { qs_fed_total: 100, hearts_fed_total: 700, moon_blocked_total: 20, matches_together: 100 }
        });
        assert.deepEqual(p10.axes, p100.axes);
        assert.equal(p10.persona.zh, '赌狗射月仙');

        const fortress = computePlaystyleProfile({
            user: { games_played: 60, wins: 19, shoot_moons: 8, busts: 9, elo: 1450 },
            matchAgg: { total_matches: 60, avg_score: 65, top2_count: 38 },
            rivalryAgg: { qs_fed_total: 0, hearts_fed_total: 0, moon_blocked_total: 0, matches_together: 0 }
        });
        assert.equal(fortress.persona.zh, '铁壁避险宗师');
        assert.ok(fortress.axes.safety > fortress.axes.moon);
        assert.ok(Object.values(fortress.axes).every(v => v >= 15 && v <= 100));
    });

    it('scores Gong Zhu Pig/Sheep/Transformer, exposed selling, All-Hearts, and Grand Slam', () => {
        const gz = require('../src/games/gongzhu');
        const allHearts = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']
            .map(r => ({ suit: 'H', rank: r }));

        // Standard Pig (-100) + Sheep (+100) + Solo C10 (+50)
        const std = gz.scoreRound([
            { id: 0, name: 'A', takenCards: [{ suit: 'S', rank: 'Q' }] },
            { id: 1, name: 'B', takenCards: [{ suit: 'D', rank: 'J' }] },
            { id: 2, name: 'C', takenCards: [{ suit: 'C', rank: '10' }] },
            { id: 3, name: 'D', takenCards: [] }
        ], new Set());
        assert.equal(std[0].roundScore, -100);
        assert.equal(std[1].roundScore, 100);
        assert.equal(std[2].roundScore, 50);

        // Exposed Sheep (+200) + Exposed C10 (×4) = +800!
        const doubled = gz.scoreRound([
            { id: 0, name: 'A', takenCards: [{ suit: 'D', rank: 'J' }, { suit: 'C', rank: '10' }] },
            { id: 1, name: 'B', takenCards: [] },
            { id: 2, name: 'C', takenCards: [] },
            { id: 3, name: 'D', takenCards: [] }
        ], new Set(['DJ', 'C10']));
        assert.equal(doubled[0].roundScore, 800);

        // All-Hearts (+200, or +400 if HA exposed)
        const ah = gz.scoreRound([
            { id: 0, name: 'A', takenCards: allHearts },
            { id: 1, name: 'B', takenCards: [] },
            { id: 2, name: 'C', takenCards: [] },
            { id: 3, name: 'D', takenCards: [] }
        ], new Set(['HA']));
        assert.equal(ah[0].roundScore, 400);
        assert.equal(ah[0].special, 'allHearts');

        // Grand Slam (+1000)
        const gs = gz.scoreRound([
            { id: 0, name: 'A', takenCards: [...allHearts, { suit: 'S', rank: 'Q' }, { suit: 'D', rank: 'J' }, { suit: 'C', rank: '10' }] },
            { id: 1, name: 'B', takenCards: [] },
            { id: 2, name: 'C', takenCards: [] },
            { id: 3, name: 'D', takenCards: [] }
        ], new Set());
        assert.equal(gs[0].roundScore, 1000);
        assert.equal(gs[0].special, 'grandSlam');
    });

    it('enforces Oh Hell Hook Rule, trump winner, and exact-bid scoring', () => {
        const oh = require('../src/games/ohhell');
        assert.equal(oh.getForbiddenBid([1, 2], 5, 4), null);
        assert.equal(oh.getForbiddenBid([1, 2, 1], 5, 4), 1);
        assert.equal(oh.getForbiddenBid([2, 2, 2], 5, 4), null);

        // Trump 2 beats lead-suit Ace
        const winner = oh.getTrickWinner([
            { playerId: 0, card: { suit: 'C', rank: 'A', value: 12 } },
            { playerId: 1, card: { suit: 'H', rank: '2', value: 0 } },
            { playerId: 2, card: { suit: 'C', rank: 'K', value: 11 } },
            { playerId: 3, card: { suit: 'H', rank: '5', value: 3 } }
        ], 'H');
        assert.equal(winner, 3);

        const scored = oh.scoreRound([
            { id: 0, name: 'A', bid: 2, tricksWon: 2 },
            { id: 1, name: 'B', bid: 0, tricksWon: 0 },
            { id: 2, name: 'C', bid: 1, tricksWon: 3 },
            { id: 3, name: 'D', bid: 2, tricksWon: 1 }
        ]);
        assert.equal(scored[0].roundScore, 16);
        assert.equal(scored[1].roundScore, 10);
        assert.equal(scored[2].roundScore, -6);
        assert.equal(scored[3].roundScore, -3);
    });

    it('enforces Spades 2v2 breaking, Nil ±100, and 10-sandbag penalty', () => {
        const sp = require('../src/games/spades');
        const cantLeadSpade = sp.validatePlay(
            [{ suit: 'S', rank: 'A', value: 12 }, { suit: 'D', rank: '5', value: 3 }],
            { suit: 'S', rank: 'A' },
            [],
            false
        );
        assert.equal(cantLeadSpade.ok, false);

        // Team 0 (seats 0&2): seat 0 bids Nil (wins 0 -> +100), seat 2 bids 4 (wins 5 -> +40 +1 bag, +9 prior bags = 10 -> -100!)
        // Team 1 (seats 1&3): bid 4+4=8, win 4+4=8 -> +80
        const res = sp.scoreRound([
            { id: 0, name: 'A', bid: 0, tricksWon: 0 },
            { id: 1, name: 'B', bid: 4, tricksWon: 4 },
            { id: 2, name: 'C', bid: 4, tricksWon: 5 },
            { id: 3, name: 'D', bid: 4, tricksWon: 4 }
        ], [9, 0]);
        assert.equal(res.teamDeltas[0], 100 + 40 + 1 - 100);
        assert.equal(res.nextBags[0], 0);
        assert.equal(res.teamDeltas[1], 80);
    });

    it('validates Big Two 5-card poker hierarchy, ♦3 lead, and penalty multipliers', () => {
        const b2 = require('../src/games/bigtwo');
        const c = (suit, rank) => ({ suit, rank });

        const straight = b2.classifyCombo([c('D', '3'), c('C', '4'), c('H', '5'), c('S', '6'), c('D', '7')]);
        const flush = b2.classifyCombo([c('H', '3'), c('H', '5'), c('H', '8'), c('H', 'J'), c('H', 'K')]);
        const fullHouse = b2.classifyCombo([c('S', '7'), c('H', '7'), c('D', '7'), c('C', '4'), c('D', '4')]);
        const four = b2.classifyCombo([c('S', '9'), c('H', '9'), c('C', '9'), c('D', '9'), c('D', '3')]);
        const sf = b2.classifyCombo([c('S', '6'), c('S', '7'), c('S', '8'), c('S', '9'), c('S', '10')]);

        assert.equal(straight.type, 'straight');
        assert.equal(flush.type, 'flush');
        assert.equal(fullHouse.type, 'fullHouse');
        assert.equal(four.type, 'fourOfAKind');
        assert.equal(sf.type, 'straightFlush');
        assert.equal(b2.canBeat(straight, flush), true);
        assert.equal(b2.canBeat(flush, fullHouse), true);
        assert.equal(b2.canBeat(fullHouse, four), true);
        assert.equal(b2.canBeat(four, sf), true);
        assert.equal(b2.canBeat(flush, straight), false);

        // Must include ♦3 on opening lead
        const badOpen = b2.validatePlay([c('D', '3'), c('S', '2')], [c('S', '2')], null, true);
        assert.equal(badOpen.ok, false);
        const goodOpen = b2.validatePlay([c('D', '3'), c('S', '2')], [c('D', '3')], null, true);
        assert.equal(goodOpen.ok, true);

        // Remaining-card penalty multipliers (13 cards -> ×4 = -52)
        const scored = b2.scoreRound([
            { id: 0, name: 'W', hand: [] },
            { id: 1, name: 'L1', hand: new Array(13).fill(c('C', '3')) },
            { id: 2, name: 'L2', hand: new Array(8).fill(c('C', '4')) },
            { id: 3, name: 'L3', hand: new Array(3).fill(c('C', '5')) }
        ], 0);
        assert.equal(scored[1].roundScore, -52);
        assert.equal(scored[2].roundScore, -16);
        assert.equal(scored[3].roundScore, -3);
        assert.equal(scored[0].roundScore, 71);
    });

    it('validates Dou Dizhu 54-card deck, Airplanes, Bombs, and Rockets', () => {
        const ddz = require('../src/games/doudizhu');
        const deck = ddz.createDdzDeck();
        assert.equal(deck.length, 54);
        assert.equal(deck.some(c => c.suit === 'J' && c.rank === 'B'), true);
        assert.equal(deck.some(c => c.suit === 'J' && c.rank === 'R'), true);

        const c = (suit, rank) => ({ suit, rank });
        const triple1 = ddz.classifyCombo([c('S', '8'), c('H', '8'), c('C', '8'), c('D', '4')]);
        const straight = ddz.classifyCombo([c('S', '3'), c('H', '4'), c('C', '5'), c('D', '6'), c('S', '7')]);
        const airplane = ddz.classifyCombo([
            c('S', '5'), c('H', '5'), c('C', '5'),
            c('S', '6'), c('H', '6'), c('C', '6'),
            c('D', '3'), c('D', '9')
        ]);
        const bomb = ddz.classifyCombo([c('S', '4'), c('H', '4'), c('C', '4'), c('D', '4')]);
        const rocket = ddz.classifyCombo([c('J', 'B'), c('J', 'R')]);

        assert.equal(triple1.type, 'triple1');
        assert.equal(straight.type, 'straight');
        assert.equal(airplane.type, 'airplane1');
        assert.equal(bomb.type, 'bomb');
        assert.equal(rocket.type, 'rocket');
        assert.equal(ddz.canBeat(airplane, bomb), true);
        assert.equal(ddz.canBeat(bomb, rocket), true);
        assert.equal(ddz.canBeat(rocket, bomb), false);
    });

    it('validates Cheat 32-card deck, bluff challenge resolution, and card-counting AI', () => {
        const ch = require('../src/games/cheat');
        assert.equal(ch.createCheatDeck().length, 32);

        const bluffRes = ch.resolveChallenge({
            playerId: 0,
            claimRank: 'K',
            cards: [{ suit: 'S', rank: 'K' }, { suit: 'H', rank: '7' }]
        });
        assert.equal(bluffRes.isBluff, true);

        const truthRes = ch.resolveChallenge({
            playerId: 0,
            claimRank: 'K',
            cards: [{ suit: 'S', rank: 'K' }, { suit: 'H', rank: 'K' }]
        });
        assert.equal(truthRes.isBluff, false);

        // Mathematical proof of bluff: AI holds 3 Aces and opponent claims 2 Aces (3+2 > 4) -> MUST challenge!
        const aiMove = ch.chooseAiMove(
            [{ suit: 'S', rank: 'A' }, { suit: 'H', rank: 'A' }, { suit: 'C', rank: 'A' }],
            {
                activeClaimRank: 'A',
                lastPlay: { playerId: 1, claimRank: 'A', cards: [{ suit: 'D', rank: '7' }, { suit: 'D', rank: '8' }] },
                pendingWinSeat: null
            }
        );
        assert.equal(aiMove.action, 'challenge');
    });
});
