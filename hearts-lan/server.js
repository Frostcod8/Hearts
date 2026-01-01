const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const db = require('./database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const GameRoom = require('./GameRoom');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const JWT_SECRET = 'your-secret-key';

// Utility Functions for Validation
function isValidCard(card) {
    if (!card || typeof card !== 'object') return false;
    const validSuits = ['C', 'D', 'S', 'H'];
    const validRanks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    return validSuits.includes(card.suit) && validRanks.includes(card.rank) && typeof card.value === 'number';
}

function isValidCardArray(cards, expectedLength = null) {
    if (!Array.isArray(cards)) return false;
    if (expectedLength !== null && cards.length !== expectedLength) return false;
    return cards.every(isValidCard);
}

function sanitizeString(str, maxLength = 50) {
    if (typeof str !== 'string') return '';
    return str.trim().slice(0, maxLength);
}

function logError(context, error, details = {}) {
    console.error(`[ERROR] ${context}:`, error.message || error, details);
}

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// Auth Routes (Keep existing)
app.post('/api/register', (req, res) => {
    const { username, password } = req.body;

    // Input validation
    if (!username || !password) return res.status(400).json({ error: 'Missing fields' });

    const cleanUsername = sanitizeString(username, 15);
    const cleanPassword = sanitizeString(password, 100);

    if (cleanUsername.length < 3) return res.status(400).json({ error: 'Username must be at least 3 characters' });
    if (cleanPassword.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
    if (!/^[a-zA-Z0-9_]+$/.test(cleanUsername)) return res.status(400).json({ error: 'Username can only contain letters, numbers, and underscores' });

    const hash = bcrypt.hashSync(cleanPassword, 10);
    db.run('INSERT INTO users (username, password_hash) VALUES (?, ?)', [cleanUsername, hash], function (err) {
        if (err) return res.status(400).json({ error: 'Username already exists' });
        res.json({ success: true });
    });
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    db.get('SELECT * FROM users WHERE username = ?', [username], (err, row) => {
        if (err || !row) return res.status(400).json({ error: 'Invalid credentials' });
        if (bcrypt.compareSync(password, row.password_hash)) {
            const token = jwt.sign({ id: row.id, username: row.username }, JWT_SECRET);
            res.json({ success: true, token, user: row });
        } else {
            res.status(400).json({ error: 'Invalid credentials' });
        }
    });
});

app.get('/api/profile/:username', (req, res) => {
    const { username } = req.params;
    db.get('SELECT username, avatar FROM users WHERE username = ?', [username], (err, row) => {
        if (err || !row) return res.status(404).json({ error: 'User not found' });
        res.json({ user: row });
    });
});

app.post('/api/updateAvatar', (req, res) => {
    const { username, avatar } = req.body;
    if (!username || !avatar) return res.status(400).json({ error: 'Missing fields' });

    // Validate avatar data (must be data URI and reasonable size)
    if (typeof avatar !== 'string' || avatar.length > 100000) {
        return res.status(400).json({ error: 'Invalid avatar data' });
    }

    db.run('UPDATE users SET avatar = ? WHERE username = ?', [avatar, username], function (err) {
        if (err) return res.status(500).json({ error: 'Database error' });

        // Update avatar in active rooms
        for (const roomId in rooms) {
            const room = rooms[roomId];
            const player = room.players.find(p => p && p.username === username);
            if (player) {
                player.avatar = avatar;
                io.to(roomId).emit('roomState', getRoomState(room)); // Notify room
            }
        }
        res.json({ success: true });
    });
});

app.get('/api/history/:username', (req, res) => {
    const { username } = req.params;
    db.all('SELECT * FROM match_history WHERE username = ? ORDER BY match_date DESC LIMIT 20', [username], (err, rows) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        res.json({ history: rows });
    });
});

// Auth Middleware
io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (token) {
        jwt.verify(token, JWT_SECRET, (err, decoded) => {
            if (err) return next(new Error('Authentication error'));
            socket.user = decoded;
            next();
        });
    } else {
        next(new Error('Authentication required'));
    }
});

// Room Manager State
const rooms = {}; // roomId -> GameRoom instance

// Game Constants & Helpers (Moved from old server.js, adapted for Room)
const SUITS = ['C', 'D', 'S', 'H'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

function createDeck() {
    const d = [];
    for (const suit of SUITS) {
        for (const rank of RANKS) {
            d.push({ suit, rank, value: RANKS.indexOf(rank) });
        }
    }
    for (let i = d.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
}

function getCardPoints(card) {
    if (card.suit === 'S' && card.rank === 'Q') return 13;
    if (card.suit === 'H') return 1;
    return 0;
}

function getTrickWinner(trick, leadSuit) {
    let winnerIndex = -1;
    let highestValue = -1;
    trick.forEach((play, index) => {
        if (play.card.suit === leadSuit) {
            if (play.card.value > highestValue) {
                highestValue = play.card.value;
                winnerIndex = index;
            }
        }
    });
    return trick[winnerIndex].playerId;
}

// Socket Logic
io.on('connection', (socket) => {
    console.log('User connected:', socket.user.username);

    // Join Lobby
    socket.join('lobby');
    sendRoomList(socket);
    sendUserStats(socket, socket.user.username);

    // Create Room
    socket.on('createRoom', (roomName) => {
        try {
            // Validate room name
            const cleanRoomName = sanitizeString(roomName, 30) || `${socket.user.username}'s Room`;

            // Check if user already has a room
            const existingRoom = Object.values(rooms).find(r => r.hostId === socket.user.username);
            if (existingRoom) {
                return socket.emit('error', 'You already have an active room');
            }

            const roomId = 'room_' + Date.now();
            const room = new GameRoom(roomId, cleanRoomName, socket.user.username);
            rooms[roomId] = room;
            io.to('lobby').emit('roomList', getRoomListSummary());
            socket.emit('roomCreated', roomId);
        } catch (error) {
            logError('createRoom', error, { username: socket.user.username });
            socket.emit('error', 'Failed to create room');
        }
    });

    // Join Room (Auto-sit in random empty seat)
    socket.on('joinRoom', (roomId) => {
        try {
            // Validate roomId
            if (typeof roomId !== 'string' || !roomId.startsWith('room_')) {
                return socket.emit('error', 'Invalid room ID');
            }

            const room = rooms[roomId];
            if (!room) return socket.emit('error', 'Room not found');

            socket.leave('lobby');
            socket.join(roomId);

            // Check if already seated (reconnect)
            let seatIndex = room.players.findIndex(p => p && p.username === socket.user.username);

            if (seatIndex === -1) {
                // Find random empty seat
                const emptyIndices = [];
                room.players.forEach((p, i) => {
                    if (p === null) emptyIndices.push(i);
                });

                if (emptyIndices.length > 0) {
                    const randomIndex = Math.floor(Math.random() * emptyIndices.length);
                    const targetSeat = emptyIndices[randomIndex];

                    room.players[targetSeat] = {
                        id: targetSeat,
                        socketId: socket.id,
                        username: socket.user.username,
                        name: socket.user.username,
                        avatar: null, // Will fetch below
                        hand: [],
                        score: 0,
                        roundScore: 0,
                        takenCards: [],
                        passedCards: null,
                        isProcessingTurn: false
                    };

                    // Fetch avatar from DB
                    db.get('SELECT avatar FROM users WHERE username = ?', [socket.user.username], (err, row) => {
                        if (!err && row && row.avatar) {
                            if (room.players[targetSeat]) {
                                room.players[targetSeat].avatar = row.avatar;
                                io.to(roomId).emit('roomState', getRoomState(room));
                            }
                        }
                    });
                }
            } else {
                // Reconnect
                room.players[seatIndex].socketId = socket.id;
                // Fetch avatar in case it changed
                db.get('SELECT avatar FROM users WHERE username = ?', [socket.user.username], (err, row) => {
                    if (!err && row && row.avatar) {
                        if (room.players[seatIndex]) {
                            room.players[seatIndex].avatar = row.avatar;
                            io.to(roomId).emit('roomState', getRoomState(room));
                        }
                    }
                });
            }

            socket.emit('roomState', getRoomState(room));
            io.to('lobby').emit('roomList', getRoomListSummary());
            io.to(roomId).emit('roomState', getRoomState(room));

            // Auto-start game when room is full
            const allSeated = room.players.every(p => p !== null);
            if (allSeated && room.status === 'waiting') {
                // Give players a moment to see everyone joined
                io.to(roomId).emit('gameStarting', { countdown: 3 });
                setTimeout(() => {
                    // Double-check room is still full and waiting
                    if (room.players.every(p => p !== null) && room.status === 'waiting') {
                        room.status = 'playing';
                        room.roundNumber = 0;
                        startRound(room);
                    }
                }, 3000);
            }
        } catch (error) {
            logError('joinRoom', error, { username: socket.user.username, roomId });
            socket.emit('error', 'Failed to join room');
        }
    });

    // Removed sitDown event listener

    // Leave Room / Stand Up
    socket.on('leaveRoom', (roomId) => {
        const room = rooms[roomId];
        if (room) {
            // Remove from seat if seated
            const seatIndex = room.players.findIndex(p => p && p.username === socket.user.username);
            if (seatIndex !== -1) {
                if (room.status === 'playing') {
                    // Handle disconnect during game? For now, just mark disconnected or keep seat?
                    // Let's remove for simplicity in this refactor step, but ideal is persist.
                    // But if they leave explicitly, we remove.
                    room.players[seatIndex] = null;
                    room.status = 'waiting'; // Reset to waiting if player leaves?
                    io.to(roomId).emit('reset', 'Player left, game reset.');
                } else {
                    room.players[seatIndex] = null;
                }
            }
            io.to(roomId).emit('roomState', getRoomState(room));
        }
        socket.leave(roomId);
        socket.join('lobby');
        sendRoomList(socket);
    });

    // Start Game
    socket.on('startGame', (roomId) => {
        try {
            const room = rooms[roomId];
            if (!room) return socket.emit('error', 'Room not found');
            if (room.hostId !== socket.user.username) return socket.emit('error', 'Only host can start game');
            if (room.status === 'playing') return socket.emit('error', 'Game already in progress');
            if (room.players.some(p => p === null)) return socket.emit('error', 'Room not full');

            room.status = 'playing';
            room.roundNumber = 0;
            startRound(room);
        } catch (error) {
            logError('startGame', error, { username: socket.user.username, roomId });
            socket.emit('error', 'Failed to start game');
        }
    });

    // Game Actions
    socket.on('playCard', (card) => handlePlayCard(socket, card));
    socket.on('passCards', (cards) => handlePassCards(socket, cards));
    socket.on('chooseMoonOption', (choice) => handleMoonChoice(socket, choice));

    socket.on('disconnect', () => {
        // Find which room user was in
        for (const roomId in rooms) {
            const room = rooms[roomId];
            const seatIndex = room.players.findIndex(p => p && p.username === socket.user.username);
            if (seatIndex !== -1) {
                if (room.status === 'waiting') {
                    room.players[seatIndex] = null;
                    io.to(roomId).emit('roomState', getRoomState(room));
                    io.to('lobby').emit('roomList', getRoomListSummary());
                } else {
                    // In game disconnect - Preserve seat
                    console.log(`Player ${socket.user.username} disconnected from ${roomId} (Game in progress)`);
                    if (room.players[seatIndex]) {
                        room.players[seatIndex].connected = false;
                    }
                    // Notify others? Maybe not necessary to interrupt flow, 
                    // or emit a 'userDisconnected' event if we want to show a specialized UI.
                }
            }
        }
    });
});

// Game Logic Handlers
function startRound(room) {
    room.deck = createDeck();
    room.players.forEach(p => {
        p.hand = [];
        p.roundScore = 0;
        p.takenCards = [];
        p.passedCards = null;
    });
    room.currentTrick = [];
    room.heartsBroken = false;
    room.gamePhase = 'waiting'; // Temp

    // Deal
    for (let i = 0; i < 52; i++) {
        room.players[i % 4].hand.push(room.deck[i]);
    }
    // Sort
    room.players.forEach(p => {
        p.hand.sort((a, b) => {
            if (a.suit === b.suit) return a.value - b.value;
            return SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit);
        });
    });

    const passMode = room.roundNumber % 4;
    room.passDirection = passMode;

    if (passMode === 3) {
        room.gamePhase = 'playing';
        findTwoOfClubs(room);
    } else {
        room.gamePhase = 'passing';
    }

    io.to(room.id).emit('gameState', getPublicState(room));
    room.players.forEach(p => {
        io.to(p.socketId).emit('yourHand', p.hand);
    });
}

function findTwoOfClubs(room) {
    room.players.forEach((p, index) => {
        const has2C = p.hand.find(c => c.suit === 'C' && c.rank === '2');
        if (has2C) {
            room.trickStarter = index;
            room.currentTurn = index;
        }
    });
}

function handlePlayCard(socket, card) {
    try {
        // Validate card input
        if (!isValidCard(card)) {
            return socket.emit('error', 'Invalid card data');
        }

        // Find room
        let room = null;
        let player = null;
        for (const rId in rooms) {
            const r = rooms[rId];
            const p = r.players.find(pl => pl && pl.socketId === socket.id);
            if (p) {
                room = r;
                player = p;
                break;
            }
        }
        if (!room || !player) return socket.emit('error', 'Player not in a room');

        if (room.gamePhase !== 'playing') return socket.emit('error', 'Game is not in playing phase');
        if (room.currentTrick.length >= 4) return socket.emit('error', 'Trick is full');
        if (player.id !== room.currentTurn) return socket.emit('error', 'Not your turn');
        if (player.isProcessingTurn) return socket.emit('error', 'Please wait for previous action to complete');

        player.isProcessingTurn = true;

        // Verify player has the card
        const hasCard = player.hand.some(c => c.suit === card.suit && c.rank === card.rank);
        if (!hasCard) {
            player.isProcessingTurn = false;
            return socket.emit('error', 'You do not have this card');
        }
        // Validation (Copy logic)
        const leadCard = room.currentTrick.length > 0 ? room.currentTrick[0].card : null;
        if (leadCard) {
            const hasSuit = player.hand.some(c => c.suit === leadCard.suit);
            if (hasSuit && card.suit !== leadCard.suit) {
                socket.emit('error', `Must follow suit (${leadCard.suit})`);
                player.isProcessingTurn = false;
                return;
            }
        } else {
            if (card.suit === 'H' && !room.heartsBroken) {
                const onlyHearts = player.hand.every(c => c.suit === 'H');
                if (!onlyHearts) {
                    socket.emit('error', 'Hearts not broken yet!');
                    player.isProcessingTurn = false;
                    return;
                }
            }
            if (player.hand.length === 13 && (card.suit !== 'C' || card.rank !== '2')) {
                const has2C = player.hand.find(c => c.suit === 'C' && c.rank === '2');
                if (has2C && (card.suit !== 'C' || card.rank !== '2')) {
                    socket.emit('error', 'Must start with 2 of Clubs');
                    player.isProcessingTurn = false;
                    return;
                }
            }
        }

        if (room.players[0].hand.length === 13) {
            const points = getCardPoints(card);
            if (points > 0) {
                const hasNonPointCards = player.hand.some(c => getCardPoints(c) === 0);
                if (hasNonPointCards) {
                    socket.emit('error', 'Cannot play points on first trick');
                    player.isProcessingTurn = false;
                    return;
                }
            }
        }

        player.hand = player.hand.filter(c => !(c.suit === card.suit && c.rank === card.rank));
        room.currentTrick.push({ playerId: player.id, card });

        // Heart Broken Effect
        if (card.suit === 'H' && !room.heartsBroken) {
            room.heartsBroken = true;
            io.to(room.id).emit('effect', { type: 'heartsBroken' });
        }

        io.to(player.socketId).emit('yourHand', player.hand);

        if (room.currentTrick.length < 4) {
            room.currentTurn = (room.currentTurn + 1) % 4;
            player.isProcessingTurn = false;
            io.to(room.id).emit('gameState', getPublicState(room));
        } else {
            io.to(room.id).emit('gameState', getPublicState(room));
            player.isProcessingTurn = false;

            setTimeout(() => {
                const leadSuit = room.currentTrick[0].card.suit;
                const winnerId = getTrickWinner(room.currentTrick, leadSuit);
                const winner = room.players.find(p => p.id === winnerId); // id matches index

                let points = 0;
                let hasQS = false;
                room.currentTrick.forEach(play => {
                    points += getCardPoints(play.card);
                    if (play.card.suit === 'S' && play.card.rank === 'Q') hasQS = true;
                    winner.takenCards.push(play.card);
                });
                winner.roundScore += points;

                if (hasQS) {
                    io.to(room.id).emit('effect', { type: 'queenSpades' });
                }

                room.currentTrick = [];
                room.currentTurn = winnerId;

                if (room.players[0].hand.length === 0) {
                    endRound(room);
                } else {
                    io.to(room.id).emit('gameState', getPublicState(room));
                }
            }, 1500);
        }
    } catch (error) {
        logError('handlePlayCard', error, { playerId: player.id, card });
        if (player) player.isProcessingTurn = false;
        socket.emit('error', 'Failed to play card');
    }
}

function handlePassCards(socket, cards) {
    try {
        // Validate input
        if (!isValidCardArray(cards, 3)) {
            return socket.emit('error', 'Must pass exactly 3 valid cards');
        }

        let room, player;
        for (const rId in rooms) {
            const r = rooms[rId];
            const p = r.players.find(pl => pl && pl.socketId === socket.id);
            if (p) { room = r; player = p; break; }
        }
        if (!room || !player) return socket.emit('error', 'Player not in a room');
        if (room.gamePhase !== 'passing') return socket.emit('error', 'Not in passing phase');

        // Verify player has all the cards
        const hasAllCards = cards.every(card =>
            player.hand.some(c => c.suit === card.suit && c.rank === card.rank)
        );
        if (!hasAllCards) {
            return socket.emit('error', 'You do not have all these cards');
        }

        // Check for duplicates
        const cardSet = new Set(cards.map(c => `${c.suit}-${c.rank}`));
        if (cardSet.size !== 3) {
            return socket.emit('error', 'Cannot pass duplicate cards');
        }

        player.passedCards = cards;

        // Check all passed
        const allPassed = room.players.every(p => p.passedCards && p.passedCards.length === 3);
        if (!allPassed) {
            io.to(room.id).emit('gameState', getPublicState(room));
            return;
        }

        // Process Pass
        const passedCardsMap = {};
        room.players.forEach((p, i) => {
            let targetIndex;
            if (room.passDirection === 0) targetIndex = (i + 1) % 4;
            else if (room.passDirection === 1) targetIndex = (i + 3) % 4;
            else if (room.passDirection === 2) targetIndex = (i + 2) % 4;

            if (!passedCardsMap[targetIndex]) passedCardsMap[targetIndex] = [];
            passedCardsMap[targetIndex].push(...p.passedCards);

            p.passedCards.forEach(c => {
                p.hand = p.hand.filter(h => !(h.suit === c.suit && h.rank === c.rank));
            });
        });

        room.players.forEach((p, i) => {
            p.hand.push(...passedCardsMap[i]);
            p.hand.sort((a, b) => {
                if (a.suit === b.suit) return a.value - b.value;
                return SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit);
            });
            p.passedCards = null;
            io.to(p.socketId).emit('yourHand', p.hand);
        });

        room.gamePhase = 'playing';
        findTwoOfClubs(room);
        io.to(room.id).emit('gameState', getPublicState(room));
    } catch (error) {
        logError('handlePassCards', error, { playerId: player?.id });
        socket.emit('error', 'Failed to pass cards');
    }
}

function handleMoonChoice(socket, choice) {
    try {
        // Validate choice
        if (choice !== 'subtract' && choice !== 'add') {
            return socket.emit('error', 'Invalid moon choice');
        }

        let room, player;
        for (const rId in rooms) {
            const r = rooms[rId];
            const p = r.players.find(pl => pl && pl.socketId === socket.id);
            if (p) { room = r; player = p; break; }
        }
        if (!room || !player) return socket.emit('error', 'Player not in a room');
        if (room.gamePhase !== 'moon_decision') return socket.emit('error', 'Not in moon decision phase');
        if (player.roundScore !== 26) return socket.emit('error', 'You did not shoot the moon');

        if (choice === 'subtract') {
            player.roundScore = -26;
            updateStats(player, false, true, false);
        } else {
            player.roundScore = 0;
            room.players.forEach(p => {
                if (p.id !== player.id) p.roundScore = 26;
            });
            updateStats(player, false, true, false);
        }
        finalizeRound(room);
    } catch (error) {
        logError('handleMoonChoice', error, { playerId: player?.id, choice });
        socket.emit('error', 'Failed to process moon choice');
    }
}

function endRound(room) {
    const shooter = room.players.find(p => p.roundScore === 26);
    if (shooter) {
        room.gamePhase = 'moon_decision';
        io.to(room.id).emit('gameState', getPublicState(room));
        // Visual effect for everyone
        io.to(room.id).emit('effect', { type: 'shootMoon' });
        // Option for shooter
        io.to(shooter.socketId).emit('shootTheMoonOption');
        return;
    }
    finalizeRound(room);
}

function finalizeRound(room) {
    let gameOver = false;
    room.players.forEach(p => {
        p.score += p.roundScore;
        if (p.score >= 100) gameOver = true;
    });

    if (gameOver) {
        room.gamePhase = 'finished';
        const minScore = Math.min(...room.players.map(p => p.score));
        room.players.forEach(p => {
            const isWinner = p.score === minScore;
            const isBust = p.score >= 100;
            updateStats(p, isWinner, false, isBust);
            saveMatchHistory(p, room.players.length); // Assuming rank calc needed
        });

        // Save Match History more accurately
        // Rank players
        const ranked = [...room.players].sort((a, b) => a.score - b.score);
        ranked.forEach((p, index) => {
            saveMatchHistory(p, index + 1);
        });

        // Shuffle Seats for Next Game
        const currentPlayers = room.players.filter(p => p !== null);

        // Reset player state
        currentPlayers.forEach(p => {
            p.score = 0;
            p.roundScore = 0;
            p.hand = [];
            p.takenCards = [];
            p.passedCards = null;
        });

        // Fisher-Yates Shuffle
        for (let i = currentPlayers.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [currentPlayers[i], currentPlayers[j]] = [currentPlayers[j], currentPlayers[i]];
        }

        // Reassign to room seats
        room.players = [null, null, null, null];
        currentPlayers.forEach((p, i) => {
            p.id = i;
            room.players[i] = p;
        });

        io.to(room.id).emit('gameState', getPublicState(room));
        io.to(room.id).emit('gameOver', ranked.map(p => ({ name: p.name, score: p.score })));

        // Update room state with new seats
        room.status = 'waiting';
        io.to(room.id).emit('roomState', getRoomState(room));
        io.to('lobby').emit('roomList', getRoomListSummary());

        // Auto-start new game if all players remain
        setTimeout(() => {
            // Check if room still has all 4 players and is in waiting state
            if (room.players.every(p => p !== null) && room.status === 'waiting') {
                io.to(room.id).emit('gameStarting', { countdown: 3 });
                setTimeout(() => {
                    // Double-check before starting
                    if (room.players.every(p => p !== null) && room.status === 'waiting') {
                        room.status = 'playing';
                        room.roundNumber = 0;
                        startRound(room);
                    }
                }, 3000);
            }
        }, 5000); // Wait 5 seconds to show game over results
    } else {
        room.roundNumber++;
        room.gamePhase = 'waiting_next_round';
        io.to(room.id).emit('gameState', getPublicState(room));
        setTimeout(() => {
            startRound(room);
        }, 5000);
    }
}

// Helpers
function getRoomListSummary() {
    return Object.values(rooms).map(r => ({
        id: r.id,
        name: r.name,
        host: r.hostId,
        playerCount: r.players.filter(p => p).length,
        status: r.status
    }));
}

function getRoomState(room) {
    return {
        id: room.id,
        name: room.name,
        hostId: room.hostId,
        players: room.players.map(p => p ? { name: p.name, score: p.score, avatar: p.avatar, username: p.username } : null),
        status: room.status
    };
}

function getPublicState(room) {
    return {
        players: room.players.map(p => ({
            id: p.id,
            name: p.name,
            avatar: p.avatar,
            username: p.username,
            score: p.score,
            roundScore: p.roundScore,
            hasPassed: !!p.passedCards,
            cardCount: p.hand.length
        })),
        currentTrick: room.currentTrick,
        currentTurn: room.currentTurn,
        gamePhase: room.gamePhase,
        passDirection: room.passDirection,
        heartsBroken: room.heartsBroken,
        roundNumber: room.roundNumber
    };
}

function sendRoomList(socket) {
    socket.emit('roomList', getRoomListSummary());
}

function sendUserStats(socket, username) {
    db.get('SELECT * FROM users WHERE username = ?', [username], (err, row) => {
        if (!err && row) {
            db.all('SELECT username, wins FROM users ORDER BY wins DESC', (err, rows) => {
                let rank = '-';
                if (!err && rows) {
                    const r = rows.findIndex(u => u.username === username) + 1;
                    rank = r;
                }
                socket.emit('updateStats', {
                    rank: rank,
                    wins: row.wins,
                    games_played: row.games_played,
                    shoot_moons: row.shoot_moons,
                    busts: row.busts
                });
            });
        }
    });
}

function updateStats(player, isWinner, shotMoon, isBust) {
    if (!player.username) return;
    let query = 'UPDATE users SET ';
    const params = [];
    if (shotMoon) {
        query += 'shoot_moons = shoot_moons + 1 ';
    } else {
        query += 'games_played = games_played + 1, wins = wins + ?, busts = busts + ? ';
        params.push(isWinner ? 1 : 0);
        params.push(isBust ? 1 : 0);
    }
    query += 'WHERE username = ?';
    params.push(player.username);
    db.run(query, params);
}

function saveMatchHistory(player, rank) {
    if (!player.username) return;
    db.run('INSERT INTO match_history (username, score, rank, shot_moon) VALUES (?, ?, ?, ?)',
        [player.username, player.score, rank, 0]); // Simplification: shot_moon tracked per round not match, or we query DB
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});
