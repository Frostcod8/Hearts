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

function logError(context, error, details = {}) {
    console.error(`[ERROR] ${context}:`, error?.message || error, details);
}

function registerSocketHandlers({ io, db, rooms, config }) {
    // JWT Auth Middleware for Socket.IO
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

    async function sendUserStats(targetSocketIdOrSocket, username) {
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

    async function loadAvatarIntoSeat(room, username) {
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
        room.heartsBroken = false;
        room.tricksPlayed = 0;
        room.moonShooterId = null;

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
            io.to(p.socketId).emit('yourHand', p.hand);
        });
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
            if (room.status !== 'playing' || room.gamePhase !== 'playing') {
                return socket.emit('error', 'Game is not in playing phase');
            }
            if (room.currentTrick.length >= 4) {
                return socket.emit('error', 'Trick is full');
            }
            if (player.id !== room.currentTurn) {
                return socket.emit('error', 'Not your turn');
            }
            if (player.isProcessingTurn) {
                return socket.emit('error', 'Please wait for previous action to complete');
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
                return socket.emit('error', validation.error);
            }

            const playedCard = validation.card;
            player.hand = player.hand.filter(
                c => !(c.suit === playedCard.suit && c.rank === playedCard.rank)
            );
            room.currentTrick.push({ playerId: player.id, card: playedCard });

            if (playedCard.suit === 'H' && !room.heartsBroken) {
                room.heartsBroken = true;
                io.to(room.id).emit('effect', { type: 'heartsBroken' });
            }

            io.to(player.socketId).emit('yourHand', player.hand);

            if (room.currentTrick.length < 4) {
                room.currentTurn = (room.currentTurn + 1) % 4;
                player.isProcessingTurn = false;
                io.to(room.id).emit('gameState', room.getPublicState());
            } else {
                io.to(room.id).emit('gameState', room.getPublicState());
                player.isProcessingTurn = false;

                room.scheduleTimer(() => {
                    if (rooms[room.id] !== room || room.status !== 'playing' || !room.isFull()) {
                        return;
                    }
                    if (room.currentTrick.length !== 4) return;

                    const leadSuit = room.currentTrick[0].card.suit;
                    const winnerId = getTrickWinner(room.currentTrick, leadSuit);
                    const winner = room.players[winnerId];
                    if (!winner) return;

                    let points = 0;
                    let hasQS = false;
                    room.currentTrick.forEach(play => {
                        points += getCardPoints(play.card);
                        if (play.card.suit === 'S' && play.card.rank === 'Q') hasQS = true;
                        winner.takenCards.push(play.card);
                    });
                    winner.roundScore += points;
                    room.tricksPlayed += 1;

                    if (hasQS) {
                        io.to(room.id).emit('effect', { type: 'queenSpades' });
                    }

                    room.currentTrick = [];
                    room.currentTurn = winnerId;

                    if (room.tricksPlayed >= 13) {
                        endRound(room);
                    } else {
                        io.to(room.id).emit('gameState', room.getPublicState());
                    }
                }, config.trickDelayMs);
            }
        } catch (error) {
            logError('handlePlayCard', error, { playerId: player?.id, card });
            if (player) player.isProcessingTurn = false;
            socket.emit('error', 'Failed to play card');
        }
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
            if (room.status !== 'playing' || room.gamePhase !== 'passing') {
                return socket.emit('error', 'Not in passing phase');
            }
            if (player.passedCards) {
                return socket.emit('error', 'You have already passed cards');
            }

            const validation = validatePassCards(player.hand, cards);
            if (!validation.ok) {
                return socket.emit('error', validation.error);
            }

            player.passedCards = validation.cards;
            socket.emit('passAccepted');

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
                io.to(p.socketId).emit('yourHand', p.hand);
            });

            room.gamePhase = 'playing';
            findTwoOfClubs(room);
            io.to(room.id).emit('gameState', room.getPublicState());
        } catch (error) {
            logError('handlePassCards', error, { playerId: player?.id });
            socket.emit('error', 'Failed to pass cards');
        }
    }

    async function handleMoonChoice(socket, choice) {
        let player = null;
        try {
            if (choice !== 'subtract' && choice !== 'add') {
                return socket.emit('error', 'Invalid moon choice');
            }

            const found = findRoomAndPlayerBySocket(socket.id);
            const room = found.room;
            player = found.player;

            if (!room || !player) {
                return socket.emit('error', 'Player not in a room');
            }
            if (room.gamePhase !== 'moon_decision') {
                return socket.emit('error', 'Not in moon decision phase');
            }
            if (room.moonShooterId !== player.id || player.roundScore !== 26) {
                return socket.emit('error', 'You did not shoot the moon');
            }

            // Guard against duplicate clicks immediately before awaiting anything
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

            await updateShootMoonStat(player.username);
            await finalizeRound(room);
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
            io.to(shooter.socketId).emit('shootTheMoonOption');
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
            if (!entry.username) continue;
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

        if (gameOver) {
            room.gamePhase = 'finished';

            // Snapshot final rankings and scores BEFORE resetting player state
            const rankedResults = rankPlayers(room.players, config.targetScore);
            const publicResults = rankedResults.map(entry => ({
                name: entry.name,
                username: entry.username,
                score: entry.score,
                rank: entry.rank,
                isWinner: entry.isWinner
            }));

            await persistMatchResults(rankedResults);

            io.to(room.id).emit('gameState', room.getPublicState());
            io.to(room.id).emit('gameOver', publicResults);

            // Refresh stats for all connected players in the room
            for (const p of room.players) {
                if (p && p.connected) {
                    sendUserStats(p.socketId, p.username);
                }
            }

            // Prepare next match with shuffled seats
            room.shuffleSeatsForNextGame();
            room.status = 'waiting';
            room.gamePhase = 'waiting';
            room.currentTrick = [];
            room.currentTurn = -1;
            room.tricksPlayed = 0;

            io.to(room.id).emit('roomState', room.getRoomState());
            broadcastLobbyRooms();

            // Auto-start new game if all 4 players stay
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

    // Connection handler
    io.on('connection', (socket) => {
        const username = socket.user.username;
        console.log('User connected:', username);

        socket.join('lobby');
        sendRoomList(socket);
        sendUserStats(socket, username);

        // Notify user if they have an active playing game to rejoin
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

                // Prevent being seated in two rooms simultaneously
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
                    }
                } else {
                    // Reconnecting to existing seat
                    player.socketId = socket.id;
                    player.connected = true;
                    room.clearAbandonedTimer();
                }

                if (player) {
                    loadAvatarIntoSeat(room, username);
                }

                io.to(roomId).emit('roomState', room.getRoomState());
                broadcastLobbyRooms();

                // Restore full live game state for reconnecting players or spectators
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
                if (!player || player.socketId !== socket.id) continue;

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

                    // Clean up abandoned playing rooms if everyone disconnects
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

module.exports = { registerSocketHandlers };
