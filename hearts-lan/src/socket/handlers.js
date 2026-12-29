const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const GameRoom = require('../game/GameRoom');
const { sanitizeString } = require('../utils/validation');
const {
    createDeck,
    sortHand,
    getCardPoints,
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

const ALLOWED_EMOTES = new Set([
    '👍 Nice!',
    '😱 Watch out!',
    '😈 Q♠ Incoming',
    '⚡ Hurry up!',
    '🌙 Shoot the Moon!',
    '😂 GG'
]);

function logError(context, error, details = {}) {
    console.error(`[ERROR] ${context}:`, error?.message || error, details);
}

function registerSocketHandlers({ io, db, rooms, config }) {
    io.use((socket, next) => {
        const token = socket.handshake.auth && socket.handshake.auth.token;
        if (!token) {
            return next(new Error('Authentication required'));
        }
        jwt.verify(token, config.jwtSecret, (err, decoded) => {
            if (err) return next(new Error('Authentication error'));
            socket.user = decoded;
            return next();
        });
    });

    function getRoomListSummary() {
        return Object.values(rooms).map(room => room.getSummary());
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
                'SELECT username, wins, games_played, shoot_moons, busts FROM users WHERE username = ?',
                [username]
            );
            if (!row) return;

            const rankRow = await db.get(
                'SELECT COUNT(*) + 1 AS rank FROM users WHERE wins > ?',
                [row.wins]
            );

            const payload = {
                rank: rankRow ? rankRow.rank : '-',
                wins: row.wins,
                games_played: row.games_played,
                shoot_moons: row.shoot_moons,
                busts: row.busts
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
            const row = await db.get('SELECT avatar FROM users WHERE username = ?', [username]);
            if (row && row.avatar) {
                const seated = room.findPlayerByUsername(username);
                if (seated) {
                    seated.avatar = row.avatar;
                    io.to(room.id).emit('roomState', room.getRoomState());
                }
            }
        } catch (err) {
            logError('loadAvatarIntoSeat', err, { username, roomId: room.id });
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
                startRound(room);
            }
        }, countdownSec * 1000);
    }

    function findTwoOfClubs(room) {
        room.players.forEach((p, index) => {
            if (p && p.hand.some(c => c.suit === 'C' && c.rank === '2')) {
                room.trickStarter = index;
                room.currentTurn = index;
            }
        });
    }

    function scheduleBotPasses(room) {
        const bots = room.players.filter(p => p && p.isBot && !p.passedCards);
        bots.forEach((bot, idx) => {
            const delay = Math.max(20, config.botThinkDelayMs + idx * Math.min(200, config.botThinkDelayMs));
            room.scheduleTimer(() => {
                if (rooms[room.id] !== room || room.status !== 'playing' || room.gamePhase !== 'passing') {
                    return;
                }
                if (bot.passedCards) return;
                const selected = choosePassCards(bot.hand);
                applyPassCards(room, bot, selected, null);
            }, delay);
        });
    }

    function scheduleBotTurnIfNeeded(room) {
        if (rooms[room.id] !== room || room.status !== 'playing' || room.gamePhase !== 'playing') {
            return;
        }
        if (room.currentTrick.length >= 4) return;

        const actor = room.players[room.currentTurn];
        if (!actor || !actor.isBot) return;

        room.scheduleTimer(() => {
            if (rooms[room.id] !== room || room.status !== 'playing' || room.gamePhase !== 'playing') {
                return;
            }
            if (room.currentTurn !== actor.id || room.currentTrick.length >= 4) return;

            try {
                const chosenCard = choosePlayCard({
                    hand: actor.hand,
                    currentTrick: room.currentTrick,
                    heartsBroken: room.heartsBroken,
                    tricksPlayed: room.tricksPlayed,
                    playerId: actor.id,
                    players: room.players,
                    roundMemory: room.roundMemory
                });
                applyPlayCard(room, actor, chosenCard, null);
            } catch (err) {
                logError('botPlayCard', err, { roomId: room.id, bot: actor.name });
            }
        }, config.botThinkDelayMs);
    }

    function scheduleBotMoonDecision(room, shooter) {
        room.scheduleTimer(() => {
            if (rooms[room.id] !== room || room.gamePhase !== 'moon_decision' || room.moonShooterId !== shooter.id) {
                return;
            }
            const choice = chooseMoonOption({
                players: room.players,
                shooterId: shooter.id,
                targetScore: config.targetScore
            });
            applyMoonChoice(room, shooter, choice, null).catch(err => {
                logError('botMoonChoice', err, { roomId: room.id, bot: shooter.name });
            });
        }, Math.max(config.botThinkDelayMs, 50));
    }

    function startRound(room) {
        if (!room.isFull() || room.status !== 'playing') return;

        room.deck = createDeck();
        room.players.forEach(p => {
            p.hand = [];
            p.roundScore = 0;
            p.takenCards = [];
            p.passedCards = null;
            p.isProcessingTurn = false;
        });

        room.currentTrick = [];
        room.lastTrick = null;
        room.heartsBroken = false;
        room.tricksPlayed = 0;
        room.moonShooterId = null;
        room.roundMemory = createRoundMemory();

        for (let i = 0; i < 52; i++) {
            room.players[i % 4].hand.push(room.deck[i]);
        }

        room.players.forEach(p => sortHand(p.hand));

        const passMode = room.roundNumber % 4;
        room.passDirection = passMode;

        if (passMode === 3) {
            room.gamePhase = 'playing';
            findTwoOfClubs(room);
        } else {
            room.gamePhase = 'passing';
            room.currentTurn = -1;
        }

        io.to(room.id).emit('gameState', room.getPublicState());
        room.players.forEach(p => {
            if (!p.isBot && p.socketId) {
                io.to(p.socketId).emit('yourHand', p.hand);
            }
        });

        if (room.gamePhase === 'passing') {
            scheduleBotPasses(room);
        } else {
            scheduleBotTurnIfNeeded(room);
        }
    }

    function applyPlayCard(room, player, card, socket) {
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

        const validation = validatePlayCard({
            hand: player.hand,
            card,
            currentTrick: room.currentTrick,
            heartsBroken: room.heartsBroken,
            tricksPlayed: room.tricksPlayed
        });

        if (!validation.ok) {
            player.isProcessingTurn = false;
            if (socket) socket.emit('error', validation.error);
            return;
        }

        const leadSuit = room.currentTrick.length > 0 ? room.currentTrick[0].card.suit : null;
        const playedCard = validation.card;
        player.hand = player.hand.filter(
            c => !(c.suit === playedCard.suit && c.rank === playedCard.rank)
        );
        room.currentTrick.push({ playerId: player.id, card: playedCard });
        recordPlayInMemory(room.roundMemory, player.id, playedCard, leadSuit);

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
            io.to(room.id).emit('gameState', room.getPublicState());
            scheduleBotTurnIfNeeded(room);
        } else {
            io.to(room.id).emit('gameState', room.getPublicState());
            player.isProcessingTurn = false;

            room.scheduleTimer(() => {
                if (rooms[room.id] !== room || room.status !== 'playing' || !room.isFull()) {
                    return;
                }
                if (room.currentTrick.length !== 4) return;

                const trickLeadSuit = room.currentTrick[0].card.suit;
                const winnerId = getTrickWinner(room.currentTrick, trickLeadSuit);
                const winner = room.players[winnerId];
                if (!winner) return;

                let points = 0;
                let hasQS = false;
                const trickSnapshot = room.currentTrick.map(play => {
                    points += getCardPoints(play.card);
                    if (play.card.suit === 'S' && play.card.rank === 'Q') hasQS = true;
                    winner.takenCards.push(play.card);
                    const p = room.players[play.playerId];
                    return {
                        playerId: play.playerId,
                        name: p ? p.name : `Seat ${play.playerId + 1}`,
                        card: play.card
                    };
                });

                winner.roundScore += points;
                room.tricksPlayed += 1;
                room.lastTrick = {
                    cards: trickSnapshot,
                    winnerId,
                    winnerName: winner.name,
                    points
                };

                if (hasQS) {
                    io.to(room.id).emit('effect', { type: 'queenSpades' });
                }

                room.currentTrick = [];
                room.currentTurn = winnerId;

                if (room.tricksPlayed >= 13) {
                    endRound(room);
                } else {
                    io.to(room.id).emit('gameState', room.getPublicState());
                    scheduleBotTurnIfNeeded(room);
                }
            }, config.trickDelayMs);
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
            applyPlayCard(room, player, card, socket);
        } catch (error) {
            logError('handlePlayCard', error, { playerId: player?.id, card });
            if (player) player.isProcessingTurn = false;
            socket.emit('error', 'Failed to play card');
        }
    }

    function applyPassCards(room, player, cards, socket) {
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

        player.passedCards = validation.cards;
        if (socket) socket.emit('passAccepted');

        const allPassed = room.players.every(p => p && p.passedCards && p.passedCards.length === 3);
        if (!allPassed) {
            io.to(room.id).emit('gameState', room.getPublicState());
            return;
        }

        // Exchange passed cards simultaneously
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
                io.to(p.socketId).emit('yourHand', p.hand);
            }
        });

        room.gamePhase = 'playing';
        findTwoOfClubs(room);
        io.to(room.id).emit('gameState', room.getPublicState());
        scheduleBotTurnIfNeeded(room);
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
        if (choice !== 'subtract' && choice !== 'add') {
            if (socket) socket.emit('error', 'Invalid moon choice');
            return;
        }
        if (room.gamePhase !== 'moon_decision') {
            if (socket) socket.emit('error', 'Not in moon decision phase');
            return;
        }
        if (room.moonShooterId !== player.id || player.roundScore !== 26) {
            if (socket) socket.emit('error', 'You did not shoot the moon');
            return;
        }

        room.gamePhase = 'resolving_moon';
        room.moonShooterId = null;

        if (choice === 'subtract') {
            player.roundScore = -26;
        } else {
            player.roundScore = 0;
            room.players.forEach(p => {
                if (p && p.id !== player.id) {
                    p.roundScore = 26;
                }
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

        const shooter = room.players.find(p => p && p.roundScore === 26);
        if (shooter) {
            shooter.shotMoonInMatch = true;
            room.gamePhase = 'moon_decision';
            room.moonShooterId = shooter.id;
            io.to(room.id).emit('gameState', room.getPublicState());
            io.to(room.id).emit('effect', { type: 'shootMoon' });
            if (shooter.isBot) {
                scheduleBotMoonDecision(room, shooter);
            } else if (shooter.socketId) {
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

    async function persistMatchResults(rankedResults) {
        for (const entry of rankedResults) {
            if (!entry.username || entry.player?.isBot || entry.player?.isGuest) continue;
            try {
                await db.run(
                    'UPDATE users SET games_played = games_played + 1, wins = wins + ?, busts = busts + ? WHERE username = ?',
                    [entry.isWinner ? 1 : 0, entry.isBust ? 1 : 0, entry.username]
                );
                await db.run(
                    'INSERT INTO match_history (username, score, rank, shot_moon) VALUES (?, ?, ?, ?)',
                    [entry.username, entry.score, entry.rank, entry.shotMoon ? 1 : 0]
                );
            } catch (err) {
                logError('persistMatchResults', err, { username: entry.username });
            }
        }
    }

    async function finalizeRound(room) {
        if (!room.isFull() || room.status !== 'playing') return;

        let gameOver = false;
        room.players.forEach(p => {
            p.score += p.roundScore;
            if (p.score >= config.targetScore) gameOver = true;
        });

        // Record round history snapshot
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

            const rankedResults = rankPlayers(room.players, config.targetScore);
            const publicResults = rankedResults.map(entry => ({
                name: entry.name,
                username: entry.username,
                score: entry.score,
                rank: entry.rank,
                isWinner: entry.isWinner,
                isBot: Boolean(entry.player?.isBot)
            }));

            await persistMatchResults(rankedResults);

            io.to(room.id).emit('gameState', room.getPublicState());
            io.to(room.id).emit('gameOver', publicResults);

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

        socket.on('createRoom', (roomName) => {
            try {
                const cleanRoomName = sanitizeString(roomName, config.roomNameMaxLength) || `${username}'s Room`;

                const existingHosted = Object.values(rooms).find(r => r.hostId === username);
                if (existingHosted) {
                    return socket.emit('error', 'You already have an active room');
                }

                const existingSeated = findRoomByUsername(username);
                if (existingSeated) {
                    return socket.emit('error', 'You are already in a room');
                }

                const roomId = `room_${crypto.randomUUID().slice(0, 8)}`;
                const room = new GameRoom(roomId, cleanRoomName, username);
                rooms[roomId] = room;
                broadcastLobbyRooms();
                socket.emit('roomCreated', roomId);
            } catch (error) {
                logError('createRoom', error, { username });
                socket.emit('error', 'Failed to create room');
            }
        });

        socket.on('joinRoom', (roomId) => {
            try {
                if (typeof roomId !== 'string' || !roomId.startsWith('room_')) {
                    return socket.emit('error', 'Invalid room ID');
                }

                const room = rooms[roomId];
                if (!room) {
                    return socket.emit('error', 'Room not found');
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

                let player = room.findPlayerByUsername(username);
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
                        if (room.gamePhase === 'moon_decision' && room.moonShooterId === player.id) {
                            socket.emit('shootTheMoonOption');
                        }
                    }
                } else if (room.isFull() && room.status === 'waiting') {
                    scheduleAutoStart(room);
                }
            } catch (error) {
                logError('joinRoom', error, { username, roomId });
                socket.emit('error', 'Failed to join room');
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
                startRound(room);
            } catch (error) {
                logError('startGame', error, { username, roomId });
                socket.emit('error', 'Failed to start game');
            }
        });

        socket.on('playCard', (card) => handlePlayCard(socket, card));
        socket.on('passCards', (cards) => handlePassCards(socket, cards));
        socket.on('chooseMoonOption', (choice) => handleMoonChoice(socket, choice));

        socket.on('disconnect', () => {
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

    return { notifyAvatarUpdated };
}

module.exports = { registerSocketHandlers, ALLOWED_EMOTES };
