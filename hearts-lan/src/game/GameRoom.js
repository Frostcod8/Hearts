const { createRoundMemory } = require('./ai');
const { createMatchStats, computeCosmetics } = require('./rivalry');
const { createRoundReviewLog } = require('./review');
const {
    getTeamScores,
    normalizeTargetScore,
    normalizeSeriesLength,
    createSeriesState,
    buildSeriesSummary
} = require('./variants');

function createBotAvatar(bgTop, bgBottom, ringColor, svgInner) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${bgTop}"/><stop offset="100%" stop-color="${bgBottom}"/></linearGradient></defs><circle cx="50" cy="50" r="49" fill="url(#bg)"/><circle cx="50" cy="50" r="46" fill="none" stroke="${ringColor}" stroke-opacity="0.5" stroke-width="2"/>${svgInner}</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

const BOT_PROFILES = [
    {
        name: 'AI Alpha',
        avatar: createBotAvatar(
            '#1d3557',
            '#0d1b2a',
            '#7dd3fc',
            '<path d="M22 88 C25 69 36 63 50 63 C64 63 75 69 78 88 Z" fill="#334155"/><rect x="47" y="14" width="6" height="10" rx="2" fill="#e5c266"/><circle cx="50" cy="13" r="4" fill="#38bdf8"/><rect x="26" y="25" width="48" height="38" rx="11" fill="#cbd5e1" stroke="#64748b" stroke-width="2"/><rect x="32" y="34" width="36" height="13" rx="6" fill="#0f172a"/><circle cx="42" cy="40.5" r="3.4" fill="#38bdf8"/><circle cx="58" cy="40.5" r="3.4" fill="#38bdf8"/><rect x="41" y="53" width="18" height="4" rx="2" fill="#64748b"/>'
        )
    },
    {
        name: 'AI Nova',
        avatar: createBotAvatar(
            '#3b2848',
            '#1d1326',
            '#f0c969',
            '<path d="M21 88 C24 68 35 62 50 62 C65 62 76 68 79 88 Z" fill="#23314c"/><polygon points="43,66 50,74 57,66 50,62" fill="#d93829"/><polygon points="24,42 28,16 44,32" fill="#d96b27"/><polygon points="76,42 72,16 56,32" fill="#d96b27"/><polygon points="28,38 31,22 41,33" fill="#ffe2c4"/><polygon points="72,38 69,22 59,33" fill="#ffe2c4"/><path d="M24 46 C24 30 76 30 76 46 C76 61 61 69 50 69 C39 69 24 61 24 46 Z" fill="#e67e22"/><path d="M26 49 C33 50 40 57 50 69 C60 57 67 50 74 49 C72 62 60 69 50 69 C40 69 28 62 26 49 Z" fill="#fff7ec"/><circle cx="39" cy="48" r="3" fill="#1d222b"/><circle cx="61" cy="48" r="3" fill="#1d222b"/><circle cx="61" cy="48" r="7" fill="none" stroke="#f2cc68" stroke-width="2"/><polygon points="46,56 54,56 50,61" fill="#1d222b"/>'
        )
    },
    {
        name: 'AI Sage',
        avatar: createBotAvatar(
            '#2b1f44',
            '#160f26',
            '#d7b56d',
            '<path d="M23 88 C26 67 36 60 50 60 C64 60 74 67 77 88 Z" fill="#4c356b"/><polygon points="27,36 31,20 43,31" fill="#6b4e8c"/><polygon points="73,36 69,20 57,31" fill="#6b4e8c"/><ellipse cx="50" cy="49" rx="23" ry="20" fill="#7c5ca1"/><circle cx="40" cy="47" r="9" fill="#f7f2e4"/><circle cx="60" cy="47" r="9" fill="#f7f2e4"/><circle cx="40" cy="47" r="9" fill="none" stroke="#f0c451" stroke-width="2"/><circle cx="60" cy="47" r="9" fill="none" stroke="#f0c451" stroke-width="2"/><line x1="49" y1="47" x2="51" y2="47" stroke="#f0c451" stroke-width="2"/><circle cx="40" cy="47" r="3.4" fill="#1d1826"/><circle cx="60" cy="47" r="3.4" fill="#1d1826"/><polygon points="46,53 54,53 50,60" fill="#f39c12"/>'
        )
    }
];

class GameRoom {
    constructor(id, name, hostId, options = {}) {
        this.id = id;
        this.name = name;
        this.hostId = hostId;
        this.gameType = 'hearts';
        this.maxPlayers = 4;
        this.password = typeof options.password === 'string' ? options.password : '';
        this.isPrivate = Boolean(options.isPrivate);
        this.rules = {
            targetScore: normalizeTargetScore(options.targetScore, 100),
            seriesLength: normalizeSeriesLength(options.seriesLength),
            jackOfDiamonds: Boolean(options.jackOfDiamonds),
            aiDifficulty: options.aiDifficulty === 'casual' ? 'casual' : 'expert',
            exactReset: Boolean(options.exactReset),
            allowDouble: Boolean(options.allowDouble),
            secretBounty: Boolean(options.secretBounty),
            chaosMode: Boolean(options.chaosMode),
            teamMode: Boolean(options.teamMode)
        };

        this.players = [null, null, null, null]; // Fixed 4 seats
        this.status = 'waiting'; // waiting, playing

        // Game State
        this.deck = [];
        this.currentTrick = [];
        this.lastTrick = null;
        this.trickStarter = -1;
        this.currentTurn = -1;
        this.turnDeadline = null;
        this.turnStartedAt = null;
        this.gamePhase = 'waiting';
        this.passDirection = 0;
        this.heartsBroken = false;
        this.roundNumber = 0;
        this.tricksPlayed = 0;
        this.moonShooterId = null;
        this.moonThreat = null;
        this.roundMemory = createRoundMemory();
        this.roundHistory = [];
        this.matchStats = createMatchStats();
        this.roundReviewLog = createRoundReviewLog();
        this.lastRoundReview = null;
        this.readyNextSet = new Set();

        // Phase 3 Round Variant State
        this.chaosEvent = null;
        this.doubledCards = { SQ: null, DJ: null };
        this.pendingDoubleHolders = new Map();
        this.bounties = new Map();
        this.roundStartLeaderId = null;
        this.lastTrickPenalty = 0;

        // Pre-round Trash-Talk Flags, Spectator ♠Q Guess & Multi-Game Series State
        this.roundFlags = new Map();
        this.roundQsTakenBy = null;
        this.roundQsFedBy = null;
        this.spectatorGuesses = new Map();
        this.spectatorGuessResolved = false;
        this.series = createSeriesState(this.rules.seriesLength);

        // Pause state
        this.paused = false;
        this.pausedBy = null;
        this.pausedAt = null;

        // Tracked timers so resets, pauses, and cleanups never leave orphaned callbacks
        this.timers = new Map();
        this.pausedTimers = [];
        this.turnTimer = null;
        this.turnTimerFn = null;
        this.pausedTurnRemainingMs = null;
        this.abandonedTimer = null;
    }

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
        if (
            this.paused ||
            this.status !== 'playing' ||
            this.gamePhase === 'finished' ||
            this.gamePhase === 'resolving_moon'
        ) {
            return false;
        }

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
            this.pausedTimers.push({
                fn: entry.fn,
                remainingMs: Math.max(50, entry.expiresAt - now)
            });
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
            const remainingMs = this.pausedTurnRemainingMs;
            this.turnTimerFn = null;
            this.pausedTurnRemainingMs = null;
            this.scheduleTurnTimer(fn, remainingMs);
        }

        const queued = this.pausedTimers;
        this.pausedTimers = [];
        queued.forEach(item => {
            this.scheduleTimer(item.fn, item.remainingMs);
        });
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

    seatCount() {
        return this.players.filter(p => p !== null).length;
    }

    humanCount() {
        return this.players.filter(p => p !== null && !p.isBot).length;
    }

    botCount() {
        return this.players.filter(p => p !== null && p.isBot).length;
    }

    connectedCount() {
        return this.players.filter(p => p !== null && !p.isBot && p.connected).length;
    }

    isFull() {
        return this.players.every(p => p !== null);
    }

    isEmpty() {
        return this.humanCount() === 0;
    }

    findSeatIndexByUsername(username) {
        return this.players.findIndex(p => p && p.username === username);
    }

    findPlayerByUsername(username) {
        return this.players.find(p => p && p.username === username) || null;
    }

    findPlayerBySocketId(socketId) {
        return this.players.find(p => p && !p.isBot && p.socketId === socketId) || null;
    }

    seatPlayerRandomly(socketId, username, avatar = null) {
        const emptyIndices = [];
        this.players.forEach((p, i) => {
            if (p === null) emptyIndices.push(i);
        });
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
            isAutoPlay: false,
            hand: [],
            score: 0,
            roundScore: 0,
            penaltyPoints: 0,
            takenCards: [],
            passedCards: null,
            isProcessingTurn: false,
            connected: true,
            shotMoonInMatch: false
        };
        this.players[targetSeat] = player;
        return player;
    }

    addBot() {
        const emptyIndices = [];
        this.players.forEach((p, i) => {
            if (p === null) emptyIndices.push(i);
        });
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
            isAutoPlay: false,
            hand: [],
            score: 0,
            roundScore: 0,
            penaltyPoints: 0,
            takenCards: [],
            passedCards: null,
            isProcessingTurn: false,
            connected: true,
            shotMoonInMatch: false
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
                if (this.players[i] && this.players[i].isBot) {
                    index = i;
                    break;
                }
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
            const nextHumanHost = this.players.find(p => p !== null && !p.isBot);
            this.hostId = nextHumanHost ? nextHumanHost.username : null;
        }
        return seatIndex;
    }

    swapSeat(username, targetSeat) {
        if (this.status !== 'waiting') return false;
        const seatNum = Number(targetSeat);
        if (!Number.isInteger(seatNum) || seatNum < 0 || seatNum > 3) return false;
        const currentSeat = this.findSeatIndexByUsername(username);
        if (currentSeat === -1 || currentSeat === seatNum) return false;

        const movingPlayer = this.players[currentSeat];
        const occupant = this.players[seatNum];
        this.players[seatNum] = movingPlayer;
        movingPlayer.id = seatNum;
        this.players[currentSeat] = occupant;
        if (occupant) occupant.id = currentSeat;
        return true;
    }

    updateRules(options = {}) {
        if (this.status !== 'waiting' || !options || typeof options !== 'object') return false;
        const nextSeriesLen = normalizeSeriesLength(options.seriesLength);
        this.rules = {
            targetScore: normalizeTargetScore(options.targetScore, 100),
            seriesLength: nextSeriesLen,
            jackOfDiamonds: Boolean(options.jackOfDiamonds),
            aiDifficulty: options.aiDifficulty === 'casual' ? 'casual' : 'expert',
            exactReset: Boolean(options.exactReset),
            allowDouble: Boolean(options.allowDouble),
            secretBounty: Boolean(options.secretBounty),
            chaosMode: Boolean(options.chaosMode),
            teamMode: Boolean(options.teamMode)
        };
        this.series = createSeriesState(nextSeriesLen);
        const botElo = this.rules.aiDifficulty === 'casual' ? 1050 : 1250;
        this.players.forEach(p => {
            if (p && p.isBot) {
                p.elo = botElo;
                p.cosmetics = computeCosmetics({ elo: botElo });
            }
        });
        return true;
    }

    resetGameState() {
        this.clearTimers();
        this.status = 'waiting';
        this.deck = [];
        this.currentTrick = [];
        this.lastTrick = null;
        this.trickStarter = -1;
        this.currentTurn = -1;
        this.turnStartedAt = null;
        this.gamePhase = 'waiting';
        this.passDirection = 0;
        this.heartsBroken = false;
        this.roundNumber = 0;
        this.tricksPlayed = 0;
        this.moonShooterId = null;
        this.moonThreat = null;
        this.roundMemory = createRoundMemory();
        this.roundHistory = [];
        this.matchStats = createMatchStats();
        this.roundReviewLog = createRoundReviewLog();
        this.lastRoundReview = null;
        this.readyNextSet.clear();
        this.chaosEvent = null;
        this.doubledCards = { SQ: null, DJ: null };
        this.pendingDoubleHolders.clear();
        this.bounties.clear();
        this.roundStartLeaderId = null;
        this.lastTrickPenalty = 0;
        this.roundFlags.clear();
        this.roundQsTakenBy = null;
        this.roundQsFedBy = null;
        this.spectatorGuesses.clear();
        this.spectatorGuessResolved = false;
        this.series = createSeriesState(this.rules.seriesLength);

        this.players.forEach(p => {
            if (!p) return;
            p.hand = [];
            p.score = 0;
            p.roundScore = 0;
            p.penaltyPoints = 0;
            p.takenCards = [];
            p.passedCards = null;
            p.isProcessingTurn = false;
            p.isAutoPlay = false;
            p.shotMoonInMatch = false;
        });
    }

    shuffleSeatsForNextGame() {
        const seated = this.players.filter(p => p !== null);
        seated.forEach(p => {
            p.score = 0;
            p.roundScore = 0;
            p.penaltyPoints = 0;
            p.hand = [];
            p.takenCards = [];
            p.passedCards = null;
            p.isProcessingTurn = false;
            p.isAutoPlay = false;
            p.shotMoonInMatch = false;
        });

        // In 2v2 team mode, preserve chosen seat pairings across rematches!
        if (!this.rules.teamMode) {
            for (let i = seated.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [seated[i], seated[j]] = [seated[j], seated[i]];
            }
            this.players = [null, null, null, null];
            seated.forEach((p, index) => {
                p.id = index;
                this.players[index] = p;
            });
        }

        this.matchStats = createMatchStats();
        this.roundReviewLog = createRoundReviewLog();
        this.lastRoundReview = null;
        this.readyNextSet.clear();
        this.turnStartedAt = null;
        this.chaosEvent = null;
        this.doubledCards = { SQ: null, DJ: null };
        this.pendingDoubleHolders.clear();
        this.bounties.clear();
        this.roundStartLeaderId = null;
        this.lastTrickPenalty = 0;
        this.roundFlags.clear();
        this.roundQsTakenBy = null;
        this.roundQsFedBy = null;
        this.spectatorGuesses.clear();
        this.spectatorGuessResolved = false;
    }

    getSpectatorGuessSummary() {
        const counts = [0, 0, 0, 0];
        for (const entry of this.spectatorGuesses.values()) {
            if (Number.isInteger(entry.targetSeat) && entry.targetSeat >= 0 && entry.targetSeat < 4) {
                counts[entry.targetSeat] += 1;
            }
        }
        return {
            total: this.spectatorGuesses.size,
            counts,
            closed: this.spectatorGuessResolved || this.tricksPlayed >= 5 || this.roundQsTakenBy !== null,
            resolvedVictimSeat: this.roundQsTakenBy
        };
    }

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
            series: buildSeriesSummary(this.series),
            players: this.players.map(p => (p
                ? {
                    name: p.name,
                    score: p.score,
                    avatar: p.avatar,
                    username: p.username,
                    elo: p.elo ?? 1200,
                    cosmetics: p.cosmetics || null,
                    connected: p.connected,
                    isBot: Boolean(p.isBot),
                    isAutoPlay: Boolean(p.isAutoPlay)
                }
                : null)),
            botCount: this.botCount(),
            readyNextUsers: Array.from(this.readyNextSet),
            status: this.status,
            paused: Boolean(this.paused)
        };
    }

    getPublicState() {
        return {
            gameType: this.gameType,
            maxPlayers: this.maxPlayers,
            players: this.players.map(p => (p
                ? {
                    id: p.id,
                    name: p.name,
                    avatar: p.avatar,
                    username: p.username,
                    elo: p.elo ?? 1200,
                    cosmetics: p.cosmetics || null,
                    score: p.score,
                    roundScore: p.roundScore,
                    hasPassed: Boolean(p.passedCards),
                    cardCount: p.hand.length,
                    connected: p.connected,
                    isBot: Boolean(p.isBot),
                    isAutoPlay: Boolean(p.isAutoPlay)
                }
                : null)),
            currentTrick: this.currentTrick,
            lastTrick: this.lastTrick,
            currentTurn: this.currentTurn,
            turnDeadline: this.turnDeadline,
            paused: Boolean(this.paused),
            pausedBy: this.pausedBy,
            pausedTurnRemainingMs: this.pausedTurnRemainingMs,
            gamePhase: this.gamePhase,
            passDirection: this.passDirection,
            heartsBroken: this.heartsBroken,
            moonThreat: this.moonThreat,
            roundNumber: this.roundNumber,
            tricksPlayed: this.tricksPlayed,
            rules: this.rules,
            series: buildSeriesSummary(this.series),
            roundFlags: Array.from(this.roundFlags.values()),
            spectatorGuessSummary: this.getSpectatorGuessSummary(),
            chaosEvent: this.chaosEvent,
            doubledCards: this.doubledCards,
            teamScores: this.rules.teamMode ? getTeamScores(this.players) : null,
            roundHistory: this.roundHistory,
            lastRoundReview: this.lastRoundReview,
            readyNextCount: this.readyNextSet.size
        };
    }
}

module.exports = GameRoom;
