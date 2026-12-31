const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const GameRoom = require('../game/GameRoom');
const MultiGameRoom = require('../games/MultiGameRoom');
const { normalizeGameType } = require('../games/registry');
const gongzhuRules = require('../games/gongzhu');
const { sanitizeString } = require('../utils/validation');
const {
    createDeck,
    sortHand,
    getCardPoints,
    getCardPenaltyPoints,
    getMoonPenaltyThreshold,
    validatePassCards,
    validatePlayCard,
    getTrickWinner,
    getPassTargetIndex,
    rankPlayers
} = require('../game/rules');
const {
    createRoundMemory,
    recordPlayInMemory,
    choosePassCards,
    choosePlayCard,
    chooseMoonOption
} = require('../game/ai');

const {
    ALLOWED_EMOTES,
    ALLOWED_ITEMS,
    evaluateMoonThreat,
    detectClimaxPlay,
    sanitizeDanmaku
} = require('../game/social');
const {
    getEloTier,
    computeCosmetics,
    calculateFourPlayerElo,
    createMatchStats,
    ensurePlayerMatchStat,
    recordTrickStats,
    recordMoonBlockedStat,
    recordRoundEndStats,
    assignMatchTitles,
    getTopHighlights
} = require('../game/rivalry');
const {
    createRoundReviewLog,
    recordPlayForReview,
    attachTrickOutcomeToReview,
    buildRoundReview
} = require('../game/review');
const {
    drawChaosEvent,
    drawBountyChoices,
    getBountyById,
    evaluateBounty,
    getRoundFlagById,
    evaluateRoundFlag,
    normalizeTargetScore,
    normalizeSeriesLength,
    createSeriesState,
    recordSeriesGame,
    buildSeriesSummary,
    getTeamScores,
    rankTeamPlayers,
    shouldAiDoubleCard
} = require('../game/variants');

function logError(context, error, details = {}) {
    console.error(`[ERROR] ${context}:`, error?.message || error, details);
}

function getClientIp(socket) {
    const forwarded = socket.handshake.headers && socket.handshake.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
        return forwarded.split(',')[0].trim();
    }
    return socket.handshake.address || 'unknown';
}

function registerSocketHandlers({ io, db, rooms, config }) {
    const ipConnectionCounts = new Map();

    // Per-IP connection limit + JWT Auth Middleware
    io.use((socket, next) => {
        const ip = getClientIp(socket);
        const currentCount = ipConnectionCounts.get(ip) || 0;
        if (config.maxConnectionsPerIp > 0 && currentCount >= config.maxConnectionsPerIp) {
            return next(new Error('Too many connections from your IP'));
        }

        const token = socket.handshake.auth && socket.handshake.auth.token;
        if (!token) {
            return next(new Error('Authentication required'));
        }
        jwt.verify(token, config.jwtSecret, (err, decoded) => {
            if (err) return next(new Error('Authentication error'));
            socket.user = decoded;
            socket.clientIp = ip;
            ipConnectionCounts.set(ip, currentCount + 1);
            return next();
        });
    });

    function getRoomListSummary() {
        return Object.values(rooms)
            .filter(room => !room.isPrivate)
            .map(room => room.getSummary());
    }

    function sendRoomList(socket) {
        socket.emit('roomList', getRoomListSummary());
    }

    function broadcastLobbyRooms() {
        io.to('lobby').emit('roomList', getRoomListSummary());
    }

    function findRoomByUsername(username) {
        return Object.values(rooms).find(r => r.findSeatIndexByUsername(username) !== -1) || null;
    }

    function findRoomAndPlayerBySocket(socketId) {
        for (const room of Object.values(rooms)) {
            const player = room.findPlayerBySocketId(socketId);
            if (player) return { room, player };
        }
        return { room: null, player: null };
    }

    function cleanupRoomIfEmpty(roomId) {
        const room = rooms[roomId];
        if (room && room.isEmpty()) {
            room.clearTimers();
            delete rooms[roomId];
            return true;
        }
        return false;
    }

    async function sendUserStats(targetSocketIdOrSocket, username, isGuest = false) {
        if (isGuest) return;
        try {
            const row = await db.get(
                'SELECT username, wins, games_played, shoot_moons, busts, COALESCE(elo, 1200) AS elo FROM users WHERE username = ?',
                [username]
            );
            if (!row) return;

            const elo = Number.isFinite(Number(row.elo)) ? Number(row.elo) : 1200;
            const rankRow = await db.get(
                'SELECT COUNT(*) + 1 AS rank FROM users WHERE COALESCE(elo, 1200) > ?',
                [elo]
            );

            const payload = {
                rank: rankRow ? rankRow.rank : '-',
                wins: row.wins,
                games_played: row.games_played,
                shoot_moons: row.shoot_moons,
                busts: row.busts,
                elo,
                tier: getEloTier(elo)
            };

            if (typeof targetSocketIdOrSocket === 'string') {
                io.to(targetSocketIdOrSocket).emit('updateStats', payload);
            } else {
                targetSocketIdOrSocket.emit('updateStats', payload);
            }
        } catch (err) {
            logError('sendUserStats', err, { username });
        }
    }

    async function loadAvatarIntoSeat(room, username, isGuest = false) {
        if (isGuest) return;
        try {
            const [row, agg] = await Promise.all([
                db.get(
                    'SELECT avatar, wins, shoot_moons, COALESCE(elo, 1200) AS elo, COALESCE(equipped_card_back, \'\') AS equipped_card_back, COALESCE(equipped_avatar_frame, \'\') AS equipped_avatar_frame FROM users WHERE username = ?',
                    [username]
                ),
                db.get(
                    'SELECT COALESCE(SUM(qs_fed), 0) AS qs_fed_total, COALESCE(SUM(moon_blocked), 0) AS moon_blocked_total FROM rivalry_stats WHERE from_user = ?',
                    [username]
                ).catch(() => null)
            ]);
            if (row) {
                const seated = room.findPlayerByUsername(username);
                if (seated) {
                    const nextAvatar = row.avatar || seated.avatar;
                    const nextElo = Number.isFinite(Number(row.elo)) ? Number(row.elo) : 1200;
                    const nextCosmetics = computeCosmetics({
                        wins: row.wins,
                        shoot_moons: row.shoot_moons,
                        elo: nextElo,
                        qs_fed_total: agg?.qs_fed_total || 0,
                        moon_blocked_total: agg?.moon_blocked_total || 0,
                        equipped_card_back: row.equipped_card_back,
                        equipped_avatar_frame: row.equipped_avatar_frame
                    });
                    const changed =
                        nextAvatar !== seated.avatar ||
                        nextElo !== seated.elo ||
                        JSON.stringify(nextCosmetics) !== JSON.stringify(seated.cosmetics);

                    seated.avatar = nextAvatar;
                    seated.elo = nextElo;
                    seated.cosmetics = nextCosmetics;

                    if (changed) {
                        io.to(room.id).emit('roomState', room.getRoomState());
                        if (room.status === 'playing') {
                            io.to(room.id).emit('gameState', room.getPublicState());
                        }
                    }
                }
            }
        } catch (err) {
            logError('loadAvatarIntoSeat', err, { username, roomId: room.id });
        }
    }

    async function emitRivalryBannerIfAny(room) {
        try {
            const humans = room.players
                .filter(p => p && !p.isBot && !p.isGuest)
                .map(p => p.username);
            if (humans.length < 2) return;

            const placeholders = humans.map(() => '?').join(',');
            const row = await db.get(
                `SELECT from_user, to_user, qs_fed, hearts_fed, moon_blocked, matches_together
                 FROM rivalry_stats
                 WHERE from_user IN (${placeholders}) AND to_user IN (${placeholders})
                   AND (qs_fed > 0 OR moon_blocked > 0)
                 ORDER BY (qs_fed * 3 + moon_blocked * 4) DESC, hearts_fed DESC
                 LIMIT 1`,
                [...humans, ...humans]
            );
            if (!row || rooms[room.id] !== room || room.status !== 'playing') return;

            const textZh = row.qs_fed > 0
                ? `🔥 宿敌重逢！${row.from_user} 历史累计给 ${row.to_user} 喂过 ${row.qs_fed} 次 ♠Q${row.moon_blocked > 0 ? `，还断月 ${row.moon_blocked} 次` : ''}！`
                : `🔥 恩怨局！${row.from_user} 曾 ${row.moon_blocked} 次残忍打断 ${row.to_user} 的射月！`;
            const textEn = row.qs_fed > 0
                ? `🔥 Nemeses reunited! ${row.from_user} has fed ${row.to_user} ♠Q ${row.qs_fed}x historically!`
                : `🔥 Rivalry alert! ${row.from_user} has shattered ${row.to_user}'s Moon ${row.moon_blocked}x!`;

            io.to(room.id).emit('rivalryBanner', {
                fromUser: row.from_user,
                toUser: row.to_user,
                qsFed: row.qs_fed,
                moonBlocked: row.moon_blocked,
                textZh,
                textEn
            });
        } catch (err) {
            logError('emitRivalryBannerIfAny', err, { roomId: room.id });
        }
    }

    function scheduleAutoStart(room) {
        room.clearTimers();
        const countdownSec = config.autoStartCountdownSec;
        io.to(room.id).emit('gameStarting', { countdown: countdownSec });

        room.scheduleTimer(() => {
            if (rooms[room.id] === room && room.isFull() && room.status === 'waiting') {
                room.status = 'playing';
                room.roundNumber = 0;
                room.roundHistory = [];
                if (room.gameType && room.gameType !== 'hearts') {
                    room.startRound(multiCtx);
                } else {
                    startRound(room);
                }
            }
        }, countdownSec * 1000);
    }

    const multiCtx = {
        io,
        rooms,
        config,
        broadcastLobbyRooms,
        scheduleAutoStart
    };

    function findTwoOfClubs(room) {
        room.players.forEach((p, index) => {
            if (p && p.hand.some(c => c.suit === 'C' && c.rank === '2')) {
                room.trickStarter = index;
                room.currentTurn = index;
            }
        });
    }

    function scheduleAutoPasses(room) {
        const autoPassers = room.players.filter(p => p && (p.isBot || p.isAutoPlay) && !p.passedCards);
        autoPassers.forEach((actor, idx) => {
            const delay = Math.max(20, config.botThinkDelayMs + idx * Math.min(200, config.botThinkDelayMs));
            room.scheduleTimer(() => {
                if (rooms[room.id] !== room || room.status !== 'playing' || room.gamePhase !== 'passing') {
                    return;
                }
                if (actor.passedCards) return;
                const selected = choosePassCards(actor.hand, {
                    difficulty: room.rules.aiDifficulty,
                    jackOfDiamonds: room.rules.jackOfDiamonds
                });
                applyPassCards(room, actor, selected, null);
            }, delay);
        });

        // Timeout fallback for human players who haven't passed yet
        const pendingHumans = room.players.some(p => p && !p.isBot && !p.isAutoPlay && !p.passedCards);
        if (pendingHumans && config.passTimeoutMs > 0) {
            room.scheduleTurnTimer(() => {
                if (rooms[room.id] !== room || room.status !== 'playing' || room.gamePhase !== 'passing') {
                    return;
                }
                const latePlayers = room.players.filter(p => p && !p.passedCards);
                latePlayers.forEach(p => {
                    if (!p.isBot) p.isAutoPlay = true;
                    const selected = choosePassCards(p.hand, {
                        difficulty: room.rules.aiDifficulty,
                        jackOfDiamonds: room.rules.jackOfDiamonds
                    });
                    applyPassCards(room, p, selected, null);
                });
            }, config.passTimeoutMs);
        }
    }

    function getRoundRuleOptions(room) {
        return {
            jackOfDiamonds: Boolean(room.rules.jackOfDiamonds),
            reverseRanks: Boolean(room.chaosEvent && room.chaosEvent.id === 'reverseRanks'),
            doublePig: Boolean(room.chaosEvent && room.chaosEvent.id === 'doublePig'),
            qsDoubled: Boolean(room.doubledCards && room.doubledCards.SQ),
            jdDoubled: Boolean(room.doubledCards && room.doubledCards.DJ),
            teamMode: Boolean(room.rules.teamMode),
            exactReset: Boolean(room.rules.exactReset),
            targetScore: room.rules.targetScore
        };
    }

    function executeAiPlayForActor(room, actor) {
        if (rooms[room.id] !== room || room.status !== 'playing' || room.gamePhase !== 'playing') {
            return;
        }
        if (room.currentTurn !== actor.id || room.currentTrick.length >= 4) return;

        try {
            const opts = getRoundRuleOptions(room);
            const chosenCard = choosePlayCard({
                hand: actor.hand,
                currentTrick: room.currentTrick,
                heartsBroken: room.heartsBroken,
                tricksPlayed: room.tricksPlayed,
                playerId: actor.id,
                players: room.players,
                roundMemory: room.roundMemory,
                difficulty: room.rules.aiDifficulty,
                ...opts
            });
            applyPlayCard(room, actor, chosenCard, null);
        } catch (err) {
            logError('aiPlayCard', err, { roomId: room.id, actor: actor.name });
        }
    }

    function scheduleTurnAction(room) {
        room.clearTurnTimer();
        if (rooms[room.id] !== room || room.status !== 'playing' || room.gamePhase !== 'playing') {
            return;
        }
        if (room.currentTrick.length >= 4) return;

        const actor = room.players[room.currentTurn];
        if (!actor) return;

        if (actor.isBot || actor.isAutoPlay) {
            room.turnStartedAt = null;
            room.scheduleTimer(() => executeAiPlayForActor(room, actor), config.botThinkDelayMs);
            return;
        }

        room.turnStartedAt = Date.now();
        const effectiveTurnTimeoutMs = room.chaosEvent && room.chaosEvent.id === 'blitz'
            ? Math.min(config.turnTimeoutMs > 0 ? config.turnTimeoutMs : 8000, 8000)
            : config.turnTimeoutMs;
        if (effectiveTurnTimeoutMs > 0) {
            room.scheduleTurnTimer(() => {
                if (rooms[room.id] !== room || room.status !== 'playing' || room.gamePhase !== 'playing') {
                    return;
                }
                if (room.currentTurn !== actor.id || room.currentTrick.length >= 4) return;
                actor.isAutoPlay = true;
                io.to(room.id).emit('autoPlayNotice', {
                    playerId: actor.id,
                    username: actor.username,
                    enabled: true
                });
                executeAiPlayForActor(room, actor);
            }, effectiveTurnTimeoutMs);
        }
    }

    function scheduleMoonDecisionTimeout(room, shooter) {
        room.clearTurnTimer();
        const runAutoMoon = () => {
            if (rooms[room.id] !== room || room.gamePhase !== 'moon_decision' || room.moonShooterId !== shooter.id) {
                return;
            }
            if (!shooter.isBot) shooter.isAutoPlay = true;
            const choice = chooseMoonOption({
                players: room.players,
                shooterId: shooter.id,
                targetScore: room.rules.targetScore
            });
            applyMoonChoice(room, shooter, choice, null).catch(err => {
                logError('autoMoonChoice', err, { roomId: room.id, actor: shooter.name });
            });
        };

        if (shooter.isBot || shooter.isAutoPlay) {
            room.scheduleTimer(runAutoMoon, Math.max(config.botThinkDelayMs, 50));
        } else if (config.moonTimeoutMs > 0) {
            room.scheduleTurnTimer(runAutoMoon, config.moonTimeoutMs);
        }
    }

    function beginPlayingPhase(room) {
        if (rooms[room.id] !== room || room.status !== 'playing') return;
        room.clearTurnTimer();
        room.pendingDoubleHolders.clear();
        room.gamePhase = 'playing';
        findTwoOfClubs(room);
        scheduleTurnAction(room);
        io.to(room.id).emit('gameState', room.getPublicState());
    }

    function applyDeclareDouble(room, player, cardCode, shouldDouble, socket) {
        if (room.paused) {
            if (socket) socket.emit('error', 'Game is paused');
            return;
        }
        if (room.status !== 'playing' || room.gamePhase !== 'doubling') return;
        if (cardCode !== 'SQ' && cardCode !== 'DJ') return;

        const entry = room.pendingDoubleHolders.get(cardCode);
        if (!entry || entry.seatId !== player.id || entry.decided) return;
        entry.decided = true;

        if (shouldDouble) {
            room.doubledCards[cardCode] = { seatId: player.id, name: player.name };
            io.to(room.id).emit('cardDoubled', {
                card: cardCode,
                seatId: player.id,
                name: player.name
            });
        }

        const allDecided = Array.from(room.pendingDoubleHolders.values()).every(e => e.decided);
        if (allDecided) {
            beginPlayingPhase(room);
        } else {
            io.to(room.id).emit('gameState', room.getPublicState());
        }
    }

    function enterPostPassPhase(room) {
        if (rooms[room.id] !== room || room.status !== 'playing') return;

        // 1. Secret Bounties (2-choice personal round objective for -6 pts)
        if (room.rules.secretBounty) {
            room.bounties.clear();
            room.players.forEach(p => {
                if (!p) return;
                const choices = drawBountyChoices();
                const chosenId = (p.isBot || p.isAutoPlay) ? choices[0].id : null;
                room.bounties.set(p.id, { options: choices, chosenId });
                if (!p.isBot && p.socketId) {
                    io.to(p.socketId).emit('bountyOptions', {
                        round: room.roundNumber + 1,
                        choices
                    });
                }
            });
        }

        // 2. Open Doubling (6s window for ♠Q and optional ♦J holders)
        if (room.rules.allowDouble) {
            room.pendingDoubleHolders.clear();
            const sqHolder = room.players.find(p => p && p.hand.some(c => c.suit === 'S' && c.rank === 'Q'));
            if (sqHolder) {
                room.pendingDoubleHolders.set('SQ', { seatId: sqHolder.id, decided: false });
            }
            if (room.rules.jackOfDiamonds) {
                const jdHolder = room.players.find(p => p && p.hand.some(c => c.suit === 'D' && c.rank === 'J'));
                if (jdHolder) {
                    room.pendingDoubleHolders.set('DJ', { seatId: jdHolder.id, decided: false });
                }
            }

            if (room.pendingDoubleHolders.size > 0) {
                room.gamePhase = 'doubling';
                room.currentTurn = -1;
                const doubleMs = config.doubleTimeoutMs > 0 ? config.doubleTimeoutMs : 6000;
                room.scheduleTurnTimer(() => {
                    if (rooms[room.id] === room && room.gamePhase === 'doubling') {
                        beginPlayingPhase(room);
                    }
                }, doubleMs);

                io.to(room.id).emit('gameState', room.getPublicState());

                for (const [cardCode, info] of room.pendingDoubleHolders.entries()) {
                    const holder = room.players[info.seatId];
                    if (!holder) continue;
                    if (holder.isBot || holder.isAutoPlay) {
                        room.scheduleTimer(() => {
                            const decision = shouldAiDoubleCard(holder.hand, cardCode);
                            applyDeclareDouble(room, holder, cardCode, decision, null);
                        }, Math.max(30, Math.min(config.botThinkDelayMs, 250)));
                    } else if (holder.socketId) {
                        io.to(holder.socketId).emit('doublePrompt', {
                            card: cardCode,
                            deadline: room.turnDeadline
                        });
                    }
                }
                return;
            }
        }

        beginPlayingPhase(room);
    }

    function executePassExchange(room) {
        const incomingCards = [[], [], [], []];
        room.players.forEach((p, seatIndex) => {
            const targetIndex = getPassTargetIndex(seatIndex, room.passDirection);
            incomingCards[targetIndex].push(...p.passedCards);

            p.passedCards.forEach(passed => {
                p.hand = p.hand.filter(h => !(h.suit === passed.suit && h.rank === passed.rank));
            });
        });

        room.players.forEach((p, seatIndex) => {
            p.hand.push(...incomingCards[seatIndex]);
            sortHand(p.hand);
            p.passedCards = null;
            if (!p.isBot && p.socketId) {
                io.to(p.socketId).emit('passedCardsReceived', incomingCards[seatIndex]);
                io.to(p.socketId).emit('yourHand', p.hand);
            }
        });
    }

    function startRound(room) {
        if (!room.isFull() || room.status !== 'playing') return;

        room.clearTurnTimer();
        room.deck = createDeck();
        room.players.forEach(p => {
            p.hand = [];
            p.roundScore = 0;
            p.penaltyPoints = 0;
            p.takenCards = [];
            p.passedCards = null;
            p.isProcessingTurn = false;
        });

        room.currentTrick = [];
        room.lastTrick = null;
        room.heartsBroken = false;
        room.tricksPlayed = 0;
        room.moonShooterId = null;
        room.moonThreat = null;
        room.lastRoundMoonShooter = null;
        room.roundMemory = createRoundMemory();
        room.roundReviewLog = createRoundReviewLog();
        room.chaosEvent = null;
        room.doubledCards = { SQ: null, DJ: null };
        room.pendingDoubleHolders.clear();
        room.bounties.clear();
        room.lastTrickPenalty = 0;
        room.roundFlags.clear();
        room.roundQsTakenBy = null;
        room.roundQsFedBy = null;
        room.spectatorGuesses.clear();
        room.spectatorGuessResolved = false;

        const sortedByScore = [...room.players].filter(Boolean).sort((a, b) => a.score - b.score);
        room.roundStartLeaderId = sortedByScore.length > 0 ? sortedByScore[0].id : null;

        if (room.roundNumber === 0) {
            if (room.series && room.series.isComplete) {
                room.series = createSeriesState(room.rules.seriesLength);
            }
            room.matchStats = createMatchStats();
            room.lastRoundReview = null;
            room.readyNextSet.clear();
            emitRivalryBannerIfAny(room);
        }

        if (room.rules.chaosMode) {
            room.chaosEvent = drawChaosEvent(room._forcedChaosEventId || null);
            io.to(room.id).emit('chaosEvent', room.chaosEvent);
        }

        for (let i = 0; i < 52; i++) {
            room.players[i % 4].hand.push(room.deck[i]);
        }

        room.players.forEach(p => sortHand(p.hand));

        const passMode = room.roundNumber % 4;
        room.passDirection = passMode;

        const isBlindPass = Boolean(room.chaosEvent && room.chaosEvent.id === 'blindPass');

        // Send initial dealt hands first
        room.players.forEach(p => {
            if (!p.isBot && p.socketId) {
                io.to(p.socketId).emit('yourHand', p.hand);
            }
        });

        if (passMode === 3) {
            enterPostPassPhase(room);
        } else if (isBlindPass) {
            // Auto-pick 3 random cards for each player and exchange immediately
            room.players.forEach(p => {
                const copy = [...p.hand];
                for (let i = copy.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [copy[i], copy[j]] = [copy[j], copy[i]];
                }
                p.passedCards = copy.slice(0, 3);
            });
            executePassExchange(room);
            enterPostPassPhase(room);
        } else {
            room.gamePhase = 'passing';
            room.currentTurn = -1;
            scheduleAutoPasses(room);
            io.to(room.id).emit('gameState', room.getPublicState());
        }
    }

    function applyPlayCard(room, player, card, socket) {
        if (room.paused) {
            if (socket) socket.emit('error', 'Game is paused');
            return;
        }
        if (room.status !== 'playing' || room.gamePhase !== 'playing') {
            if (socket) socket.emit('error', 'Game is not in playing phase');
            return;
        }
        if (room.currentTrick.length >= 4) {
            if (socket) socket.emit('error', 'Trick is full');
            return;
        }
        if (player.id !== room.currentTurn) {
            if (socket) socket.emit('error', 'Not your turn');
            return;
        }
        if (player.isProcessingTurn) {
            if (socket) socket.emit('error', 'Please wait for previous action to complete');
            return;
        }

        player.isProcessingTurn = true;
        const roundOpts = getRoundRuleOptions(room);

        const validation = validatePlayCard({
            hand: player.hand,
            card,
            currentTrick: room.currentTrick,
            heartsBroken: room.heartsBroken,
            tricksPlayed: room.tricksPlayed,
            doublePig: roundOpts.doublePig
        });

        if (!validation.ok) {
            player.isProcessingTurn = false;
            if (socket) socket.emit('error', validation.error);
            return;
        }

        // Manual human play cancels auto-play
        if (socket && player.isAutoPlay) {
            player.isAutoPlay = false;
        }
        room.clearTurnTimer();

        const leadSuit = room.currentTrick.length > 0 ? room.currentTrick[0].card.suit : null;
        const playedCard = validation.card;
        const handBefore = [...player.hand];
        const currentTrickBefore = [...room.currentTrick];

        if (!player.isBot && socket && room.turnStartedAt) {
            const elapsed = Math.min(60000, Math.max(100, Date.now() - room.turnStartedAt));
            const stat = ensurePlayerMatchStat(room.matchStats, player.username);
            stat.totalTurnMs += elapsed;
            stat.turnsTaken += 1;
        }
        room.turnStartedAt = null;

        recordPlayForReview({
            reviewLog: room.roundReviewLog,
            player,
            handBefore,
            chosenCard: playedCard,
            currentTrickBefore,
            heartsBroken: room.heartsBroken,
            tricksPlayed: room.tricksPlayed,
            players: room.players,
            roundMemory: room.roundMemory,
            moonThreat: room.moonThreat,
            ...roundOpts
        });

        player.hand = player.hand.filter(
            c => !(c.suit === playedCard.suit && c.rank === playedCard.rank)
        );
        room.currentTrick.push({ playerId: player.id, card: playedCard });
        recordPlayInMemory(room.roundMemory, player.id, playedCard, leadSuit);

        const climaxType = detectClimaxPlay({
            card: playedCard,
            leadSuit,
            tricksPlayed: room.tricksPlayed,
            moonThreat: room.moonThreat
        });
        if (climaxType) {
            io.to(room.id).emit('climaxPlay', {
                type: climaxType,
                playerId: player.id,
                playerName: player.name,
                card: playedCard
            });
        }

        if (playedCard.suit === 'H' && !room.heartsBroken) {
            room.heartsBroken = true;
            io.to(room.id).emit('effect', { type: 'heartsBroken' });
        }

        if (!player.isBot && player.socketId) {
            io.to(player.socketId).emit('yourHand', player.hand);
        }

        if (room.currentTrick.length < 4) {
            room.currentTurn = (room.currentTurn + 1) % 4;
            player.isProcessingTurn = false;
            scheduleTurnAction(room);
            io.to(room.id).emit('gameState', room.getPublicState());
        } else {
            io.to(room.id).emit('gameState', room.getPublicState());
            player.isProcessingTurn = false;

            const pauseBeforeCollect = Math.max(10, Math.round(config.trickDelayMs * 0.72));
            const collectAnimMs = Math.max(10, config.trickDelayMs - pauseBeforeCollect);

            room.scheduleTimer(() => {
                if (rooms[room.id] !== room || room.status !== 'playing' || !room.isFull()) {
                    return;
                }
                if (room.currentTrick.length !== 4) return;

                const opts = getRoundRuleOptions(room);
                const trickLeadSuit = room.currentTrick[0].card.suit;
                const winnerId = getTrickWinner(room.currentTrick, trickLeadSuit, opts);
                const winner = room.players[winnerId];
                if (!winner) return;

                let netPoints = 0;
                let penaltyPoints = 0;
                let hasQS = false;
                let hasJD = false;
                const trickSnapshotWithPlayer = [];
                const trickSnapshot = room.currentTrick.map(play => {
                    netPoints += getCardPoints(play.card, opts);
                    penaltyPoints += getCardPenaltyPoints(play.card, opts);
                    if (play.card.suit === 'S' && play.card.rank === 'Q') hasQS = true;
                    if (room.rules.jackOfDiamonds && play.card.suit === 'D' && play.card.rank === 'J') hasJD = true;
                    winner.takenCards.push(play.card);
                    const p = room.players[play.playerId];
                    trickSnapshotWithPlayer.push({ player: p, card: play.card });
                    return {
                        playerId: play.playerId,
                        name: p ? p.name : `Seat ${play.playerId + 1}`,
                        card: play.card
                    };
                });

                winner.roundScore += netPoints;
                winner.penaltyPoints += penaltyPoints;
                room.tricksPlayed += 1;
                room.lastTrickPenalty = penaltyPoints;
                room.lastTrick = {
                    cards: trickSnapshot,
                    winnerId,
                    winnerName: winner.name,
                    points: netPoints
                };

                recordTrickStats({
                    matchStats: room.matchStats,
                    trickSnapshot: trickSnapshotWithPlayer,
                    winner,
                    netPoints,
                    roundNumber: room.roundNumber,
                    trickNumber: room.tricksPlayed,
                    leadSuit: trickLeadSuit
                });

                const prevThreat = room.moonThreat;
                const nextThreat = evaluateMoonThreat(room.players);
                room.moonThreat = nextThreat;
                let brokeMoonByWinner = false;
                if (prevThreat && !nextThreat && winnerId !== prevThreat.seatId && penaltyPoints > 0) {
                    brokeMoonByWinner = true;
                    const threatPlayer = room.players[prevThreat.seatId];
                    recordMoonBlockedStat(room.matchStats, winner, threatPlayer, room.roundNumber, room.tricksPlayed);
                    io.to(room.id).emit('moonBlocked', {
                        blockerId: winnerId,
                        blockerName: winner.name,
                        targetName: prevThreat.name
                    });
                }

                attachTrickOutcomeToReview(
                    room.roundReviewLog,
                    room.tricksPlayed,
                    winnerId,
                    penaltyPoints,
                    brokeMoonByWinner
                );

                io.to(room.id).emit('trickResolved', {
                    winnerId,
                    winnerName: winner.name,
                    points: netPoints,
                    hasQS,
                    hasJD
                });

                if (hasQS) {
                    room.roundQsTakenBy = winnerId;
                    const qsPlay = trickSnapshotWithPlayer.find(item => item.card.suit === 'S' && item.card.rank === 'Q');
                    if (qsPlay && qsPlay.player && qsPlay.player.id !== winnerId) {
                        room.roundQsFedBy = qsPlay.player.id;
                    }
                    io.to(room.id).emit('effect', { type: 'queenSpades' });

                    if (!room.spectatorGuessResolved) {
                        room.spectatorGuessResolved = true;
                        if (room.spectatorGuesses.size > 0) {
                            const guessWinners = [];
                            for (const entry of room.spectatorGuesses.values()) {
                                if (entry.targetSeat === winnerId) {
                                    guessWinners.push(entry.username);
                                }
                            }
                            io.to(room.id).emit('spectatorGuessResolved', {
                                victimSeat: winnerId,
                                victimName: winner.name,
                                winners: guessWinners,
                                totalGuesses: room.spectatorGuesses.size
                            });
                            if (guessWinners.length > 0) {
                                io.to(room.id).emit('danmaku', {
                                    sender: '🔮',
                                    text: `神算观战 ${guessWinners.slice(0, 3).join('、')} 猜中 ${winner.name} 吃♠Q！`,
                                    isSpectator: true,
                                    timestamp: Date.now()
                                });
                            }
                        }
                    }
                }

                room.scheduleTimer(() => {
                    if (rooms[room.id] !== room || room.status !== 'playing' || !room.isFull()) {
                        return;
                    }
                    room.currentTrick = [];
                    room.currentTurn = winnerId;

                    if (room.tricksPlayed >= 13) {
                        endRound(room);
                    } else {
                        scheduleTurnAction(room);
                        io.to(room.id).emit('gameState', room.getPublicState());
                    }
                }, collectAnimMs);
            }, pauseBeforeCollect);
        }
    }

    function handlePlayCard(socket, card) {
        let player = null;
        try {
            const found = findRoomAndPlayerBySocket(socket.id);
            const room = found.room;
            player = found.player;

            if (!room || !player) {
                return socket.emit('error', 'Player not in a room');
            }
            if (room.gameType && room.gameType !== 'hearts') {
                return room.handleAction(multiCtx, player, 'play', { card }, socket);
            }
            applyPlayCard(room, player, card, socket);
        } catch (error) {
            logError('handlePlayCard', error, { playerId: player?.id, card });
            if (player) player.isProcessingTurn = false;
            socket.emit('error', 'Failed to play card');
        }
    }

    function applyPassCards(room, player, cards, socket) {
        if (room.paused) {
            if (socket) socket.emit('error', 'Game is paused');
            return;
        }
        if (room.status !== 'playing' || room.gamePhase !== 'passing') {
            if (socket) socket.emit('error', 'Not in passing phase');
            return;
        }
        if (player.passedCards) {
            if (socket) socket.emit('error', 'You have already passed cards');
            return;
        }

        const validation = validatePassCards(player.hand, cards);
        if (!validation.ok) {
            if (socket) socket.emit('error', validation.error);
            return;
        }

        if (socket && player.isAutoPlay) {
            player.isAutoPlay = false;
        }

        player.passedCards = validation.cards;
        if (socket) socket.emit('passAccepted');

        const allPassed = room.players.every(p => p && p.passedCards && p.passedCards.length === 3);
        if (!allPassed) {
            io.to(room.id).emit('gameState', room.getPublicState());
            return;
        }

        room.clearTurnTimer();
        executePassExchange(room);
        enterPostPassPhase(room);
    }

    function handlePassCards(socket, cards) {
        let player = null;
        try {
            const found = findRoomAndPlayerBySocket(socket.id);
            const room = found.room;
            player = found.player;

            if (!room || !player) {
                return socket.emit('error', 'Player not in a room');
            }
            applyPassCards(room, player, cards, socket);
        } catch (error) {
            logError('handlePassCards', error, { playerId: player?.id });
            socket.emit('error', 'Failed to pass cards');
        }
    }

    async function applyMoonChoice(room, player, choice, socket) {
        if (room.paused) {
            if (socket) socket.emit('error', 'Game is paused');
            return;
        }
        if (choice !== 'subtract' && choice !== 'add') {
            if (socket) socket.emit('error', 'Invalid moon choice');
            return;
        }
        if (room.gamePhase !== 'moon_decision') {
            if (socket) socket.emit('error', 'Not in moon decision phase');
            return;
        }
        const moonThreshold = getMoonPenaltyThreshold(getRoundRuleOptions(room));
        if (room.moonShooterId !== player.id || player.penaltyPoints !== moonThreshold) {
            if (socket) socket.emit('error', 'You did not shoot the moon');
            return;
        }

        room.clearTurnTimer();
        room.gamePhase = 'resolving_moon';
        room.moonShooterId = null;

        // Preserve any Jack of Diamonds -10/-20 bonus separate from the penalty points
        const bonusOffset = player.roundScore - player.penaltyPoints;
        if (choice === 'subtract') {
            player.roundScore = -moonThreshold + bonusOffset;
        } else {
            player.roundScore = bonusOffset;
            room.players.forEach(p => {
                if (!p || p.id === player.id) return;
                if (room.rules.teamMode && (p.id % 2) === (player.id % 2)) {
                    return; // In 2v2 mode, do not penalize your own teammate!
                }
                p.roundScore += moonThreshold;
            });
        }

        if (!player.isBot && !player.isGuest) {
            await updateShootMoonStat(player.username);
        }
        await finalizeRound(room);
    }

    async function handleMoonChoice(socket, choice) {
        let player = null;
        try {
            const found = findRoomAndPlayerBySocket(socket.id);
            const room = found.room;
            player = found.player;

            if (!room || !player) {
                return socket.emit('error', 'Player not in a room');
            }
            await applyMoonChoice(room, player, choice, socket);
        } catch (error) {
            logError('handleMoonChoice', error, { playerId: player?.id, choice });
            socket.emit('error', 'Failed to process moon choice');
        }
    }

    function endRound(room) {
        if (!room.isFull() || room.status !== 'playing') return;

        const moonThreshold = getMoonPenaltyThreshold(getRoundRuleOptions(room));
        const shooter = room.players.find(p => p && p.penaltyPoints === moonThreshold);
        room.lastRoundMoonShooter = shooter || null;
        if (shooter) {
            shooter.shotMoonInMatch = true;
            room.gamePhase = 'moon_decision';
            room.moonShooterId = shooter.id;
            scheduleMoonDecisionTimeout(room, shooter);
            io.to(room.id).emit('gameState', room.getPublicState());
            io.to(room.id).emit('effect', { type: 'shootMoon' });
            if (!shooter.isBot && !shooter.isAutoPlay && shooter.socketId) {
                io.to(shooter.socketId).emit('shootTheMoonOption');
            }
            return;
        }

        finalizeRound(room).catch(err => logError('finalizeRound', err, { roomId: room.id }));
    }

    async function updateShootMoonStat(username) {
        if (!username) return;
        try {
            await db.run(
                'UPDATE users SET shoot_moons = shoot_moons + 1 WHERE username = ?',
                [username]
            );
        } catch (err) {
            logError('updateShootMoonStat', err, { username });
        }
    }

    async function fetchEloMap(rankedResults) {
        const usernames = rankedResults
            .filter(e => e.username && !e.player?.isBot && !e.player?.isGuest)
            .map(e => e.username);
        const eloMap = {};
        if (usernames.length === 0) return eloMap;
        try {
            const placeholders = usernames.map(() => '?').join(',');
            const rows = await db.all(
                `SELECT username, COALESCE(elo, 1200) AS elo FROM users WHERE username IN (${placeholders})`,
                usernames
            );
            rows.forEach(r => {
                eloMap[r.username] = Number.isFinite(Number(r.elo)) ? Number(r.elo) : 1200;
            });
        } catch (err) {
            logError('fetchEloMap', err);
        }
        return eloMap;
    }

    async function persistMatchResults(rankedResults, eloCalc, matchStats) {
        for (const entry of rankedResults) {
            if (!entry.username || entry.player?.isBot || entry.player?.isGuest) continue;
            const eloChange = eloCalc && eloCalc.applied && eloCalc.changes[entry.username]
                ? eloCalc.changes[entry.username]
                : null;
            try {
                if (eloChange) {
                    await db.run(
                        'UPDATE users SET games_played = games_played + 1, wins = wins + ?, busts = busts + ?, elo = ? WHERE username = ?',
                        [entry.isWinner ? 1 : 0, entry.isBust ? 1 : 0, eloChange.after, entry.username]
                    );
                } else {
                    await db.run(
                        'UPDATE users SET games_played = games_played + 1, wins = wins + ?, busts = busts + ? WHERE username = ?',
                        [entry.isWinner ? 1 : 0, entry.isBust ? 1 : 0, entry.username]
                    );
                }
                await db.run(
                    'INSERT INTO match_history (username, score, rank, shot_moon, elo_change) VALUES (?, ?, ?, ?, ?)',
                    [entry.username, entry.score, entry.rank, entry.shotMoon ? 1 : 0, eloChange ? eloChange.delta : 0]
                );
            } catch (err) {
                logError('persistMatchResults', err, { username: entry.username });
            }
        }

        // Persist friend rivalry stats only when >=2 registered humans played together
        const registeredHumans = rankedResults
            .filter(e => e.username && !e.player?.isBot && !e.player?.isGuest)
            .map(e => e.username);
        if (registeredHumans.length < 2) return;

        const pairMap = new Map();
        const ensurePair = (fromUser, toUser) => {
            const key = `${fromUser}\u0000${toUser}`;
            if (!pairMap.has(key)) {
                pairMap.set(key, { fromUser, toUser, qsFed: 0, heartsFed: 0, moonBlocked: 0, matchesTogether: 0 });
            }
            return pairMap.get(key);
        };

        for (let i = 0; i < registeredHumans.length; i++) {
            for (let j = 0; j < registeredHumans.length; j++) {
                if (i === j) continue;
                ensurePair(registeredHumans[i], registeredHumans[j]).matchesTogether = 1;
            }
        }

        const deltas = (matchStats && Array.isArray(matchStats.rivalryDeltas)) ? matchStats.rivalryDeltas : [];
        deltas.forEach(d => {
            if (!d.fromUser || !d.toUser || d.fromUser === d.toUser) return;
            const pair = ensurePair(d.fromUser, d.toUser);
            pair.qsFed += d.qsFed || 0;
            pair.heartsFed += d.heartsFed || 0;
            pair.moonBlocked += d.moonBlocked || 0;
        });

        for (const p of pairMap.values()) {
            try {
                await db.run(
                    `INSERT INTO rivalry_stats (from_user, to_user, qs_fed, hearts_fed, moon_blocked, matches_together, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                     ON CONFLICT(from_user, to_user) DO UPDATE SET
                        qs_fed = qs_fed + excluded.qs_fed,
                        hearts_fed = hearts_fed + excluded.hearts_fed,
                        moon_blocked = moon_blocked + excluded.moon_blocked,
                        matches_together = matches_together + excluded.matches_together,
                        updated_at = CURRENT_TIMESTAMP`,
                    [p.fromUser, p.toUser, p.qsFed, p.heartsFed, p.moonBlocked, p.matchesTogether]
                );
            } catch (err) {
                logError('persistRivalryStats', err, { fromUser: p.fromUser, toUser: p.toUser });
            }
        }
    }

    async function finalizeRound(room) {
        if (!room.isFull() || room.status !== 'playing') return;

        room.clearTurnTimer();
        recordRoundEndStats(room.matchStats, room.players, room.lastRoundMoonShooter, room.roundNumber);
        room.lastRoundReview = buildRoundReview(room.roundReviewLog, room.players, room.roundNumber);
        io.to(room.id).emit('roundReview', room.lastRoundReview);

        // Phase 3: Evaluate Secret Bounties (-6 pts reward on completion)
        if (room.rules.secretBounty && room.bounties.size > 0) {
            const bountyResults = [];
            room.players.forEach(p => {
                if (!p) return;
                const slot = room.bounties.get(p.id);
                if (!slot) return;
                const chosenId = slot.chosenId || (slot.options[0] && slot.options[0].id);
                const bountyDef = getBountyById(chosenId);
                if (!bountyDef) return;
                const succeeded = evaluateBounty(chosenId, {
                    player: p,
                    players: room.players,
                    roundStartLeaderId: room.roundStartLeaderId,
                    lastTrickWinnerId: room.lastTrick ? room.lastTrick.winnerId : null,
                    lastTrickPenalty: room.lastTrickPenalty || 0,
                    moonShot: Boolean(room.lastRoundMoonShooter)
                });
                if (succeeded) {
                    p.roundScore += bountyDef.reward; // -6 pts
                }
                bountyResults.push({
                    playerId: p.id,
                    name: p.name,
                    bountyId: bountyDef.id,
                    icon: bountyDef.icon,
                    nameZh: bountyDef.nameZh,
                    nameEn: bountyDef.nameEn,
                    succeeded,
                    reward: succeeded ? bountyDef.reward : 0
                });
            });
            io.to(room.id).emit('bountyResults', {
                round: room.roundNumber + 1,
                results: bountyResults
            });
        }

        // Evaluate Pre-Round Trash-Talk Flags (Prophecy vs Backfire)
        if (room.roundFlags.size > 0) {
            const flagResults = [];
            for (const entry of room.roundFlags.values()) {
                const p = room.players[entry.seatId];
                if (!p) continue;
                const succeeded = evaluateRoundFlag(entry.flagId, {
                    player: p,
                    moonShooter: room.lastRoundMoonShooter,
                    roundQsTakenBy: room.roundQsTakenBy,
                    roundQsFedBy: room.roundQsFedBy
                });
                const pStat = ensurePlayerMatchStat(room.matchStats, p.username);
                if (succeeded) {
                    pStat.prophecyHits += 1;
                    room.matchStats.highlights.push({
                        priority: 125,
                        textZh: `🔮 神预言：第 ${room.roundNumber + 1} 轮 ${p.name} 赛前立下「${entry.nameZh}」，居然真做到了！`,
                        textEn: `🔮 Prophecy! R${room.roundNumber + 1} ${p.name} called "${entry.nameEn}" and nailed it!`
                    });
                } else {
                    pStat.backfires += 1;
                    room.matchStats.highlights.push({
                        priority: 115,
                        textZh: `🤡 光速打脸：第 ${room.roundNumber + 1} 轮 ${p.name} 喊着「${entry.nameZh}」，结果惨遭翻车！`,
                        textEn: `🤡 Backfired! R${room.roundNumber + 1} ${p.name} boasted "${entry.nameEn}" and crashed!`
                    });
                }
                flagResults.push({
                    seatId: p.id,
                    username: p.username,
                    name: p.name,
                    flagId: entry.flagId,
                    icon: entry.icon,
                    nameZh: entry.nameZh,
                    nameEn: entry.nameEn,
                    succeeded
                });
            }
            io.to(room.id).emit('flagResults', {
                round: room.roundNumber + 1,
                results: flagResults
            });
        }

        // Apply round scores
        room.players.forEach(p => {
            p.score += p.roundScore;
        });

        // Phase 3: Exact Target Reset (hitting targetScore exactly resets to half!)
        if (room.rules.exactReset && room.rules.targetScore >= 30) {
            const halfTarget = Math.floor(room.rules.targetScore / 2);
            if (room.rules.teamMode) {
                const { totals } = getTeamScores(room.players);
                [0, 1].forEach(tid => {
                    if (totals[tid] === room.rules.targetScore) {
                        const members = room.players.filter((p, idx) => p && (idx % 2) === tid);
                        if (members.length === 2) {
                            const splitA = Math.floor(halfTarget / 2);
                            const splitB = halfTarget - splitA;
                            members[0].score = splitA;
                            members[1].score = splitB;
                            io.to(room.id).emit('scoreReset', {
                                teamId: tid,
                                name: tid === 0 ? 'Blue Team' : 'Gold Team',
                                newScore: halfTarget
                            });
                        }
                    }
                });
            } else {
                room.players.forEach(p => {
                    if (p.score === room.rules.targetScore) {
                        p.score = halfTarget;
                        io.to(room.id).emit('scoreReset', {
                            playerId: p.id,
                            name: p.name,
                            newScore: halfTarget
                        });
                    }
                });
            }
        }

        let gameOver = room.rules.targetScore === 1;
        if (!gameOver) {
            if (room.rules.teamMode) {
                const { totals } = getTeamScores(room.players);
                if (totals[0] >= room.rules.targetScore || totals[1] >= room.rules.targetScore) {
                    gameOver = true;
                }
            } else {
                room.players.forEach(p => {
                    if (p.score >= room.rules.targetScore) gameOver = true;
                });
            }
        }

        room.roundHistory.push({
            round: room.roundNumber + 1,
            scores: room.players.map(p => ({
                name: p.name,
                username: p.username,
                roundScore: p.roundScore,
                totalScore: p.score
            }))
        });

        if (gameOver) {
            room.gamePhase = 'finished';

            const rankedResults = room.rules.teamMode
                ? rankTeamPlayers(room.players, room.rules.targetScore)
                : rankPlayers(room.players, room.rules.targetScore);
            const eloMap = await fetchEloMap(rankedResults);
            const eloCalc = calculateFourPlayerElo(rankedResults, eloMap, {
                aiDifficulty: room.rules.aiDifficulty
            });
            const titles = assignMatchTitles(rankedResults, room.matchStats);
            const highlights = getTopHighlights(room.matchStats, 3);

            const publicResults = rankedResults.map(entry => {
                const change = eloCalc.applied ? eloCalc.changes[entry.username] : null;
                const baseElo = entry.player?.isBot
                    ? (room.rules.aiDifficulty === 'casual' ? 1050 : 1250)
                    : (eloMap[entry.username] ?? entry.player?.elo ?? 1200);
                const eloAfter = change ? change.after : baseElo;
                const pStat = room.matchStats.byUsername[entry.username] || {};
                return {
                    name: entry.name,
                    username: entry.username,
                    score: entry.score,
                    individualScore: entry.individualScore,
                    teamId: typeof entry.teamId === 'number' ? entry.teamId : null,
                    rank: entry.rank,
                    isWinner: entry.isWinner,
                    isBot: Boolean(entry.player?.isBot),
                    eloBefore: change ? change.before : baseElo,
                    eloAfter,
                    eloDelta: change ? change.delta : 0,
                    tier: getEloTier(eloAfter),
                    title: titles[entry.username] || null,
                    prophecyHits: pStat.prophecyHits || 0,
                    backfires: pStat.backfires || 0
                };
            });

            if (room.rules.seriesLength > 1) {
                recordSeriesGame(room.series, publicResults, room.matchStats);
            }
            const seriesSummary = buildSeriesSummary(room.series);

            await persistMatchResults(rankedResults, eloCalc, room.matchStats);

            // Refresh seated humans' ELO & cosmetics for next match
            for (const p of room.players) {
                if (p && !p.isBot && !p.isGuest) {
                    const change = eloCalc.applied ? eloCalc.changes[p.username] : null;
                    if (change) p.elo = change.after;
                    loadAvatarIntoSeat(room, p.username, false);
                }
            }

            io.to(room.id).emit('gameState', room.getPublicState());
            io.to(room.id).emit('gameOver', publicResults);
            io.to(room.id).emit('matchSummary', {
                roomName: room.name,
                results: publicResults,
                highlights,
                eloApplied: eloCalc.applied,
                lastRoundReview: room.lastRoundReview,
                series: seriesSummary
            });

            for (const p of room.players) {
                if (p && !p.isBot && !p.isGuest && p.connected && p.socketId) {
                    sendUserStats(p.socketId, p.username, false);
                }
            }

            room.shuffleSeatsForNextGame();
            room.status = 'waiting';
            room.gamePhase = 'waiting';
            room.currentTrick = [];
            room.lastTrick = null;
            room.currentTurn = -1;
            room.tricksPlayed = 0;
            room.roundHistory = [];

            io.to(room.id).emit('roomState', room.getRoomState());
            broadcastLobbyRooms();

            room.scheduleTimer(() => {
                if (rooms[room.id] === room && room.isFull() && room.status === 'waiting') {
                    scheduleAutoStart(room);
                }
            }, config.gameOverRestartDelayMs);
        } else {
            room.roundNumber += 1;
            room.gamePhase = 'waiting_next_round';
            io.to(room.id).emit('gameState', room.getPublicState());

            room.scheduleTimer(() => {
                if (rooms[room.id] === room && room.status === 'playing' && room.isFull()) {
                    startRound(room);
                }
            }, config.nextRoundDelayMs);
        }
    }

    function leaveCurrentRoom(socket, roomId) {
        const username = socket.user.username;
        const room = roomId ? rooms[roomId] : findRoomByUsername(username);
        if (room) {
            const seatIndex = room.findSeatIndexByUsername(username);
            if (seatIndex !== -1) {
                const wasPlaying = room.status === 'playing';
                room.removePlayerByUsername(username);

                if (wasPlaying) {
                    room.resetGameState();
                    io.to(room.id).emit('reset', `${username} left the game. Returning to waiting state.`);
                } else {
                    room.clearTimers();
                }
            }

            if (!cleanupRoomIfEmpty(room.id)) {
                io.to(room.id).emit('roomState', room.getRoomState());
            }
            socket.leave(room.id);
        }

        socket.join('lobby');
        sendRoomList(socket);
        broadcastLobbyRooms();
    }

    io.on('connection', (socket) => {
        const username = socket.user.username;
        const isGuest = Boolean(socket.user.isGuest);
        console.log('User connected:', username);

        socket.join('lobby');
        sendRoomList(socket);
        sendUserStats(socket, username, isGuest);

        const activeRoom = findRoomByUsername(username);
        if (activeRoom && activeRoom.status === 'playing') {
            socket.emit('activeRoom', { roomId: activeRoom.id, roomName: activeRoom.name });
        }

        socket.on('createRoom', (payload) => {
            try {
                if (Object.keys(rooms).length >= config.maxRooms) {
                    return socket.emit('error', 'Server room limit reached, please try again later');
                }

                const isObj = payload && typeof payload === 'object';
                const rawName = isObj ? payload.name : payload;
                const cleanRoomName = sanitizeString(rawName, config.roomNameMaxLength) || `${username}'s Room`;
                const gameType = normalizeGameType(isObj ? payload.gameType : 'hearts');
                const password = isObj ? sanitizeString(payload.password, config.roomPasswordMaxLength) : '';
                const isPrivate = isObj ? Boolean(payload.isPrivate) : false;
                const targetScore = normalizeTargetScore(isObj ? payload.targetScore : config.targetScore, config.targetScore);
                const seriesLength = normalizeSeriesLength(isObj ? payload.seriesLength : 1);
                const jackOfDiamonds = isObj ? Boolean(payload.jackOfDiamonds) : false;
                const aiDifficulty = isObj && payload.aiDifficulty === 'casual' ? 'casual' : 'expert';
                const exactReset = isObj ? Boolean(payload.exactReset) : false;
                const allowDouble = isObj ? Boolean(payload.allowDouble) : false;
                const secretBounty = isObj ? Boolean(payload.secretBounty) : false;
                const chaosMode = isObj ? Boolean(payload.chaosMode) : false;
                const teamMode = isObj ? Boolean(payload.teamMode) : false;

                const existingHosted = Object.values(rooms).find(r => r.hostId === username);
                if (existingHosted) {
                    return socket.emit('error', 'You already have an active room');
                }

                const existingSeated = findRoomByUsername(username);
                if (existingSeated) {
                    return socket.emit('error', 'You are already in a room');
                }

                const roomId = `room_${crypto.randomUUID().slice(0, 8)}`;
                const room = gameType !== 'hearts'
                    ? new MultiGameRoom(roomId, cleanRoomName, username, {
                        gameType,
                        password,
                        isPrivate,
                        targetScore: isObj ? payload.targetScore : undefined,
                        aiDifficulty
                    })
                    : new GameRoom(roomId, cleanRoomName, username, {
                        password,
                        isPrivate,
                        targetScore,
                        seriesLength,
                        jackOfDiamonds,
                        aiDifficulty,
                        exactReset,
                        allowDouble,
                        secretBounty,
                        chaosMode,
                        teamMode
                    });
                rooms[roomId] = room;
                broadcastLobbyRooms();
                socket.emit('roomCreated', roomId);
            } catch (error) {
                logError('createRoom', error, { username });
                socket.emit('error', 'Failed to create room');
            }
        });

        socket.on('joinRoom', (payload) => {
            try {
                const isObj = payload && typeof payload === 'object';
                const roomId = isObj ? payload.roomId : payload;
                const suppliedPassword = isObj && typeof payload.password === 'string' ? payload.password.trim() : '';

                if (typeof roomId !== 'string' || !roomId.startsWith('room_')) {
                    return socket.emit('error', 'Invalid room ID');
                }

                const room = rooms[roomId];
                if (!room) {
                    return socket.emit('error', 'Room not found');
                }

                const alreadySeated = room.findPlayerByUsername(username);
                if (room.password && !alreadySeated && room.hostId !== username) {
                    if (!suppliedPassword) {
                        return socket.emit('passwordRequired', { roomId: room.id, roomName: room.name });
                    }
                    if (suppliedPassword !== room.password) {
                        return socket.emit('error', 'Incorrect room password');
                    }
                }

                const otherRoom = findRoomByUsername(username);
                if (otherRoom && otherRoom.id !== room.id) {
                    if (otherRoom.status === 'playing') {
                        return socket.emit('error', 'You are already in an active game');
                    }
                    otherRoom.removePlayerByUsername(username);
                    otherRoom.clearTimers();
                    socket.leave(otherRoom.id);
                    if (!cleanupRoomIfEmpty(otherRoom.id)) {
                        io.to(otherRoom.id).emit('roomState', otherRoom.getRoomState());
                    }
                }

                socket.leave('lobby');
                socket.join(roomId);

                let player = alreadySeated;
                if (!player) {
                    if (room.status === 'waiting') {
                        player = room.seatPlayerRandomly(socket.id, username, null);
                        if (player) player.isGuest = isGuest;
                    }
                } else {
                    player.socketId = socket.id;
                    player.connected = true;
                    room.clearAbandonedTimer();
                }

                if (player) {
                    loadAvatarIntoSeat(room, username, isGuest);
                }

                io.to(roomId).emit('roomState', room.getRoomState());
                broadcastLobbyRooms();

                if (room.status === 'playing') {
                    socket.emit('gameState', room.getPublicState());
                    if (player) {
                        socket.emit('yourHand', player.hand);
                        if (room.gameType === 'hearts') {
                            if (room.gamePhase === 'moon_decision' && room.moonShooterId === player.id) {
                                socket.emit('shootTheMoonOption');
                            }
                            if (room.rules.secretBounty && room.bounties.has(player.id)) {
                                const slot = room.bounties.get(player.id);
                                if (slot.chosenId) {
                                    socket.emit('bountyChosen', getBountyById(slot.chosenId));
                                } else {
                                    socket.emit('bountyOptions', { round: room.roundNumber + 1, choices: slot.options });
                                }
                            }
                            if (room.gamePhase === 'doubling') {
                                for (const [cardCode, info] of room.pendingDoubleHolders.entries()) {
                                    if (info.seatId === player.id && !info.decided) {
                                        socket.emit('doublePrompt', { card: cardCode, deadline: room.turnDeadline });
                                    }
                                }
                            }
                        } else if (room.gameType === 'gongzhu' && room.gamePhase === 'selling' && !player.hasSold) {
                            const avail = gongzhuRules.getSellableInHand(player.hand);
                            if (avail.length > 0) {
                                socket.emit('modePrompt', {
                                    gameType: 'gongzhu',
                                    type: 'sell',
                                    options: avail.map(code => gongzhuRules.SELLABLE_CARDS[code])
                                });
                            }
                        }
                    }
                } else if (room.isFull() && room.status === 'waiting') {
                    scheduleAutoStart(room);
                }
            } catch (error) {
                logError('joinRoom', error, { username });
                socket.emit('error', 'Failed to join room');
            }
        });

        socket.on('kickPlayer', ({ roomId, username: targetUsername } = {}) => {
            try {
                const room = rooms[roomId];
                if (!room) return socket.emit('error', 'Room not found');
                if (room.hostId !== username) return socket.emit('error', 'Only host can kick players');
                if (room.status !== 'waiting') return socket.emit('error', 'Cannot kick players during a game');
                if (!targetUsername || targetUsername === username) {
                    return socket.emit('error', 'Invalid target player');
                }

                const target = room.findPlayerByUsername(targetUsername);
                if (!target) return socket.emit('error', 'Player not found in room');

                room.removePlayerByUsername(targetUsername);
                room.clearTimers();

                if (!target.isBot && target.socketId) {
                    const targetSocket = io.sockets.sockets.get(target.socketId);
                    if (targetSocket) {
                        targetSocket.leave(roomId);
                        targetSocket.join('lobby');
                        targetSocket.emit('kicked', { roomName: room.name });
                        sendRoomList(targetSocket);
                    }
                }

                io.to(roomId).emit('roomState', room.getRoomState());
                broadcastLobbyRooms();
            } catch (error) {
                logError('kickPlayer', error, { username, roomId, targetUsername });
                socket.emit('error', 'Failed to kick player');
            }
        });

        socket.on('toggleAutoPlay', (enabled) => {
            try {
                const { room, player } = findRoomAndPlayerBySocket(socket.id);
                if (!room || !player || room.status !== 'playing') return;
                if (room.paused) {
                    socket.emit('error', 'Game is paused');
                    return;
                }

                player.isAutoPlay = Boolean(enabled);
                io.to(room.id).emit('autoPlayNotice', {
                    playerId: player.id,
                    username: player.username,
                    enabled: player.isAutoPlay
                });
                io.to(room.id).emit('gameState', room.getPublicState());

                if (room.gameType && room.gameType !== 'hearts') {
                    room.onToggleAutoPlay(multiCtx, player);
                    return;
                }

                if (player.isAutoPlay) {
                    if (room.gamePhase === 'passing' && !player.passedCards) {
                        scheduleAutoPasses(room);
                    } else if (room.gamePhase === 'playing' && room.currentTurn === player.id) {
                        scheduleTurnAction(room);
                    } else if (room.gamePhase === 'moon_decision' && room.moonShooterId === player.id) {
                        scheduleMoonDecisionTimeout(room, player);
                    }
                } else {
                    if (room.gamePhase === 'playing' && room.currentTurn === player.id) {
                        scheduleTurnAction(room);
                        io.to(room.id).emit('gameState', room.getPublicState());
                    }
                }
            } catch (error) {
                logError('toggleAutoPlay', error, { username });
            }
        });

        socket.on('togglePause', () => {
            try {
                const { room, player } = findRoomAndPlayerBySocket(socket.id);
                if (!room || !player) {
                    return socket.emit('error', 'Only seated players can pause the game');
                }
                if (room.status !== 'playing') {
                    return socket.emit('error', 'Game has not started yet');
                }

                if (room.paused) {
                    if (room.resume()) {
                        io.to(room.id).emit('pauseChanged', { paused: false, by: player.name });
                        io.to(room.id).emit('gameState', room.getPublicState());
                    }
                } else {
                    if (room.pause(player.name)) {
                        io.to(room.id).emit('pauseChanged', { paused: true, by: player.name });
                        io.to(room.id).emit('gameState', room.getPublicState());
                    } else {
                        socket.emit('error', 'Cannot pause right now');
                    }
                }
            } catch (error) {
                logError('togglePause', error, { username });
                socket.emit('error', 'Failed to toggle pause');
            }
        });

        socket.on('addBot', (roomId) => {
            try {
                const room = rooms[roomId];
                if (!room) return socket.emit('error', 'Room not found');
                if (room.hostId !== username) return socket.emit('error', 'Only host can manage AI bots');
                if (room.status !== 'waiting') return socket.emit('error', 'Cannot add bots during a game');
                if (room.isFull()) return socket.emit('error', 'Room is already full');

                room.addBot();
                io.to(roomId).emit('roomState', room.getRoomState());
                broadcastLobbyRooms();

                if (room.isFull()) {
                    scheduleAutoStart(room);
                }
            } catch (error) {
                logError('addBot', error, { username, roomId });
                socket.emit('error', 'Failed to add AI bot');
            }
        });

        socket.on('fillBots', (roomId) => {
            try {
                const room = rooms[roomId];
                if (!room) return socket.emit('error', 'Room not found');
                if (room.hostId !== username) return socket.emit('error', 'Only host can manage AI bots');
                if (room.status !== 'waiting') return socket.emit('error', 'Cannot add bots during a game');
                if (room.isFull()) return socket.emit('error', 'Room is already full');

                while (!room.isFull()) {
                    room.addBot();
                }
                io.to(roomId).emit('roomState', room.getRoomState());
                broadcastLobbyRooms();
                scheduleAutoStart(room);
            } catch (error) {
                logError('fillBots', error, { username, roomId });
                socket.emit('error', 'Failed to fill AI bots');
            }
        });

        socket.on('removeBot', (roomId) => {
            try {
                const room = rooms[roomId];
                if (!room) return socket.emit('error', 'Room not found');
                if (room.hostId !== username) return socket.emit('error', 'Only host can manage AI bots');
                if (room.status !== 'waiting') return socket.emit('error', 'Cannot remove bots during a game');

                const removed = room.removeBot();
                if (!removed) return socket.emit('error', 'No AI bots in this room');

                room.clearTimers();
                io.to(roomId).emit('roomState', room.getRoomState());
                broadcastLobbyRooms();
            } catch (error) {
                logError('removeBot', error, { username, roomId });
                socket.emit('error', 'Failed to remove AI bot');
            }
        });

        socket.on('sendEmote', (emote) => {
            try {
                if (typeof emote !== 'string' || !ALLOWED_EMOTES.has(emote)) return;
                const now = Date.now();
                if (socket.lastEmoteAt && now - socket.lastEmoteAt < 2000) return;
                socket.lastEmoteAt = now;

                const { room, player } = findRoomAndPlayerBySocket(socket.id);
                if (!room || !player) return;

                io.to(room.id).emit('playerEmote', {
                    playerId: player.id,
                    username: player.username,
                    emote
                });
            } catch (error) {
                logError('sendEmote', error, { username });
            }
        });

        socket.on('throwItem', ({ targetSeat, item } = {}) => {
            try {
                if (typeof item !== 'string' || !ALLOWED_ITEMS.has(item)) return;
                const seatNum = Number(targetSeat);
                if (!Number.isInteger(seatNum) || seatNum < 0 || seatNum > 3) return;

                const now = Date.now();
                if (socket.lastThrowAt && now - socket.lastThrowAt < 2500) return;

                const { room, player } = findRoomAndPlayerBySocket(socket.id);
                if (!room || !player) return;
                if (seatNum === player.id || !room.players[seatNum]) return;

                socket.lastThrowAt = now;
                io.to(room.id).emit('itemThrown', {
                    fromSeat: player.id,
                    fromName: player.name,
                    targetSeat: seatNum,
                    targetName: room.players[seatNum].name,
                    item
                });
            } catch (error) {
                logError('throwItem', error, { username, targetSeat, item });
            }
        });

        socket.on('sendDanmaku', (rawText) => {
            try {
                const cleanText = sanitizeDanmaku(rawText, 24);
                if (!cleanText) return;

                const now = Date.now();
                if (socket.lastDanmakuAt && now - socket.lastDanmakuAt < 2000) return;

                const activeRoomId = Array.from(socket.rooms).find(r => typeof r === 'string' && r.startsWith('room_'));
                if (!activeRoomId || !rooms[activeRoomId]) return;

                const room = rooms[activeRoomId];
                const seated = room.findPlayerBySocketId(socket.id);
                socket.lastDanmakuAt = now;

                io.to(room.id).emit('danmaku', {
                    sender: seated ? seated.name : username,
                    text: cleanText,
                    isSpectator: !seated
                });
            } catch (error) {
                logError('sendDanmaku', error, { username });
            }
        });

        socket.on('leaveRoom', (roomId) => {
            try {
                leaveCurrentRoom(socket, roomId);
            } catch (error) {
                logError('leaveRoom', error, { username, roomId });
                socket.emit('error', 'Failed to leave room');
            }
        });

        socket.on('startGame', (roomId) => {
            try {
                const room = rooms[roomId];
                if (!room) return socket.emit('error', 'Room not found');
                if (room.hostId !== username) return socket.emit('error', 'Only host can start game');
                if (room.status === 'playing') return socket.emit('error', 'Game already in progress');
                if (!room.isFull()) return socket.emit('error', 'Room not full');

                room.clearTimers();
                room.status = 'playing';
                room.roundNumber = 0;
                room.roundHistory = [];
                if (room.gameType && room.gameType !== 'hearts') {
                    room.startRound(multiCtx);
                } else {
                    startRound(room);
                }
            } catch (error) {
                logError('startGame', error, { username, roomId });
                socket.emit('error', 'Failed to start game');
            }
        });

        socket.on('readyNextGame', () => {
            try {
                const { room, player } = findRoomAndPlayerBySocket(socket.id);
                if (!room || !player) return;
                if (room.status !== 'waiting' || !room.isFull()) return;

                room.readyNextSet.add(player.username);
                const humans = room.players.filter(p => p && !p.isBot && p.connected);
                const allHumansReady = humans.length > 0 && humans.every(h => room.readyNextSet.has(h.username));

                io.to(room.id).emit('readyNextUpdate', {
                    readyUsers: Array.from(room.readyNextSet),
                    readyCount: room.readyNextSet.size + room.botCount(),
                    totalPlayers: room.maxPlayers || 4,
                    humanReady: room.readyNextSet.size,
                    totalHumans: humans.length
                });

                if (allHumansReady) {
                    room.readyNextSet.clear();
                    scheduleAutoStart(room);
                }
            } catch (error) {
                logError('readyNextGame', error, { username });
            }
        });

        socket.on('swapSeat', (targetSeat) => {
            try {
                const { room, player } = findRoomAndPlayerBySocket(socket.id);
                if (!room || !player) return;
                if (room.status !== 'waiting') return socket.emit('error', 'Cannot swap seats during a game');
                if (room.swapSeat(player.username, targetSeat)) {
                    io.to(room.id).emit('roomState', room.getRoomState());
                }
            } catch (error) {
                logError('swapSeat', error, { username, targetSeat });
            }
        });

        socket.on('declareDouble', ({ card, double } = {}) => {
            try {
                const { room, player } = findRoomAndPlayerBySocket(socket.id);
                if (!room || !player || room.gameType !== 'hearts') return;
                applyDeclareDouble(room, player, card, Boolean(double), socket);
            } catch (error) {
                logError('declareDouble', error, { username, card });
            }
        });

        socket.on('chooseBounty', (bountyId) => {
            try {
                const { room, player } = findRoomAndPlayerBySocket(socket.id);
                if (!room || !player || room.gameType !== 'hearts' || room.status !== 'playing' || !room.rules.secretBounty) return;
                const slot = room.bounties.get(player.id);
                if (!slot || slot.chosenId) return;
                const valid = slot.options.find(b => b.id === bountyId);
                if (!valid) return;
                slot.chosenId = valid.id;
                socket.emit('bountyChosen', valid);
            } catch (error) {
                logError('chooseBounty', error, { username, bountyId });
            }
        });

        socket.on('updateRules', ({ roomId, rules } = {}) => {
            try {
                const room = roomId ? rooms[roomId] : findRoomByUsername(username);
                if (!room) return socket.emit('error', 'Room not found');
                if (room.hostId !== username) return socket.emit('error', 'Only host can update room rules');
                if (room.status !== 'waiting') return socket.emit('error', 'Cannot change rules during an active game');
                if (room.updateRules(rules)) {
                    io.to(room.id).emit('roomState', room.getRoomState());
                    io.to(room.id).emit('rulesUpdated', { by: username, rules: room.rules });
                    broadcastLobbyRooms();
                }
            } catch (error) {
                logError('updateRules', error, { username, roomId });
                socket.emit('error', 'Failed to update room rules');
            }
        });

        socket.on('declareFlag', (flagId) => {
            try {
                const { room, player } = findRoomAndPlayerBySocket(socket.id);
                if (!room || !player || room.gameType !== 'hearts' || room.status !== 'playing') return;
                if (room.gamePhase !== 'playing' && room.gamePhase !== 'doubling') return;
                if (room.tricksPlayed >= 2) {
                    return socket.emit('error', 'Too late to declare a flag this round');
                }
                if (room.roundFlags.has(player.id)) return;
                const flagDef = getRoundFlagById(flagId);
                if (!flagDef) return socket.emit('error', 'Invalid flag option');

                const entry = {
                    seatId: player.id,
                    username: player.username,
                    name: player.name,
                    flagId: flagDef.id,
                    icon: flagDef.icon,
                    nameZh: flagDef.nameZh,
                    nameEn: flagDef.nameEn
                };
                room.roundFlags.set(player.id, entry);
                io.to(room.id).emit('flagDeclared', entry);
                io.to(room.id).emit('gameState', room.getPublicState());
            } catch (error) {
                logError('declareFlag', error, { username, flagId });
            }
        });

        socket.on('spectatorGuessQs', ({ roomId, targetSeat } = {}) => {
            try {
                const targetRoomId = typeof roomId === 'string' && rooms[roomId]
                    ? roomId
                    : Array.from(socket.rooms).find(r => r.startsWith('room_') && rooms[r]);
                const room = targetRoomId ? rooms[targetRoomId] : null;
                if (!room || room.gameType !== 'hearts' || room.status !== 'playing') return;

                // Only spectators (not seated players) may place spectator ♠Q bets
                if (room.findPlayerByUsername(username)) {
                    return socket.emit('error', 'Seated players cannot use spectator betting');
                }
                if (room.spectatorGuessResolved || room.roundQsTakenBy !== null || room.tricksPlayed >= 5) {
                    return socket.emit('error', 'Spectator guessing is closed for this round');
                }
                const seatNum = Number(targetSeat);
                if (!Number.isInteger(seatNum) || seatNum < 0 || seatNum > 3 || !room.players[seatNum]) {
                    return socket.emit('error', 'Invalid target seat');
                }

                const targetPlayer = room.players[seatNum];
                const entry = {
                    username,
                    targetSeat: seatNum,
                    targetName: targetPlayer.name
                };
                room.spectatorGuesses.set(username, entry);
                socket.emit('spectatorGuessAck', entry);
                io.to(room.id).emit('gameState', room.getPublicState());
            } catch (error) {
                logError('spectatorGuessQs', error, { username, roomId, targetSeat });
            }
        });

        socket.on('syncRoomState', (roomId) => {
            try {
                const room = (roomId && rooms[roomId]) || findRoomByUsername(username);
                if (!room) return;
                const player = room.findPlayerByUsername(username);
                if (player && !player.isBot) {
                    player.socketId = socket.id;
                    player.connected = true;
                    room.clearAbandonedTimer();
                    socket.join(room.id);
                }
                socket.emit('roomState', room.getRoomState());
                if (room.status === 'playing') {
                    socket.emit('gameState', room.getPublicState());
                    if (player) {
                        socket.emit('yourHand', player.hand);
                        if (room.gameType === 'hearts') {
                            if (room.gamePhase === 'moon_decision' && room.moonShooterId === player.id) {
                                socket.emit('shootTheMoonOption');
                            }
                            if (room.rules.secretBounty && room.bounties.has(player.id)) {
                                const slot = room.bounties.get(player.id);
                                if (slot.chosenId) {
                                    socket.emit('bountyChosen', getBountyById(slot.chosenId));
                                } else {
                                    socket.emit('bountyOptions', { round: room.roundNumber + 1, choices: slot.options });
                                }
                            }
                        } else if (room.gameType === 'gongzhu' && room.gamePhase === 'selling' && !player.hasSold) {
                            const avail = gongzhuRules.getSellableInHand(player.hand);
                            if (avail.length > 0) {
                                socket.emit('modePrompt', {
                                    gameType: 'gongzhu',
                                    type: 'sell',
                                    options: avail.map(code => gongzhuRules.SELLABLE_CARDS[code])
                                });
                            }
                        }
                    } else if (room.gameType === 'hearts' && room.spectatorGuesses.has(username)) {
                        socket.emit('spectatorGuessAck', room.spectatorGuesses.get(username));
                    }
                }
            } catch (error) {
                logError('syncRoomState', error, { username, roomId });
            }
        });

        socket.on('gameAction', (payload = {}) => {
            try {
                const { room, player } = findRoomAndPlayerBySocket(socket.id);
                if (!room || !player) {
                    return socket.emit('error', 'Player not in a room');
                }
                if (!room.gameType || room.gameType === 'hearts') {
                    return socket.emit('error', 'Unsupported action for Hearts');
                }
                const action = payload && typeof payload.action === 'string' ? payload.action : '';
                room.handleAction(multiCtx, player, action, payload, socket);
            } catch (error) {
                logError('gameAction', error, { username, action: payload?.action });
                socket.emit('error', 'Failed to process game action');
            }
        });

        socket.on('playCard', (card) => handlePlayCard(socket, card));
        socket.on('passCards', (cards) => handlePassCards(socket, cards));
        socket.on('chooseMoonOption', (choice) => handleMoonChoice(socket, choice));

        socket.on('disconnect', () => {
            if (socket.clientIp) {
                const prev = ipConnectionCounts.get(socket.clientIp) || 1;
                if (prev <= 1) ipConnectionCounts.delete(socket.clientIp);
                else ipConnectionCounts.set(socket.clientIp, prev - 1);
            }

            for (const roomId of Object.keys(rooms)) {
                const room = rooms[roomId];
                const player = room.findPlayerByUsername(username);
                if (!player || player.isBot || player.socketId !== socket.id) continue;

                if (room.status === 'waiting') {
                    room.removePlayerByUsername(username);
                    room.clearTimers();
                    if (!cleanupRoomIfEmpty(roomId)) {
                        io.to(roomId).emit('roomState', room.getRoomState());
                    }
                    broadcastLobbyRooms();
                } else {
                    console.log(`Player ${username} disconnected from ${roomId} (Game in progress)`);
                    player.connected = false;
                    io.to(roomId).emit('roomState', room.getRoomState());

                    if (room.connectedCount() === 0) {
                        room.scheduleAbandonedCleanup(() => {
                            if (rooms[roomId] === room && room.connectedCount() === 0) {
                                room.clearTimers();
                                delete rooms[roomId];
                                broadcastLobbyRooms();
                            }
                        }, config.abandonedRoomCleanupMs);
                    }
                }
            }
        });
    });

    function notifyAvatarUpdated(username, avatar) {
        for (const room of Object.values(rooms)) {
            const player = room.findPlayerByUsername(username);
            if (player) {
                player.avatar = avatar;
                io.to(room.id).emit('roomState', room.getRoomState());
            }
        }
    }

    function notifyCosmeticsUpdated(username) {
        for (const room of Object.values(rooms)) {
            const player = room.findPlayerByUsername(username);
            if (player && !player.isBot && !player.isGuest) {
                loadAvatarIntoSeat(room, username, false);
            }
        }
    }

    return { notifyAvatarUpdated, notifyCosmeticsUpdated };
}

module.exports = { registerSocketHandlers, ALLOWED_EMOTES };
