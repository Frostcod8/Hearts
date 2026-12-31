const { computeCosmetics, getEloTier } = require('../game/rivalry');
const { getGameMeta, normalizeGameType } = require('./registry');
const gongzhu = require('./gongzhu');
const ohhell = require('./ohhell');
const spades = require('./spades');
const bigtwo = require('./bigtwo');
const doudizhu = require('./doudizhu');
const cheat = require('./cheat');

function createBotAvatar(bgTop, bgBottom, ringColor, svgInner) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${bgTop}"/><stop offset="100%" stop-color="${bgBottom}"/></linearGradient></defs><circle cx="50" cy="50" r="49" fill="url(#bg)"/><circle cx="50" cy="50" r="46" fill="none" stroke="${ringColor}" stroke-opacity="0.5" stroke-width="2"/>${svgInner}</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

const BOT_PROFILES = [
    {
        name: 'AI Alpha',
        avatar: createBotAvatar('#1d3557', '#0d1b2a', '#7dd3fc', '<path d="M22 88 C25 69 36 63 50 63 C64 63 75 69 78 88 Z" fill="#334155"/><rect x="26" y="25" width="48" height="38" rx="11" fill="#cbd5e1"/><rect x="32" y="34" width="36" height="13" rx="6" fill="#0f172a"/><circle cx="42" cy="40.5" r="3.4" fill="#38bdf8"/><circle cx="58" cy="40.5" r="3.4" fill="#38bdf8"/>')
    },
    {
        name: 'AI Nova',
        avatar: createBotAvatar('#3b2848', '#1d1326', '#f0c969', '<path d="M21 88 C24 68 35 62 50 62 C65 62 76 68 79 88 Z" fill="#23314c"/><path d="M24 46 C24 30 76 30 76 46 C76 61 61 69 50 69 C39 69 24 61 24 46 Z" fill="#e67e22"/><circle cx="39" cy="48" r="3" fill="#1d222b"/><circle cx="61" cy="48" r="3" fill="#1d222b"/>')
    },
    {
        name: 'AI Sage',
        avatar: createBotAvatar('#2b1f44', '#160f26', '#d7b56d', '<path d="M23 88 C26 67 36 60 50 60 C64 60 74 67 77 88 Z" fill="#4c356b"/><ellipse cx="50" cy="49" rx="23" ry="20" fill="#7c5ca1"/><circle cx="40" cy="47" r="7" fill="#f7f2e4"/><circle cx="60" cy="47" r="7" fill="#f7f2e4"/><circle cx="40" cy="47" r="3" fill="#1d1826"/><circle cx="60" cy="47" r="3" fill="#1d1826"/>')
    }
];

function normalizeModeTarget(gameType, targetValue) {
    if (gameType === 'gongzhu') return gongzhu.normalizeTargetRounds(targetValue);
    if (gameType === 'ohhell') return ohhell.normalizeTargetRounds(targetValue);
    if (gameType === 'spades') return spades.normalizeTargetScore(targetValue);
    if (gameType === 'bigtwo') return bigtwo.normalizeTargetRounds(targetValue);
    if (gameType === 'doudizhu') return doudizhu.normalizeTargetRounds(targetValue);
    if (gameType === 'cheat') return cheat.normalizeTargetRounds(targetValue);
    return 3;
}

class MultiGameRoom {
    constructor(id, name, hostId, options = {}) {
        this.id = id;
        this.name = name;
        this.hostId = hostId;
        this.gameType = normalizeGameType(options.gameType);
        this.meta = getGameMeta(this.gameType);
        this.maxPlayers = this.meta.seatCount;
        this.password = typeof options.password === 'string' ? options.password : '';
        this.isPrivate = Boolean(options.isPrivate);

        this.rules = {
            gameType: this.gameType,
            targetScore: normalizeModeTarget(this.gameType, options.targetScore ?? this.meta.defaultTarget),
            aiDifficulty: options.aiDifficulty === 'casual' ? 'casual' : 'expert',
            teamMode: this.gameType === 'spades'
        };

        this.players = Array.from({ length: this.maxPlayers }, () => null);
        this.status = 'waiting';
        this.gamePhase = 'waiting';
        this.roundNumber = 0;
        this.currentTurn = -1;
        this.turnDeadline = null;
        this.roundHistory = [];
        this.readyNextSet = new Set();

        // Mode-specific runtime state
        this.mode = {};

        // Pause & timer management (identical contract to GameRoom)
        this.paused = false;
        this.pausedBy = null;
        this.pausedAt = null;
        this.timers = new Map();
        this.pausedTimers = [];
        this.turnTimer = null;
        this.turnTimerFn = null;
        this.pausedTurnRemainingMs = null;
        this.abandonedTimer = null;
    }

    // --- Timers & Pause ---
    scheduleTimer(fn, delayMs) {
        const safeDelay = Math.max(0, Number(delayMs) || 0);
        if (this.paused) {
            this.pausedTimers.push({ fn, remainingMs: safeDelay });
            return null;
        }
        const entry = { fn, expiresAt: Date.now() + safeDelay };
        const handle = setTimeout(() => {
            this.timers.delete(handle);
            fn();
        }, safeDelay);
        this.timers.set(handle, entry);
        return handle;
    }

    scheduleTurnTimer(fn, delayMs) {
        this.clearTurnTimer();
        const safeDelay = Math.max(0, Number(delayMs) || 0);
        if (this.paused) {
            this.turnTimerFn = fn;
            this.pausedTurnRemainingMs = safeDelay;
            return null;
        }
        this.turnTimerFn = fn;
        this.turnDeadline = Date.now() + safeDelay;
        this.turnTimer = setTimeout(() => {
            this.turnTimer = null;
            this.turnTimerFn = null;
            this.turnDeadline = null;
            fn();
        }, safeDelay);
        return this.turnTimer;
    }

    clearTurnTimer() {
        if (this.turnTimer) {
            clearTimeout(this.turnTimer);
            this.turnTimer = null;
        }
        this.turnTimerFn = null;
        this.turnDeadline = null;
        this.pausedTurnRemainingMs = null;
    }

    clearTimers() {
        for (const handle of this.timers.keys()) {
            clearTimeout(handle);
        }
        this.timers.clear();
        this.pausedTimers = [];
        this.clearTurnTimer();
        this.clearAbandonedTimer();
        this.paused = false;
        this.pausedBy = null;
        this.pausedAt = null;
    }

    pause(username) {
        if (this.paused || this.status !== 'playing' || this.gamePhase === 'finished') return false;
        const now = Date.now();
        this.paused = true;
        this.pausedBy = username || 'Player';
        this.pausedAt = now;
        if (this.turnTimer && this.turnDeadline) {
            this.pausedTurnRemainingMs = Math.max(1000, this.turnDeadline - now);
            clearTimeout(this.turnTimer);
            this.turnTimer = null;
            this.turnDeadline = null;
        }
        for (const [handle, entry] of this.timers.entries()) {
            clearTimeout(handle);
            this.pausedTimers.push({ fn: entry.fn, remainingMs: Math.max(50, entry.expiresAt - now) });
        }
        this.timers.clear();
        return true;
    }

    resume() {
        if (!this.paused) return false;
        this.paused = false;
        this.pausedBy = null;
        this.pausedAt = null;
        if (this.turnTimerFn && this.pausedTurnRemainingMs !== null) {
            const fn = this.turnTimerFn;
            const rem = this.pausedTurnRemainingMs;
            this.turnTimerFn = null;
            this.pausedTurnRemainingMs = null;
            this.scheduleTurnTimer(fn, rem);
        }
        const queued = this.pausedTimers;
        this.pausedTimers = [];
        queued.forEach(item => this.scheduleTimer(item.fn, item.remainingMs));
        return true;
    }

    scheduleAbandonedCleanup(fn, delayMs) {
        this.clearAbandonedTimer();
        this.abandonedTimer = setTimeout(() => {
            this.abandonedTimer = null;
            fn();
        }, delayMs);
    }

    clearAbandonedTimer() {
        if (this.abandonedTimer) {
            clearTimeout(this.abandonedTimer);
            this.abandonedTimer = null;
        }
    }

    // --- Seat Management ---
    seatCount() { return this.players.filter(p => p !== null).length; }
    humanCount() { return this.players.filter(p => p !== null && !p.isBot).length; }
    botCount() { return this.players.filter(p => p !== null && p.isBot).length; }
    connectedCount() { return this.players.filter(p => p !== null && !p.isBot && p.connected).length; }
    isFull() { return this.players.every(p => p !== null); }
    isEmpty() { return this.humanCount() === 0; }
    findSeatIndexByUsername(username) { return this.players.findIndex(p => p && p.username === username); }
    findPlayerByUsername(username) { return this.players.find(p => p && p.username === username) || null; }
    findPlayerBySocketId(socketId) { return this.players.find(p => p && !p.isBot && p.socketId === socketId) || null; }

    seatPlayerRandomly(socketId, username, avatar = null) {
        const emptyIndices = [];
        this.players.forEach((p, i) => { if (p === null) emptyIndices.push(i); });
        if (emptyIndices.length === 0) return null;
        const targetSeat = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
        const player = {
            id: targetSeat,
            socketId,
            username,
            name: username,
            avatar,
            elo: 1200,
            cosmetics: computeCosmetics({ elo: 1200 }),
            isBot: false,
            isGuest: false,
            isAutoPlay: false,
            hand: [],
            score: 0,
            roundScore: 0,
            takenCards: [],
            bid: null,
            tricksWon: 0,
            soldCards: [],
            hasSold: false,
            passed: false,
            connected: true
        };
        this.players[targetSeat] = player;
        return player;
    }

    addBot() {
        const emptyIndices = [];
        this.players.forEach((p, i) => { if (p === null) emptyIndices.push(i); });
        if (emptyIndices.length === 0) return null;
        const usedNames = new Set(this.players.filter(p => p && p.isBot).map(p => p.name));
        const profile = BOT_PROFILES.find(bp => !usedNames.has(bp.name)) || {
            name: `AI Bot ${this.botCount() + 1}`,
            avatar: BOT_PROFILES[0].avatar
        };
        const targetSeat = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
        const botId = `bot_${profile.name.toLowerCase().replace(/\s+/g, '_')}_${targetSeat}`;
        const botElo = this.rules.aiDifficulty === 'casual' ? 1050 : 1250;
        const bot = {
            id: targetSeat,
            socketId: null,
            username: botId,
            name: profile.name,
            avatar: profile.avatar,
            elo: botElo,
            cosmetics: computeCosmetics({ elo: botElo }),
            isBot: true,
            isGuest: false,
            isAutoPlay: false,
            hand: [],
            score: 0,
            roundScore: 0,
            takenCards: [],
            bid: null,
            tricksWon: 0,
            soldCards: [],
            hasSold: false,
            passed: false,
            connected: true
        };
        this.players[targetSeat] = bot;
        return bot;
    }

    removeBot(botUsername = null) {
        let index = -1;
        if (botUsername) {
            index = this.players.findIndex(p => p && p.isBot && p.username === botUsername);
        } else {
            for (let i = this.players.length - 1; i >= 0; i--) {
                if (this.players[i] && this.players[i].isBot) { index = i; break; }
            }
        }
        if (index === -1) return null;
        const removed = this.players[index];
        this.players[index] = null;
        return removed;
    }

    removePlayerByUsername(username) {
        const seatIndex = this.findSeatIndexByUsername(username);
        if (seatIndex === -1) return -1;
        this.players[seatIndex] = null;
        this.readyNextSet.delete(username);
        if (this.hostId === username) {
            const nextHuman = this.players.find(p => p !== null && !p.isBot);
            this.hostId = nextHuman ? nextHuman.username : null;
        }
        return seatIndex;
    }

    swapSeat(username, targetSeat) {
        if (this.status !== 'waiting') return false;
        const seatNum = Number(targetSeat);
        if (!Number.isInteger(seatNum) || seatNum < 0 || seatNum >= this.maxPlayers) return false;
        const currentSeat = this.findSeatIndexByUsername(username);
        if (currentSeat === -1 || currentSeat === seatNum) return false;
        const moving = this.players[currentSeat];
        const occupant = this.players[seatNum];
        this.players[seatNum] = moving;
        moving.id = seatNum;
        this.players[currentSeat] = occupant;
        if (occupant) occupant.id = currentSeat;
        return true;
    }

    updateRules(options = {}) {
        if (this.status !== 'waiting' || !options || typeof options !== 'object') return false;
        this.rules = {
            gameType: this.gameType,
            targetScore: normalizeModeTarget(this.gameType, options.targetScore ?? this.rules.targetScore),
            aiDifficulty: options.aiDifficulty === 'casual' ? 'casual' : 'expert',
            teamMode: this.gameType === 'spades'
        };
        return true;
    }

    resetGameState() {
        this.clearTimers();
        this.status = 'waiting';
        this.gamePhase = 'waiting';
        this.roundNumber = 0;
        this.currentTurn = -1;
        this.roundHistory = [];
        this.readyNextSet.clear();
        this.mode = {};
        this.players.forEach(p => {
            if (!p) return;
            p.hand = [];
            p.score = 0;
            p.roundScore = 0;
            p.takenCards = [];
            p.bid = null;
            p.tricksWon = 0;
            p.soldCards = [];
            p.hasSold = false;
            p.passed = false;
            p.isAutoPlay = false;
        });
    }

    shuffleSeatsForNextGame() {
        this.players.forEach(p => {
            if (!p) return;
            p.hand = [];
            p.score = 0;
            p.roundScore = 0;
            p.takenCards = [];
            p.bid = null;
            p.tricksWon = 0;
            p.soldCards = [];
            p.hasSold = false;
            p.passed = false;
            p.isAutoPlay = false;
        });
        this.readyNextSet.clear();
        this.mode = {};
    }

    // --- Serializers ---
    getSummary() {
        return {
            id: this.id,
            name: this.name,
            gameType: this.gameType,
            maxPlayers: this.maxPlayers,
            host: this.hostId,
            playerCount: this.seatCount(),
            botCount: this.botCount(),
            hasPassword: Boolean(this.password),
            isPrivate: this.isPrivate,
            rules: this.rules,
            status: this.status
        };
    }

    getRoomState() {
        return {
            id: this.id,
            name: this.name,
            gameType: this.gameType,
            maxPlayers: this.maxPlayers,
            hostId: this.hostId,
            hasPassword: Boolean(this.password),
            isPrivate: this.isPrivate,
            rules: this.rules,
            players: this.players.map(p => (p ? {
                id: p.id,
                name: p.name,
                score: p.score,
                avatar: p.avatar,
                username: p.username,
                elo: p.elo ?? 1200,
                cosmetics: p.cosmetics || null,
                connected: p.connected,
                isBot: Boolean(p.isBot),
                isAutoPlay: Boolean(p.isAutoPlay)
            } : null)),
            botCount: this.botCount(),
            readyNextUsers: Array.from(this.readyNextSet),
            status: this.status,
            paused: Boolean(this.paused)
        };
    }

    getPublicState() {
        let modeState = {};
        if (this.gameType === 'gongzhu') {
            modeState = {
                exposedCards: Array.from(this.mode.exposedCards || []),
                currentTrick: this.mode.currentTrick || [],
                lastTrick: this.mode.lastTrick || null,
                tricksPlayed: this.mode.tricksPlayed || 0
            };
        } else if (this.gameType === 'ohhell') {
            modeState = {
                handSize: this.mode.handSize || 0,
                totalRounds: (this.mode.ladder || []).length,
                trumpCard: this.mode.trumpCard || null,
                trumpSuit: this.mode.trumpSuit || null,
                forbiddenBid: this.gamePhase === 'bidding'
                    ? ohhell.getForbiddenBid(this.mode.bidsPlaced || [], this.mode.handSize || 0, this.maxPlayers)
                    : null,
                currentTrick: this.mode.currentTrick || [],
                lastTrick: this.mode.lastTrick || null,
                tricksPlayed: this.mode.tricksPlayed || 0
            };
        } else if (this.gameType === 'spades') {
            modeState = {
                spadesBroken: Boolean(this.mode.spadesBroken),
                teamScores: this.mode.teamScores || [0, 0],
                teamBags: this.mode.teamBags || [0, 0],
                currentTrick: this.mode.currentTrick || [],
                lastTrick: this.mode.lastTrick || null,
                tricksPlayed: this.mode.tricksPlayed || 0
            };
        } else if (this.gameType === 'bigtwo') {
            modeState = {
                lastPlay: this.mode.lastPlay || null,
                passCount: this.mode.passCount || 0,
                mustIncludeD3: Boolean(this.mode.mustIncludeD3)
            };
        } else if (this.gameType === 'doudizhu') {
            modeState = {
                landlordSeat: this.mode.landlordSeat ?? null,
                bottomCards: this.mode.landlordSeat !== null && this.mode.landlordSeat !== undefined
                    ? (this.mode.bottomCards || [])
                    : [],
                bottomCardCount: (this.mode.bottomCards || []).length,
                highestBid: this.mode.highestBid || 0,
                baseBid: this.mode.baseBid || 1,
                multiplier: this.mode.multiplier || 1,
                lastPlay: this.mode.lastPlay || null,
                passCount: this.mode.passCount || 0
            };
        } else if (this.gameType === 'cheat') {
            const lp = this.mode.lastPlay;
            modeState = {
                activeClaimRank: this.mode.activeClaimRank || null,
                pileCount: (this.mode.centerPile || []).length,
                lastPlay: lp ? {
                    playerId: lp.playerId,
                    playerName: lp.playerName,
                    count: lp.cards.length,
                    claimRank: lp.claimRank
                } : null,
                pendingWinSeat: this.mode.pendingWinSeat ?? null,
                lastReveal: this.mode.lastReveal || null
            };
        }

        return {
            gameType: this.gameType,
            maxPlayers: this.maxPlayers,
            players: this.players.map(p => (p ? {
                id: p.id,
                name: p.name,
                avatar: p.avatar,
                username: p.username,
                elo: p.elo ?? 1200,
                cosmetics: p.cosmetics || null,
                score: p.score,
                roundScore: p.roundScore,
                cardCount: p.hand.length,
                bid: p.bid,
                tricksWon: p.tricksWon,
                hasSold: Boolean(p.hasSold),
                soldCards: p.soldCards || [],
                passed: Boolean(p.passed),
                isLandlord: this.gameType === 'doudizhu' && this.mode.landlordSeat === p.id,
                connected: p.connected,
                isBot: Boolean(p.isBot),
                isAutoPlay: Boolean(p.isAutoPlay)
            } : null)),
            currentTrick: modeState.currentTrick || [],
            lastTrick: modeState.lastTrick || null,
            currentTurn: this.currentTurn,
            turnDeadline: this.turnDeadline,
            paused: Boolean(this.paused),
            pausedBy: this.pausedBy,
            gamePhase: this.gamePhase,
            roundNumber: this.roundNumber,
            rules: this.rules,
            modeState,
            roundHistory: this.roundHistory,
            readyNextCount: this.readyNextSet.size
        };
    }

    // --- Game Flow Orchestration ---
    emitAllHands(ctx) {
        this.players.forEach(p => {
            if (p && !p.isBot && p.socketId) {
                ctx.io.to(p.socketId).emit('yourHand', p.hand);
            }
        });
    }

    emitState(ctx) {
        ctx.io.to(this.id).emit('gameState', this.getPublicState());
    }

    startRound(ctx) {
        if (!this.isFull() || this.status !== 'playing') return;
        this.clearTurnTimer();

        this.players.forEach(p => {
            p.hand = [];
            p.roundScore = 0;
            p.takenCards = [];
            p.bid = null;
            p.tricksWon = 0;
            p.soldCards = [];
            p.hasSold = false;
            p.passed = false;
        });

        if (this.gameType === 'gongzhu') return this._startGongZhuRound(ctx);
        if (this.gameType === 'ohhell') return this._startOhHellRound(ctx);
        if (this.gameType === 'spades') return this._startSpadesRound(ctx);
        if (this.gameType === 'bigtwo') return this._startBigTwoRound(ctx);
        if (this.gameType === 'doudizhu') return this._startDouDizhuRound(ctx);
        if (this.gameType === 'cheat') return this._startCheatRound(ctx);
    }

    // =========================================================================
    // 1. GONG ZHU (🐷 拱猪)
    // =========================================================================
    _startGongZhuRound(ctx) {
        const deck = gongzhu.createDeck();
        for (let i = 0; i < 52; i++) this.players[i % 4].hand.push(deck[i]);
        this.players.forEach(p => gongzhu.sortHand(p.hand));

        const prevPigSeat = this.mode.lastPigSeat ?? null;
        this.mode = {
            exposedCards: new Set(),
            currentTrick: [],
            lastTrick: null,
            tricksPlayed: 0,
            lastPigSeat: prevPigSeat
        };

        this.gamePhase = 'selling';
        this.currentTurn = -1;
        this.emitAllHands(ctx);

        // Players without any sellable cards are auto-marked done
        this.players.forEach(p => {
            const avail = gongzhu.getSellableInHand(p.hand);
            if (avail.length === 0) {
                p.hasSold = true;
            } else if (!p.isBot && p.socketId) {
                ctx.io.to(p.socketId).emit('modePrompt', {
                    gameType: 'gongzhu',
                    type: 'sell',
                    options: avail.map(code => gongzhu.SELLABLE_CARDS[code])
                });
            }
        });

        this.emitState(ctx);
        this._scheduleGongZhuSelling(ctx);
    }

    _scheduleGongZhuSelling(ctx) {
        if (this.players.every(p => p.hasSold)) {
            this._beginGongZhuPlay(ctx);
            return;
        }
        const bots = this.players.filter(p => (p.isBot || p.isAutoPlay) && !p.hasSold);
        bots.forEach((bot, idx) => {
            this.scheduleTimer(() => {
                if (this.status !== 'playing' || this.gamePhase !== 'selling' || bot.hasSold) return;
                this._applyGongZhuSell(ctx, bot, gongzhu.chooseAiSellCards(bot.hand));
            }, Math.max(20, ctx.config.botThinkDelayMs + idx * 40));
        });

        const timeoutMs = ctx.config.doubleTimeoutMs > 0 ? ctx.config.doubleTimeoutMs : 8000;
        this.scheduleTurnTimer(() => {
            if (this.status !== 'playing' || this.gamePhase !== 'selling') return;
            this.players.forEach(p => {
                if (!p.hasSold) p.hasSold = true;
            });
            this._beginGongZhuPlay(ctx);
        }, timeoutMs);
    }

    _applyGongZhuSell(ctx, player, codes = []) {
        if (this.gamePhase !== 'selling' || player.hasSold) return;
        const allowed = new Set(gongzhu.getSellableInHand(player.hand));
        const valid = (Array.isArray(codes) ? codes : []).filter(c => allowed.has(c));
        player.soldCards = valid;
        player.hasSold = true;
        valid.forEach(c => this.mode.exposedCards.add(c));
        if (valid.length > 0) {
            ctx.io.to(this.id).emit('modeEvent', {
                gameType: 'gongzhu',
                type: 'cardsSold',
                playerName: player.name,
                cards: valid
            });
        }
        if (this.players.every(p => p.hasSold)) {
            this.clearTurnTimer();
            this._beginGongZhuPlay(ctx);
        } else {
            this.emitState(ctx);
        }
    }

    _beginGongZhuPlay(ctx) {
        this.gamePhase = 'playing';
        let starter = this.mode.lastPigSeat;
        if (starter === null || starter === undefined || !this.players[starter]) {
            starter = this.players.findIndex(p => p.hand.some(c => c.suit === 'C' && c.rank === '2'));
            if (starter === -1) starter = 0;
        }
        this.currentTurn = starter;
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    _applyGongZhuPlay(ctx, player, card, socket) {
        if (this.gamePhase !== 'playing' || this.currentTurn !== player.id) {
            if (socket) socket.emit('error', 'Not your turn');
            return;
        }
        if (this.mode.currentTrick.length >= 4) return;
        const val = gongzhu.validatePlay(player.hand, card, this.mode.currentTrick);
        if (!val.ok) {
            if (socket) socket.emit('error', val.error);
            return;
        }
        this.clearTurnTimer();
        player.hand = player.hand.filter(c => !(c.suit === val.card.suit && c.rank === val.card.rank));
        this.mode.currentTrick.push({ playerId: player.id, card: val.card });
        if (!player.isBot && player.socketId) ctx.io.to(player.socketId).emit('yourHand', player.hand);

        if (this.mode.currentTrick.length < 4) {
            this.currentTurn = (this.currentTurn + 1) % 4;
            this.emitState(ctx);
            this._scheduleActiveTurn(ctx);
            return;
        }

        this.emitState(ctx);
        this.scheduleTimer(() => {
            if (this.status !== 'playing' || this.mode.currentTrick.length !== 4) return;
            const winnerId = gongzhu.getTrickWinner(this.mode.currentTrick);
            const winner = this.players[winnerId];
            const snap = this.mode.currentTrick.map(t => {
                winner.takenCards.push(t.card);
                return { playerId: t.playerId, name: this.players[t.playerId].name, card: t.card };
            });
            const hasSQ = snap.some(s => s.card.suit === 'S' && s.card.rank === 'Q');
            const hasDJ = snap.some(s => s.card.suit === 'D' && s.card.rank === 'J');
            if (hasSQ) this.mode.lastPigSeat = winnerId;

            this.mode.tricksPlayed += 1;
            this.mode.lastTrick = { cards: snap, winnerId, winnerName: winner.name, points: 0 };
            ctx.io.to(this.id).emit('trickResolved', { winnerId, winnerName: winner.name, points: 0, hasQS: hasSQ, hasJD: hasDJ });
            if (hasSQ) ctx.io.to(this.id).emit('effect', { type: 'queenSpades' });

            this.mode.currentTrick = [];
            this.currentTurn = winnerId;
            if (this.mode.tricksPlayed >= 13) {
                const scored = gongzhu.scoreRound(this.players, this.mode.exposedCards);
                scored.forEach(s => {
                    const p = this.players[s.playerId];
                    p.roundScore = s.roundScore;
                    p.score += s.roundScore;
                });
                const specialHit = scored.find(s => s.special);
                if (specialHit) {
                    ctx.io.to(this.id).emit('effect', { type: 'shootMoon' });
                    ctx.io.to(this.id).emit('modeEvent', {
                        gameType: 'gongzhu',
                        type: specialHit.special,
                        playerName: specialHit.name,
                        score: specialHit.roundScore
                    });
                }
                this._concludeRound(ctx, this.roundNumber + 1 >= this.rules.targetScore);
            } else {
                this.emitState(ctx);
                this._scheduleActiveTurn(ctx);
            }
        }, Math.max(20, ctx.config.trickDelayMs));
    }

    // =========================================================================
    // 2. OH HELL (🎯 估墩)
    // =========================================================================
    _startOhHellRound(ctx) {
        const ladder = ohhell.getLadder(this.rules.targetScore);
        const handSize = ladder[this.roundNumber] || 3;
        const deck = ohhell.createDeck();
        for (let i = 0; i < handSize * 4; i++) {
            this.players[i % 4].hand.push(deck[i]);
        }
        this.players.forEach(p => ohhell.sortHand(p.hand));
        const trumpCard = deck[handSize * 4] || null;
        const firstBidder = this.roundNumber % 4;

        this.mode = {
            ladder,
            handSize,
            trumpCard,
            trumpSuit: trumpCard ? trumpCard.suit : null,
            firstBidder,
            bidsPlaced: [],
            currentTrick: [],
            lastTrick: null,
            tricksPlayed: 0
        };

        this.gamePhase = 'bidding';
        this.currentTurn = firstBidder;
        this.emitAllHands(ctx);
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    _applyOhHellBid(ctx, player, rawBid, socket) {
        if (this.gamePhase !== 'bidding' || this.currentTurn !== player.id) {
            if (socket) socket.emit('error', 'Not your turn to bid');
            return;
        }
        const bid = Number(rawBid);
        if (!Number.isInteger(bid) || bid < 0 || bid > this.mode.handSize) {
            if (socket) socket.emit('error', `Bid must be 0..${this.mode.handSize}`);
            return;
        }
        const forbidden = ohhell.getForbiddenBid(this.mode.bidsPlaced, this.mode.handSize, 4);
        if (forbidden !== null && bid === forbidden) {
            if (socket) socket.emit('error', `Hook Rule: total bids cannot equal ${this.mode.handSize}`);
            return;
        }
        this.clearTurnTimer();
        player.bid = bid;
        this.mode.bidsPlaced.push(bid);

        if (this.mode.bidsPlaced.length >= 4) {
            this.gamePhase = 'playing';
            this.currentTurn = this.mode.firstBidder;
            this.emitState(ctx);
            this._scheduleActiveTurn(ctx);
        } else {
            this.currentTurn = (this.currentTurn + 1) % 4;
            this.emitState(ctx);
            this._scheduleActiveTurn(ctx);
        }
    }

    _applyOhHellPlay(ctx, player, card, socket) {
        if (this.gamePhase !== 'playing' || this.currentTurn !== player.id) {
            if (socket) socket.emit('error', 'Not your turn');
            return;
        }
        if (this.mode.currentTrick.length >= 4) return;
        const val = ohhell.validatePlay(player.hand, card, this.mode.currentTrick);
        if (!val.ok) {
            if (socket) socket.emit('error', val.error);
            return;
        }
        this.clearTurnTimer();
        player.hand = player.hand.filter(c => !(c.suit === val.card.suit && c.rank === val.card.rank));
        this.mode.currentTrick.push({ playerId: player.id, card: val.card });
        if (!player.isBot && player.socketId) ctx.io.to(player.socketId).emit('yourHand', player.hand);

        if (this.mode.currentTrick.length < 4) {
            this.currentTurn = (this.currentTurn + 1) % 4;
            this.emitState(ctx);
            this._scheduleActiveTurn(ctx);
            return;
        }

        this.emitState(ctx);
        this.scheduleTimer(() => {
            if (this.status !== 'playing' || this.mode.currentTrick.length !== 4) return;
            const winnerId = ohhell.getTrickWinner(this.mode.currentTrick, this.mode.trumpSuit);
            const winner = this.players[winnerId];
            winner.tricksWon += 1;
            const snap = this.mode.currentTrick.map(t => ({
                playerId: t.playerId,
                name: this.players[t.playerId].name,
                card: t.card
            }));
            this.mode.tricksPlayed += 1;
            this.mode.lastTrick = { cards: snap, winnerId, winnerName: winner.name, points: 1 };
            ctx.io.to(this.id).emit('trickResolved', { winnerId, winnerName: winner.name, points: 0 });

            this.mode.currentTrick = [];
            this.currentTurn = winnerId;
            if (this.mode.tricksPlayed >= this.mode.handSize) {
                const scored = ohhell.scoreRound(this.players);
                scored.forEach(s => {
                    const p = this.players[s.playerId];
                    p.roundScore = s.roundScore;
                    p.score += s.roundScore;
                });
                ctx.io.to(this.id).emit('modeEvent', {
                    gameType: 'ohhell',
                    type: 'roundScored',
                    results: scored
                });
                this._concludeRound(ctx, this.roundNumber + 1 >= this.mode.ladder.length);
            } else {
                this.emitState(ctx);
                this._scheduleActiveTurn(ctx);
            }
        }, Math.max(20, ctx.config.trickDelayMs));
    }

    // =========================================================================
    // 3. SPADES 2v2 (♠ 黑桃王)
    // =========================================================================
    _startSpadesRound(ctx) {
        const deck = spades.createDeck();
        for (let i = 0; i < 52; i++) this.players[i % 4].hand.push(deck[i]);
        this.players.forEach(p => spades.sortHand(p.hand));

        const prevTeamScores = this.roundNumber === 0 ? [0, 0] : (this.mode.teamScores || [0, 0]);
        const prevTeamBags = this.roundNumber === 0 ? [0, 0] : (this.mode.teamBags || [0, 0]);
        const firstBidder = this.roundNumber % 4;

        this.mode = {
            spadesBroken: false,
            teamScores: [...prevTeamScores],
            teamBags: [...prevTeamBags],
            firstBidder,
            bidsCount: 0,
            currentTrick: [],
            lastTrick: null,
            tricksPlayed: 0
        };

        this.gamePhase = 'bidding';
        this.currentTurn = firstBidder;
        this.emitAllHands(ctx);
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    _applySpadesBid(ctx, player, rawBid, socket) {
        if (this.gamePhase !== 'bidding' || this.currentTurn !== player.id) {
            if (socket) socket.emit('error', 'Not your turn to bid');
            return;
        }
        const bid = Number(rawBid);
        if (!Number.isInteger(bid) || bid < 0 || bid > 13) {
            if (socket) socket.emit('error', 'Bid must be 0 (Nil) or 1..13');
            return;
        }
        this.clearTurnTimer();
        player.bid = bid;
        this.mode.bidsCount += 1;

        if (this.mode.bidsCount >= 4) {
            this.gamePhase = 'playing';
            this.currentTurn = this.mode.firstBidder;
            this.emitState(ctx);
            this._scheduleActiveTurn(ctx);
        } else {
            this.currentTurn = (this.currentTurn + 1) % 4;
            this.emitState(ctx);
            this._scheduleActiveTurn(ctx);
        }
    }

    _applySpadesPlay(ctx, player, card, socket) {
        if (this.gamePhase !== 'playing' || this.currentTurn !== player.id) {
            if (socket) socket.emit('error', 'Not your turn');
            return;
        }
        if (this.mode.currentTrick.length >= 4) return;
        const val = spades.validatePlay(player.hand, card, this.mode.currentTrick, this.mode.spadesBroken);
        if (!val.ok) {
            if (socket) socket.emit('error', val.error);
            return;
        }
        this.clearTurnTimer();
        player.hand = player.hand.filter(c => !(c.suit === val.card.suit && c.rank === val.card.rank));
        if (val.card.suit === 'S' && !this.mode.spadesBroken) {
            this.mode.spadesBroken = true;
        }
        this.mode.currentTrick.push({ playerId: player.id, card: val.card });
        if (!player.isBot && player.socketId) ctx.io.to(player.socketId).emit('yourHand', player.hand);

        if (this.mode.currentTrick.length < 4) {
            this.currentTurn = (this.currentTurn + 1) % 4;
            this.emitState(ctx);
            this._scheduleActiveTurn(ctx);
            return;
        }

        this.emitState(ctx);
        this.scheduleTimer(() => {
            if (this.status !== 'playing' || this.mode.currentTrick.length !== 4) return;
            const winnerId = spades.getTrickWinner(this.mode.currentTrick);
            const winner = this.players[winnerId];
            winner.tricksWon += 1;
            const snap = this.mode.currentTrick.map(t => ({
                playerId: t.playerId,
                name: this.players[t.playerId].name,
                card: t.card
            }));
            this.mode.tricksPlayed += 1;
            this.mode.lastTrick = { cards: snap, winnerId, winnerName: winner.name, points: 1 };
            ctx.io.to(this.id).emit('trickResolved', { winnerId, winnerName: winner.name, points: 0 });

            this.mode.currentTrick = [];
            this.currentTurn = winnerId;
            if (this.mode.tricksPlayed >= 13) {
                const { teamDeltas, nextBags, teamBreakdown } = spades.scoreRound(this.players, this.mode.teamBags);
                this.mode.teamScores[0] += teamDeltas[0];
                this.mode.teamScores[1] += teamDeltas[1];
                this.mode.teamBags = nextBags;
                this.players.forEach(p => {
                    const tid = spades.getTeamId(p.id);
                    p.roundScore = teamDeltas[tid];
                    p.score = this.mode.teamScores[tid];
                });
                ctx.io.to(this.id).emit('modeEvent', {
                    gameType: 'spades',
                    type: 'roundScored',
                    teamBreakdown
                });
                const isOver = this.rules.targetScore === 1 ||
                    this.mode.teamScores[0] >= this.rules.targetScore ||
                    this.mode.teamScores[1] >= this.rules.targetScore;
                this._concludeRound(ctx, isOver);
            } else {
                this.emitState(ctx);
                this._scheduleActiveTurn(ctx);
            }
        }, Math.max(20, ctx.config.trickDelayMs));
    }

    // =========================================================================
    // 4. BIG TWO (🃏 锄大地 / 大老二)
    // =========================================================================
    _startBigTwoRound(ctx) {
        const deck = bigtwo.createDeck();
        for (let i = 0; i < 52; i++) this.players[i % 4].hand.push(deck[i]);
        this.players.forEach(p => bigtwo.sortHand(p.hand));

        let starter = this.players.findIndex(p => p.hand.some(c => c.suit === 'D' && c.rank === '3'));
        if (starter === -1) starter = 0;

        this.mode = {
            lastPlay: null,
            passCount: 0,
            mustIncludeD3: true
        };
        this.gamePhase = 'playing';
        this.currentTurn = starter;
        this.emitAllHands(ctx);
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    _applyBigTwoPlay(ctx, player, cards, socket) {
        if (this.gamePhase !== 'playing' || this.currentTurn !== player.id) {
            if (socket) socket.emit('error', 'Not your turn');
            return;
        }
        const prevCombo = this.mode.lastPlay ? this.mode.lastPlay.combo : null;
        const val = bigtwo.validatePlay(player.hand, cards, prevCombo, this.mode.mustIncludeD3);
        if (!val.ok) {
            if (socket) socket.emit('error', val.error);
            return;
        }
        this.clearTurnTimer();
        val.cards.forEach(played => {
            const idx = player.hand.findIndex(c => c.suit === played.suit && c.rank === played.rank);
            if (idx !== -1) player.hand.splice(idx, 1);
        });
        this.players.forEach(p => { p.passed = false; });
        this.mode.mustIncludeD3 = false;
        this.mode.passCount = 0;
        this.mode.lastPlay = {
            playerId: player.id,
            playerName: player.name,
            cards: val.cards,
            combo: val.combo
        };
        if (!player.isBot && player.socketId) ctx.io.to(player.socketId).emit('yourHand', player.hand);

        if (player.hand.length === 0) {
            const scored = bigtwo.scoreRound(this.players, player.id);
            scored.forEach(s => {
                const p = this.players[s.playerId];
                p.roundScore = s.roundScore;
                p.score += s.roundScore;
            });
            ctx.io.to(this.id).emit('modeEvent', {
                gameType: 'bigtwo',
                type: 'roundWon',
                winnerName: player.name,
                results: scored
            });
            this._concludeRound(ctx, this.roundNumber + 1 >= this.rules.targetScore);
            return;
        }

        this.currentTurn = (this.currentTurn + 1) % 4;
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    _applyBigTwoPass(ctx, player, socket) {
        if (this.gamePhase !== 'playing' || this.currentTurn !== player.id) {
            if (socket) socket.emit('error', 'Not your turn');
            return;
        }
        if (!this.mode.lastPlay) {
            if (socket) socket.emit('error', 'Cannot pass on a free lead');
            return;
        }
        this.clearTurnTimer();
        player.passed = true;
        this.mode.passCount += 1;
        if (this.mode.passCount >= 3) {
            const leaderId = this.mode.lastPlay.playerId;
            this.mode.lastPlay = null;
            this.mode.passCount = 0;
            this.players.forEach(p => { p.passed = false; });
            this.currentTurn = leaderId;
        } else {
            this.currentTurn = (this.currentTurn + 1) % 4;
        }
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    // =========================================================================
    // 5. DOU DIZHU (👑 斗地主 · 3-Player 54 Cards)
    // =========================================================================
    _startDouDizhuRound(ctx) {
        const deck = doudizhu.createDdzDeck();
        for (let i = 0; i < 51; i++) this.players[i % 3].hand.push(deck[i]);
        this.players.forEach(p => doudizhu.sortHand(p.hand));
        const bottomCards = deck.slice(51, 54);
        const firstBidder = this.roundNumber % 3;

        this.mode = {
            bottomCards,
            landlordSeat: null,
            firstBidder,
            bidsCount: 0,
            highestBid: 0,
            highestBidder: null,
            baseBid: 1,
            multiplier: 1,
            landlordPlays: 0,
            peasantPlays: 0,
            lastPlay: null,
            passCount: 0
        };

        this.gamePhase = 'bidding';
        this.currentTurn = firstBidder;
        this.emitAllHands(ctx);
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    _assignDouDizhuLandlord(ctx, seatId, bid) {
        const landlord = this.players[seatId];
        this.mode.landlordSeat = seatId;
        this.mode.baseBid = Math.max(1, bid || 1);
        landlord.hand.push(...this.mode.bottomCards);
        doudizhu.sortHand(landlord.hand);
        if (!landlord.isBot && landlord.socketId) {
            ctx.io.to(landlord.socketId).emit('yourHand', landlord.hand);
        }
        ctx.io.to(this.id).emit('modeEvent', {
            gameType: 'doudizhu',
            type: 'landlordAssigned',
            landlordSeat: seatId,
            landlordName: landlord.name,
            bid: this.mode.baseBid,
            bottomCards: this.mode.bottomCards
        });
        this.gamePhase = 'playing';
        this.currentTurn = seatId;
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    _applyDouDizhuBid(ctx, player, rawBid, socket) {
        if (this.gamePhase !== 'bidding' || this.currentTurn !== player.id) {
            if (socket) socket.emit('error', 'Not your turn to bid');
            return;
        }
        const bid = Number(rawBid);
        if (![0, 1, 2, 3].includes(bid)) {
            if (socket) socket.emit('error', 'Bid must be 0, 1, 2, or 3');
            return;
        }
        if (bid > 0 && bid <= this.mode.highestBid) {
            if (socket) socket.emit('error', `Bid must be higher than ${this.mode.highestBid}`);
            return;
        }
        this.clearTurnTimer();
        player.bid = bid;
        this.mode.bidsCount += 1;
        if (bid > this.mode.highestBid) {
            this.mode.highestBid = bid;
            this.mode.highestBidder = player.id;
        }

        if (bid === 3 || this.mode.bidsCount >= 3) {
            const chosenSeat = this.mode.highestBidder !== null ? this.mode.highestBidder : this.mode.firstBidder;
            this._assignDouDizhuLandlord(ctx, chosenSeat, this.mode.highestBid || 1);
            return;
        }

        this.currentTurn = (this.currentTurn + 1) % 3;
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    _applyDouDizhuPlay(ctx, player, cards, socket) {
        if (this.gamePhase !== 'playing' || this.currentTurn !== player.id) {
            if (socket) socket.emit('error', 'Not your turn');
            return;
        }
        const prevCombo = this.mode.lastPlay ? this.mode.lastPlay.combo : null;
        const val = doudizhu.validatePlay(player.hand, cards, prevCombo);
        if (!val.ok) {
            if (socket) socket.emit('error', val.error);
            return;
        }
        this.clearTurnTimer();
        val.cards.forEach(played => {
            const idx = player.hand.findIndex(c => c.suit === played.suit && c.rank === played.rank);
            if (idx !== -1) player.hand.splice(idx, 1);
        });
        this.players.forEach(p => { p.passed = false; });
        this.mode.passCount = 0;
        this.mode.lastPlay = {
            playerId: player.id,
            playerName: player.name,
            cards: val.cards,
            combo: val.combo
        };

        if (player.id === this.mode.landlordSeat) this.mode.landlordPlays += 1;
        else this.mode.peasantPlays += 1;

        if (val.combo.isBomb) {
            this.mode.multiplier *= 2;
            ctx.io.to(this.id).emit('modeEvent', {
                gameType: 'doudizhu',
                type: val.combo.type,
                playerName: player.name,
                multiplier: this.mode.multiplier
            });
        }

        if (!player.isBot && player.socketId) ctx.io.to(player.socketId).emit('yourHand', player.hand);

        if (player.hand.length === 0) {
            const landlordWon = player.id === this.mode.landlordSeat;
            let spring = false;
            if (landlordWon && this.mode.peasantPlays === 0) {
                this.mode.multiplier *= 2;
                spring = true;
            } else if (!landlordWon && this.mode.landlordPlays <= 1) {
                this.mode.multiplier *= 2;
                spring = true;
            }
            const unit = this.mode.baseBid * this.mode.multiplier * 10;
            this.players.forEach(p => {
                const isL = p.id === this.mode.landlordSeat;
                const delta = landlordWon ? (isL ? unit * 2 : -unit) : (isL ? -unit * 2 : unit);
                p.roundScore = delta;
                p.score += delta;
            });
            ctx.io.to(this.id).emit('modeEvent', {
                gameType: 'doudizhu',
                type: 'roundWon',
                landlordWon,
                spring,
                multiplier: this.mode.multiplier,
                winnerName: player.name
            });
            this._concludeRound(ctx, this.roundNumber + 1 >= this.rules.targetScore);
            return;
        }

        this.currentTurn = (this.currentTurn + 1) % 3;
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    _applyDouDizhuPass(ctx, player, socket) {
        if (this.gamePhase !== 'playing' || this.currentTurn !== player.id) {
            if (socket) socket.emit('error', 'Not your turn');
            return;
        }
        if (!this.mode.lastPlay) {
            if (socket) socket.emit('error', 'Cannot pass on a free lead');
            return;
        }
        this.clearTurnTimer();
        player.passed = true;
        this.mode.passCount += 1;
        if (this.mode.passCount >= 2) {
            const leaderId = this.mode.lastPlay.playerId;
            this.mode.lastPlay = null;
            this.mode.passCount = 0;
            this.players.forEach(p => { p.passed = false; });
            this.currentTurn = leaderId;
        } else {
            this.currentTurn = (this.currentTurn + 1) % 3;
        }
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    // =========================================================================
    // 6. CHEAT / LIAR'S DECK (🤥 吹牛牌)
    // =========================================================================
    _startCheatRound(ctx) {
        const deck = cheat.createCheatDeck();
        for (let i = 0; i < deck.length; i++) this.players[i % 4].hand.push(deck[i]);
        this.players.forEach(p => cheat.sortHand(p.hand));

        this.mode = {
            activeClaimRank: null,
            centerPile: [],
            lastPlay: null,
            passCount: 0,
            pendingWinSeat: null,
            lastReveal: null
        };
        this.gamePhase = 'playing';
        this.currentTurn = this.roundNumber % 4;
        this.emitAllHands(ctx);
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    _applyCheatPlay(ctx, player, cards, declaredRank, socket) {
        if (this.gamePhase !== 'playing' || this.currentTurn !== player.id) {
            if (socket) socket.emit('error', 'Not your turn');
            return;
        }
        if (this.mode.pendingWinSeat !== null) {
            if (socket) socket.emit('error', 'Challenge or pass the winning play first');
            return;
        }
        const val = cheat.validatePlay(player.hand, cards, this.mode.activeClaimRank, declaredRank);
        if (!val.ok) {
            if (socket) socket.emit('error', val.error);
            return;
        }
        this.clearTurnTimer();
        val.cards.forEach(played => {
            const idx = player.hand.findIndex(c => c.suit === played.suit && c.rank === played.rank);
            if (idx !== -1) player.hand.splice(idx, 1);
        });
        this.players.forEach(p => { p.passed = false; });
        this.mode.activeClaimRank = val.claimRank;
        this.mode.centerPile.push(...val.cards);
        this.mode.passCount = 0;
        this.mode.lastReveal = null;
        this.mode.lastPlay = {
            playerId: player.id,
            playerName: player.name,
            cards: val.cards,
            claimRank: val.claimRank
        };

        if (!player.isBot && player.socketId) ctx.io.to(player.socketId).emit('yourHand', player.hand);

        if (player.hand.length === 0) {
            this.mode.pendingWinSeat = player.id;
        }

        ctx.io.to(this.id).emit('modeEvent', {
            gameType: 'cheat',
            type: 'playedFaceDown',
            playerName: player.name,
            count: val.cards.length,
            claimRank: val.claimRank,
            isFinalPlay: player.hand.length === 0
        });

        this.currentTurn = (this.currentTurn + 1) % 4;
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    _applyCheatChallenge(ctx, challenger, socket) {
        if (this.gamePhase !== 'playing' || !this.mode.lastPlay) {
            if (socket) socket.emit('error', 'Nothing to challenge');
            return;
        }
        if (this.mode.lastPlay.playerId === challenger.id) {
            if (socket) socket.emit('error', 'Cannot challenge yourself');
            return;
        }
        this.clearTurnTimer();
        const res = cheat.resolveChallenge(this.mode.lastPlay);
        const actor = this.players[res.actorId];
        const loser = res.isBluff ? actor : challenger;
        const nextLeader = res.isBluff ? challenger : actor;

        // Loser picks up entire center pile!
        loser.hand.push(...this.mode.centerPile);
        cheat.sortHand(loser.hand);
        if (!loser.isBot && loser.socketId) {
            ctx.io.to(loser.socketId).emit('yourHand', loser.hand);
        }

        const revealPayload = {
            challengerId: challenger.id,
            challengerName: challenger.name,
            actorId: actor.id,
            actorName: actor.name,
            claimRank: res.claimRank,
            revealedCards: res.revealedCards,
            isBluff: res.isBluff,
            pileSize: this.mode.centerPile.length,
            timestamp: Date.now()
        };

        this.mode.centerPile = [];
        this.mode.activeClaimRank = null;
        this.mode.lastPlay = null;
        this.mode.passCount = 0;
        this.mode.lastReveal = revealPayload;
        this.players.forEach(p => { p.passed = false; });

        ctx.io.to(this.id).emit('modeEvent', {
            gameType: 'cheat',
            type: 'challengeResolved',
            ...revealPayload
        });

        // If actor was on their final play and told the TRUTH -> instant victory!
        if (!res.isBluff && this.mode.pendingWinSeat === actor.id && actor.hand.length === 0) {
            this.mode.pendingWinSeat = null;
            this._finishCheatRound(ctx, actor.id);
            return;
        }

        this.mode.pendingWinSeat = null;
        this.currentTurn = nextLeader.id;
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    _applyCheatPass(ctx, player, socket) {
        if (this.gamePhase !== 'playing' || this.currentTurn !== player.id) {
            if (socket) socket.emit('error', 'Not your turn');
            return;
        }
        if (!this.mode.lastPlay) {
            if (socket) socket.emit('error', 'Cannot pass on a free lead');
            return;
        }
        this.clearTurnTimer();
        player.passed = true;
        this.mode.passCount += 1;

        // If someone reached 0 cards and all 3 opponents decline to challenge, winner wins!
        if (this.mode.pendingWinSeat !== null && this.mode.passCount >= 3) {
            const winSeat = this.mode.pendingWinSeat;
            this.mode.pendingWinSeat = null;
            this._finishCheatRound(ctx, winSeat);
            return;
        }

        if (this.mode.passCount >= 3) {
            // Everyone else passed -> discard pile, last player leads fresh!
            const leaderId = this.mode.lastPlay.playerId;
            this.mode.centerPile = [];
            this.mode.activeClaimRank = null;
            this.mode.lastPlay = null;
            this.mode.passCount = 0;
            this.players.forEach(p => { p.passed = false; });
            this.currentTurn = leaderId;
        } else {
            this.currentTurn = (this.currentTurn + 1) % 4;
        }
        this.emitState(ctx);
        this._scheduleActiveTurn(ctx);
    }

    _finishCheatRound(ctx, winnerId) {
        let total = 0;
        this.players.forEach(p => {
            if (p.id !== winnerId) {
                const pen = p.hand.length * 5;
                p.roundScore = -pen;
                p.score -= pen;
                total += pen;
            }
        });
        const winner = this.players[winnerId];
        winner.roundScore = total;
        winner.score += total;
        this._concludeRound(ctx, this.roundNumber + 1 >= this.rules.targetScore);
    }

    // =========================================================================
    // Unified Action Router + AI Turn Scheduler + Round/Match Conclusion
    // =========================================================================
    handleAction(ctx, player, action, payload = {}, socket = null) {
        if (this.paused) {
            if (socket) socket.emit('error', 'Game is paused');
            return;
        }
        if (this.status !== 'playing') {
            if (socket) socket.emit('error', 'Game is not in progress');
            return;
        }
        if (socket && player.isAutoPlay) {
            player.isAutoPlay = false;
        }

        if (this.gameType === 'gongzhu') {
            if (action === 'sell') return this._applyGongZhuSell(ctx, player, payload.cards);
            if (action === 'play') return this._applyGongZhuPlay(ctx, player, payload.card, socket);
        } else if (this.gameType === 'ohhell') {
            if (action === 'bid') return this._applyOhHellBid(ctx, player, payload.bid, socket);
            if (action === 'play') return this._applyOhHellPlay(ctx, player, payload.card, socket);
        } else if (this.gameType === 'spades') {
            if (action === 'bid') return this._applySpadesBid(ctx, player, payload.bid, socket);
            if (action === 'play') return this._applySpadesPlay(ctx, player, payload.card, socket);
        } else if (this.gameType === 'bigtwo') {
            if (action === 'play') return this._applyBigTwoPlay(ctx, player, payload.cards, socket);
            if (action === 'pass') return this._applyBigTwoPass(ctx, player, socket);
            if (action === 'hint' && socket) {
                const move = bigtwo.chooseAiMove(player.hand, this.mode.lastPlay?.combo || null, this.mode.mustIncludeD3);
                socket.emit('modeHint', { gameType: 'bigtwo', ...move });
                return;
            }
        } else if (this.gameType === 'doudizhu') {
            if (action === 'bid') return this._applyDouDizhuBid(ctx, player, payload.bid, socket);
            if (action === 'play') return this._applyDouDizhuPlay(ctx, player, payload.cards, socket);
            if (action === 'pass') return this._applyDouDizhuPass(ctx, player, socket);
            if (action === 'hint' && socket) {
                const move = doudizhu.chooseAiMove(player.hand, this.mode.lastPlay?.combo || null);
                socket.emit('modeHint', { gameType: 'doudizhu', ...move });
                return;
            }
        } else if (this.gameType === 'cheat') {
            if (action === 'play') return this._applyCheatPlay(ctx, player, payload.cards, payload.claimRank, socket);
            if (action === 'pass') return this._applyCheatPass(ctx, player, socket);
            if (action === 'challenge') return this._applyCheatChallenge(ctx, player, socket);
        }
    }

    onToggleAutoPlay(ctx, player) {
        if (this.status !== 'playing') return;
        if (this.gameType === 'gongzhu' && this.gamePhase === 'selling' && !player.hasSold && player.isAutoPlay) {
            this._scheduleGongZhuSelling(ctx);
            return;
        }
        if (this.currentTurn === player.id) {
            this._scheduleActiveTurn(ctx);
        }
    }

    _executeAiTurn(ctx, player) {
        if (this.status !== 'playing' || this.currentTurn !== player.id) return;

        if (this.gameType === 'gongzhu' && this.gamePhase === 'playing') {
            const card = gongzhu.chooseAiPlay(player.hand, this.mode.currentTrick, player.takenCards);
            return this._applyGongZhuPlay(ctx, player, card, null);
        }
        if (this.gameType === 'ohhell') {
            if (this.gamePhase === 'bidding') {
                const forbidden = ohhell.getForbiddenBid(this.mode.bidsPlaced, this.mode.handSize, 4);
                const bid = ohhell.chooseAiBid(player.hand, this.mode.trumpSuit, this.mode.handSize, forbidden);
                return this._applyOhHellBid(ctx, player, bid, null);
            }
            if (this.gamePhase === 'playing') {
                const card = ohhell.chooseAiPlay(player.hand, this.mode.currentTrick, this.mode.trumpSuit, player.bid, player.tricksWon);
                return this._applyOhHellPlay(ctx, player, card, null);
            }
        }
        if (this.gameType === 'spades') {
            if (this.gamePhase === 'bidding') {
                const partner = this.players[(player.id + 2) % 4];
                const bid = spades.chooseAiBid(player.hand, partner ? partner.bid : null);
                return this._applySpadesBid(ctx, player, bid, null);
            }
            if (this.gamePhase === 'playing') {
                const card = spades.chooseAiPlay(player.hand, this.mode.currentTrick, this.mode.spadesBroken, player, this.players);
                return this._applySpadesPlay(ctx, player, card, null);
            }
        }
        if (this.gameType === 'bigtwo' && this.gamePhase === 'playing') {
            const move = bigtwo.chooseAiMove(player.hand, this.mode.lastPlay?.combo || null, this.mode.mustIncludeD3);
            if (move.action === 'play') return this._applyBigTwoPlay(ctx, player, move.cards, null);
            return this._applyBigTwoPass(ctx, player, null);
        }
        if (this.gameType === 'doudizhu') {
            if (this.gamePhase === 'bidding') {
                const bid = doudizhu.chooseAiBid(player.hand, this.mode.highestBid);
                return this._applyDouDizhuBid(ctx, player, bid, null);
            }
            if (this.gamePhase === 'playing') {
                const lp = this.mode.lastPlay;
                const isTeammateWinning = Boolean(
                    lp &&
                    player.id !== this.mode.landlordSeat &&
                    lp.playerId !== this.mode.landlordSeat
                );
                const lpLeft = lp ? this.players[lp.playerId].hand.length : 10;
                const move = doudizhu.chooseAiMove(player.hand, lp?.combo || null, {
                    isTeammateWinning,
                    lastPlayerCardsLeft: lpLeft
                });
                if (move.action === 'play') return this._applyDouDizhuPlay(ctx, player, move.cards, null);
                return this._applyDouDizhuPass(ctx, player, null);
            }
        }
        if (this.gameType === 'cheat' && this.gamePhase === 'playing') {
            const move = cheat.chooseAiMove(player.hand, {
                activeClaimRank: this.mode.activeClaimRank,
                lastPlay: this.mode.lastPlay,
                pendingWinSeat: this.mode.pendingWinSeat
            });
            if (move.action === 'challenge') return this._applyCheatChallenge(ctx, player, null);
            if (move.action === 'play') return this._applyCheatPlay(ctx, player, move.cards, move.claimRank, null);
            return this._applyCheatPass(ctx, player, null);
        }
    }

    _scheduleActiveTurn(ctx) {
        this.clearTurnTimer();
        if (this.status !== 'playing' || (this.gamePhase !== 'playing' && this.gamePhase !== 'bidding')) return;
        const active = this.players[this.currentTurn];
        if (!active) return;

        if (active.isBot || active.isAutoPlay) {
            const delay = Math.max(20, ctx.config.botThinkDelayMs);
            this.scheduleTimer(() => {
                if (this.status !== 'playing' || this.currentTurn !== active.id) return;
                this._executeAiTurn(ctx, active);
            }, delay);
            return;
        }

        if (ctx.config.turnTimeoutMs > 0) {
            this.scheduleTurnTimer(() => {
                if (this.status !== 'playing' || this.currentTurn !== active.id) return;
                active.isAutoPlay = true;
                ctx.io.to(this.id).emit('autoPlayNotice', {
                    playerId: active.id,
                    username: active.username,
                    enabled: true
                });
                this._executeAiTurn(ctx, active);
            }, ctx.config.turnTimeoutMs);
        }
    }

    _concludeRound(ctx, isGameOver) {
        this.clearTurnTimer();
        this.roundHistory.push({
            round: this.roundNumber + 1,
            scores: this.players.map(p => ({
                name: p.name,
                username: p.username,
                roundScore: p.roundScore,
                totalScore: p.score
            }))
        });

        if (!isGameOver) {
            this.roundNumber += 1;
            this.gamePhase = 'waiting_next_round';
            this.emitState(ctx);
            this.scheduleTimer(() => {
                if (this.status === 'playing' && this.isFull()) {
                    this.startRound(ctx);
                }
            }, Math.max(50, ctx.config.nextRoundDelayMs));
            return;
        }

        // Match Finished -> Higher score wins across all 6 new games!
        this.gamePhase = 'finished';
        const sorted = [...this.players].sort((a, b) => b.score - a.score);
        const topScore = sorted[0].score;
        const rankedResults = sorted.map((p, idx) => ({
            player: p,
            name: p.name,
            username: p.username,
            score: p.score,
            teamId: this.gameType === 'spades' ? spades.getTeamId(p.id) : null,
            rank: p.score === topScore ? 1 : idx + 1,
            isWinner: p.score === topScore,
            isBust: false,
            isBot: Boolean(p.isBot),
            shotMoon: false,
            eloAfter: p.elo ?? 1200,
            eloDelta: 0,
            tier: getEloTier(p.elo ?? 1200),
            title: {
                icon: p.score === topScore ? '🏆' : this.meta.icon,
                zh: p.score === topScore ? `${this.meta.shortZh}冠军` : `${this.meta.shortZh}牌友`,
                en: p.score === topScore ? `${this.meta.shortEn} Champ` : `${this.meta.shortEn} Player`
            }
        }));

        this.emitState(ctx);
        const publicResults = rankedResults.map(({ player, ...rest }) => rest);
        ctx.io.to(this.id).emit('gameOver', publicResults);
        ctx.io.to(this.id).emit('matchSummary', {
            roomName: `${this.meta.icon} ${this.name}`,
            gameType: this.gameType,
            results: publicResults,
            highlights: [],
            eloApplied: false,
            lastRoundReview: null
        });

        this.shuffleSeatsForNextGame();
        this.status = 'waiting';
        this.gamePhase = 'waiting';
        ctx.io.to(this.id).emit('roomState', this.getRoomState());
        ctx.broadcastLobbyRooms();

        this.scheduleTimer(() => {
            if (ctx.rooms[this.id] === this && this.isFull() && this.status === 'waiting') {
                ctx.scheduleAutoStart(this);
            }
        }, ctx.config.gameOverRestartDelayMs);
    }
}

module.exports = MultiGameRoom;
