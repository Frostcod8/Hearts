const { createRoundMemory } = require('./ai');

const BOT_PROFILES = [
    { name: 'AI Alpha', emoji: '🤖', bg: '#e3f2fd' },
    { name: 'AI Nova', emoji: '🦊', bg: '#fff3e0' },
    { name: 'AI Sage', emoji: '🦉', bg: '#f3e5f5' }
];

function createBotAvatar(emoji, bg) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="${bg}"/><text x="50" y="62" font-size="52" text-anchor="middle">${emoji}</text></svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

class GameRoom {
    constructor(id, name, hostId, options = {}) {
        this.id = id;
        this.name = name;
        this.hostId = hostId;
        this.password = typeof options.password === 'string' ? options.password : '';
        this.isPrivate = Boolean(options.isPrivate);
        this.rules = {
            targetScore: Number(options.targetScore) === 50 ? 50 : 100,
            jackOfDiamonds: Boolean(options.jackOfDiamonds),
            aiDifficulty: options.aiDifficulty === 'casual' ? 'casual' : 'expert'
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
        this.gamePhase = 'waiting';
        this.passDirection = 0;
        this.heartsBroken = false;
        this.roundNumber = 0;
        this.tricksPlayed = 0;
        this.moonShooterId = null;
        this.roundMemory = createRoundMemory();
        this.roundHistory = [];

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
            emoji: '🤖',
            bg: '#e8f5e9'
        };

        const targetSeat = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
        const botId = `bot_${profile.name.toLowerCase().replace(/\s+/g, '_')}_${targetSeat}`;
        const bot = {
            id: targetSeat,
            socketId: null,
            username: botId,
            name: profile.name,
            avatar: createBotAvatar(profile.emoji, profile.bg),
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
        if (this.hostId === username) {
            const nextHumanHost = this.players.find(p => p !== null && !p.isBot);
            this.hostId = nextHumanHost ? nextHumanHost.username : null;
        }
        return seatIndex;
    }

    resetGameState() {
        this.clearTimers();
        this.status = 'waiting';
        this.deck = [];
        this.currentTrick = [];
        this.lastTrick = null;
        this.trickStarter = -1;
        this.currentTurn = -1;
        this.gamePhase = 'waiting';
        this.passDirection = 0;
        this.heartsBroken = false;
        this.roundNumber = 0;
        this.tricksPlayed = 0;
        this.moonShooterId = null;
        this.roundMemory = createRoundMemory();
        this.roundHistory = [];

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

    getSummary() {
        return {
            id: this.id,
            name: this.name,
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
            hostId: this.hostId,
            hasPassword: Boolean(this.password),
            isPrivate: this.isPrivate,
            rules: this.rules,
            players: this.players.map(p => (p
                ? {
                    name: p.name,
                    score: p.score,
                    avatar: p.avatar,
                    username: p.username,
                    connected: p.connected,
                    isBot: Boolean(p.isBot),
                    isAutoPlay: Boolean(p.isAutoPlay)
                }
                : null)),
            botCount: this.botCount(),
            status: this.status,
            paused: Boolean(this.paused)
        };
    }

    getPublicState() {
        return {
            players: this.players.map(p => (p
                ? {
                    id: p.id,
                    name: p.name,
                    avatar: p.avatar,
                    username: p.username,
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
            roundNumber: this.roundNumber,
            tricksPlayed: this.tricksPlayed,
            rules: this.rules,
            roundHistory: this.roundHistory
        };
    }
}

module.exports = GameRoom;
