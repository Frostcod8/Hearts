class GameRoom {
    constructor(id, name, hostId) {
        this.id = id;
        this.name = name;
        this.hostId = hostId;
        this.players = [null, null, null, null]; // Fixed 4 seats
        this.status = 'waiting'; // waiting, playing

        // Game State
        this.deck = [];
        this.currentTrick = [];
        this.trickStarter = -1;
        this.currentTurn = -1;
        this.gamePhase = 'waiting'; // waiting, passing, playing, moon_decision, resolving_moon, waiting_next_round, finished
        this.passDirection = 0;
        this.heartsBroken = false;
        this.roundNumber = 0;
        this.tricksPlayed = 0;
        this.moonShooterId = null;

        // Tracked timers so resets and cleanups never leave orphaned callbacks
        this.timers = new Set();
        this.abandonedTimer = null;
    }

    scheduleTimer(fn, delayMs) {
        const handle = setTimeout(() => {
            this.timers.delete(handle);
            fn();
        }, delayMs);
        this.timers.add(handle);
        return handle;
    }

    clearTimers() {
        for (const handle of this.timers) {
            clearTimeout(handle);
        }
        this.timers.clear();
        this.clearAbandonedTimer();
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

    connectedCount() {
        return this.players.filter(p => p !== null && p.connected).length;
    }

    isFull() {
        return this.players.every(p => p !== null);
    }

    isEmpty() {
        return this.players.every(p => p === null);
    }

    findSeatIndexByUsername(username) {
        return this.players.findIndex(p => p && p.username === username);
    }

    findPlayerByUsername(username) {
        return this.players.find(p => p && p.username === username) || null;
    }

    findPlayerBySocketId(socketId) {
        return this.players.find(p => p && p.socketId === socketId) || null;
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
            hand: [],
            score: 0,
            roundScore: 0,
            takenCards: [],
            passedCards: null,
            isProcessingTurn: false,
            connected: true,
            shotMoonInMatch: false
        };
        this.players[targetSeat] = player;
        return player;
    }

    removePlayerByUsername(username) {
        const seatIndex = this.findSeatIndexByUsername(username);
        if (seatIndex === -1) return -1;

        this.players[seatIndex] = null;
        if (this.hostId === username) {
            const nextHost = this.players.find(p => p !== null);
            this.hostId = nextHost ? nextHost.username : null;
        }
        return seatIndex;
    }

    resetGameState() {
        this.clearTimers();
        this.status = 'waiting';
        this.deck = [];
        this.currentTrick = [];
        this.trickStarter = -1;
        this.currentTurn = -1;
        this.gamePhase = 'waiting';
        this.passDirection = 0;
        this.heartsBroken = false;
        this.roundNumber = 0;
        this.tricksPlayed = 0;
        this.moonShooterId = null;

        this.players.forEach(p => {
            if (!p) return;
            p.hand = [];
            p.score = 0;
            p.roundScore = 0;
            p.takenCards = [];
            p.passedCards = null;
            p.isProcessingTurn = false;
            p.shotMoonInMatch = false;
        });
    }

    shuffleSeatsForNextGame() {
        const seated = this.players.filter(p => p !== null);
        seated.forEach(p => {
            p.score = 0;
            p.roundScore = 0;
            p.hand = [];
            p.takenCards = [];
            p.passedCards = null;
            p.isProcessingTurn = false;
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
            status: this.status
        };
    }

    getRoomState() {
        return {
            id: this.id,
            name: this.name,
            hostId: this.hostId,
            players: this.players.map(p => (p
                ? {
                    name: p.name,
                    score: p.score,
                    avatar: p.avatar,
                    username: p.username,
                    connected: p.connected
                }
                : null)),
            status: this.status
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
                    connected: p.connected
                }
                : null)),
            currentTrick: this.currentTrick,
            currentTurn: this.currentTurn,
            gamePhase: this.gamePhase,
            passDirection: this.passDirection,
            heartsBroken: this.heartsBroken,
            roundNumber: this.roundNumber,
            tricksPlayed: this.tricksPlayed
        };
    }
}

module.exports = GameRoom;
