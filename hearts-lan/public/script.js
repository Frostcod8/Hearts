const socket = io();

// UI Elements
const loginScreen = document.getElementById('login-screen');
const lobbyScreen = document.getElementById('lobby-screen');
const gameScreen = document.getElementById('game-screen');
const profileModal = document.getElementById('profile-modal');

// Auth UI
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const authBtn = document.getElementById('auth-btn');
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const statusMsg = document.getElementById('status-msg');

// Lobby UI
const roomListEl = document.getElementById('room-list');
const newRoomNameInput = document.getElementById('new-room-name');
const createRoomBtn = document.getElementById('create-room-btn');
const showProfileBtn = document.getElementById('show-profile-btn');
const inGameProfileBtn = document.getElementById('in-game-profile-btn');
const logoutBtn = document.getElementById('logout-btn');
const closeProfileBtn = document.getElementById('close-profile-btn');
const profileStatsEl = document.getElementById('profile-stats');
const matchHistoryListEl = document.getElementById('match-history-list');

// Game UI
const myHandEl = document.getElementById('my-hand');
const trickAreaEl = document.getElementById('trick-area');
const passBtn = document.getElementById('pass-btn');
const leaveRoomBtn = document.getElementById('leave-room-btn');
const startGameBtn = document.getElementById('start-game-btn');
const seatSelectionOverlay = document.getElementById('seat-selection-overlay');
// Removed seatArrows selection
const notificationArea = document.getElementById('notification-area');
const gamePhaseEl = document.getElementById('game-phase');
const passArrowEl = document.getElementById('pass-arrow');
const roundScoreListEl = document.getElementById('round-score-list');
const totalScoreListEl = document.getElementById('total-score-list');
const moonChoiceModal = document.getElementById('moon-choice-modal');
const moonAnimation = document.getElementById('moon-animation');
const moonSubBtn = document.getElementById('moon-sub');
const moonAddBtn = document.getElementById('moon-add');

// State
let myId = null;
let myUsername = null;
let currentRoomId = null;
let myPlayerIndex = -1; // 0-3 based on seat
let selectedCards = [];
let currentPhase = 'waiting';
let passDirection = 0;
let myHandData = [];

// Operation lock to prevent duplicate actions
let isOperationInProgress = false;
const operationCooldowns = new Map(); // Track cooldowns for specific operations

// Utility Functions
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function setButtonLoading(button, isLoading) {
    if (!button) return;
    if (isLoading) {
        button.disabled = true;
        button.dataset.originalText = button.textContent;
        button.textContent = 'Loading...';
    } else {
        button.disabled = false;
        if (button.dataset.originalText) {
            button.textContent = button.dataset.originalText;
            delete button.dataset.originalText;
        }
    }
}

function showToast(message, type = 'error') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function checkOperationCooldown(operation, cooldownMs = 500) {
    const now = Date.now();
    const lastTime = operationCooldowns.get(operation);
    if (lastTime && (now - lastTime) < cooldownMs) {
        return false; // Still in cooldown
    }
    operationCooldowns.set(operation, now);
    return true;
}

// --- Auth Logic ---
let isLoginMode = true;

tabLogin.addEventListener('click', () => {
    isLoginMode = true;
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
    authBtn.textContent = 'Login';
});

tabRegister.addEventListener('click', () => {
    isLoginMode = false;
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
    authBtn.textContent = 'Register';
});

authBtn.addEventListener('click', async () => {
    if (isOperationInProgress) return;

    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();

    if (!username || !password) {
        statusMsg.textContent = 'Please enter username and password';
        return;
    }

    isOperationInProgress = true;
    setButtonLoading(authBtn, true);

    const endpoint = isLoginMode ? '/api/login' : '/api/register';

    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await res.json();

        if (data.success) {
            if (isLoginMode) {
                localStorage.setItem('hearts_token', data.token);
                myUsername = data.user.username;
                connectSocket(data.token);
            } else {
                statusMsg.textContent = 'Registration successful! Please login.';
                tabLogin.click();
            }
        } else {
            statusMsg.textContent = data.error || 'Error occurred';
        }
    } catch (e) {
        statusMsg.textContent = 'Network error';
    } finally {
        isOperationInProgress = false;
        setButtonLoading(authBtn, false);
    }
});

const savedToken = localStorage.getItem('hearts_token');
if (savedToken) {
    statusMsg.textContent = 'Auto-logging in...';
    connectSocket(savedToken);
}

function connectSocket(token) {
    socket.auth = { token };
    socket.connect();
}

logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('hearts_token');
    location.reload();
});

// --- Socket Events ---
socket.on('connect', () => {
    myId = socket.id;
    statusMsg.textContent = 'Connected!';
    loginScreen.classList.add('hidden');
    lobbyScreen.classList.remove('hidden');
});

socket.on('connect_error', (err) => {
    statusMsg.textContent = err.message;
    localStorage.removeItem('hearts_token');
    loginScreen.classList.remove('hidden');
    lobbyScreen.classList.add('hidden');
});

// Lobby Events
socket.on('roomList', (rooms) => {
    renderRoomList(rooms);
});

socket.on('roomCreated', (roomId) => {
    socket.emit('joinRoom', roomId);
});

socket.on('roomState', (room) => {
    currentRoomId = room.id;
    lobbyScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');
    renderRoomUI(room);
});

// Game Events
socket.on('gameState', (state) => {
    updateGameUI(state);
});

socket.on('yourHand', (hand) => {
    myHandData = hand;
    renderHand();
});

socket.on('gameOver', (results) => {
    let msg = 'Game Over! Scores:\n';
    results.forEach(r => msg += `${r.name}: ${r.score}\n`);
    alert(msg);
    // Stay in room, reset to waiting? 
    // Server handles reset logic or we wait for roomState update
});

socket.on('reset', (msg) => {
    alert(msg);
    // Usually implies back to waiting state
});

socket.on('error', (msg) => {
    console.warn('[Server Error]:', msg);
    showToast(msg, 'error');
});

// Stats
socket.on('updateStats', (stats) => {
    // We can store these globally or render to profile modal
    window.myStats = stats;
});

// --- Lobby Logic ---
createRoomBtn.addEventListener('click', () => {
    if (!checkOperationCooldown('createRoom', 1000)) {
        showToast('Please wait before creating another room', 'warning');
        return;
    }
    const name = newRoomNameInput.value.trim();
    if (name) {
        setButtonLoading(createRoomBtn, true);
        socket.emit('createRoom', name);
        setTimeout(() => setButtonLoading(createRoomBtn, false), 1000);
    } else {
        showToast('Please enter a room name', 'warning');
    }
});

function renderRoomList(rooms) {
    roomListEl.innerHTML = '';
    rooms.forEach(room => {
        const li = document.createElement('li');
        li.innerHTML = `
            <span>${room.name} (${room.playerCount}/4) - ${room.status}</span>
            <button onclick="joinRoom('${room.id}')">Join</button>
        `;
        roomListEl.appendChild(li);
    });
}

window.joinRoom = (roomId) => {
    socket.emit('joinRoom', roomId);
};

const avatarUpload = document.getElementById('avatar-upload');
const saveAvatarBtn = document.getElementById('save-avatar-btn');
const currentAvatarImg = document.getElementById('current-avatar');
const avatarOptions = document.querySelectorAll('.avatar-option');

let selectedAvatar = null;

// Avatar Selection Logic
avatarOptions.forEach(opt => {
    opt.addEventListener('click', () => {
        const avatar = opt.dataset.avatar;
        // Convert emoji to svg/base64 for consistency or just use text?
        // Let's create a simple SVG data URI for emoji
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#f0f0f0"/><text x="50" y="65" font-size="60" text-anchor="middle">${avatar}</text></svg>`;
        selectedAvatar = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
        currentAvatarImg.src = selectedAvatar;
    });
});

saveAvatarBtn.addEventListener('click', async () => {
    // Check file upload
    if (avatarUpload.files && avatarUpload.files[0]) {
        const file = avatarUpload.files[0];
        if (file.size > 50000) {
            alert('File too large (max 50KB)');
            return;
        }
        const reader = new FileReader();
        reader.onload = async (e) => {
            selectedAvatar = e.target.result;
            await saveAvatarToServer(selectedAvatar);
        };
        reader.readAsDataURL(file);
    } else if (selectedAvatar) {
        await saveAvatarToServer(selectedAvatar);
    }
});

async function saveAvatarToServer(avatarData) {
    const username = myUsername || getUsernameFromToken();
    if (!username) return;

    try {
        const res = await fetch('/api/updateAvatar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, avatar: avatarData })
        });
        const data = await res.json();
        if (data.success) {
            alert('Avatar updated!');
            // Update my avatar locally immediately?
            // Room state update will handle it.
        }
    } catch (e) {
        console.error(e);
        alert('Failed to update avatar');
    }
}

// Fetch Profile Logic (Update to include avatar)
async function showProfile() {
    profileModal.classList.remove('hidden');

    // Fetch user info for avatar
    const username = myUsername || getUsernameFromToken();
    if (username) {
        try {
            // Get stats and avatar
            const res = await fetch(`/api/profile/${username}`);
            const data = await res.json();
            if (data.user && data.user.avatar) {
                currentAvatarImg.src = data.user.avatar;
            }
        } catch (e) { console.error(e); }

        // Fetch Stats (using existing or new endpoint? Existing stats logic relies on window.myStats or needs fetch)
        if (window.myStats) {
            profileStatsEl.innerHTML = `
                <div><strong>Rank:</strong> #${window.myStats.rank}</div>
                <div><strong>Wins:</strong> ${window.myStats.wins}</div>
                <div><strong>Games Played:</strong> ${window.myStats.games_played}</div>
                <div><strong>Shoot Moons:</strong> ${window.myStats.shoot_moons}</div>
                <div><strong>Busts:</strong> ${window.myStats.busts}</div>
            `;
        }

        // Fetch History (existing logic)
        // ...
    }
    // ...
}

// Effect Logic
socket.on('effect', (data) => {
    const overlay = document.getElementById('effect-overlay');
    overlay.classList.remove('hidden'); // Ensure overlay container is visible
    overlay.style.display = 'flex'; // Force flex display

    // Hide all effects first
    document.getElementById('qs-effect').classList.add('hidden');
    document.getElementById('heart-break-effect').classList.add('hidden');
    moonAnimation.classList.add('hidden');

    if (data.type === 'heartsBroken') {
        const el = document.getElementById('heart-break-effect');
        el.classList.remove('hidden');
        setTimeout(() => {
            el.classList.add('hidden');
            overlay.classList.add('hidden');
            overlay.style.display = 'none';
        }, 2500);
    } else if (data.type === 'queenSpades') {
        const el = document.getElementById('qs-effect');
        el.classList.remove('hidden');
        setTimeout(() => {
            el.classList.add('hidden');
            overlay.classList.add('hidden');
            overlay.style.display = 'none';
        }, 2500);
    } else if (data.type === 'shootMoon') {
        moonAnimation.classList.remove('hidden');
        setTimeout(() => {
            moonAnimation.classList.add('hidden');
            overlay.classList.add('hidden');
            overlay.style.display = 'none';
        }, 4000);
    }
});


showProfileBtn.addEventListener('click', showProfile);
inGameProfileBtn.addEventListener('click', showProfile);

closeProfileBtn.addEventListener('click', () => {
    profileModal.classList.add('hidden');
});

// --- Room Logic ---
leaveRoomBtn.addEventListener('click', () => {
    socket.emit('leaveRoom', currentRoomId);
    gameScreen.classList.add('hidden');
    lobbyScreen.classList.remove('hidden');
    currentRoomId = null;
    myPlayerIndex = -1;
});

startGameBtn.addEventListener('click', () => {
    if (!checkOperationCooldown('startGame', 2000)) {
        showToast('Please wait...', 'warning');
        return;
    }
    setButtonLoading(startGameBtn, true);
    socket.emit('startGame', currentRoomId);
    setTimeout(() => setButtonLoading(startGameBtn, false), 1000);
});

// Removed seatArrows listener

function renderRoomUI(room) {
    // Determine if I am seated
    const mySeat = room.players.findIndex(p => p && p.username === (window.myUsername || getUsernameFromToken()));
    myPlayerIndex = mySeat;

    // Removed seatSelectionOverlay logic since auto-assigned

    if (mySeat !== -1) {
        // I am seated
        updateOpponents(room.players);

        // Host controls
        if (room.hostId === (window.myUsername || getUsernameFromToken()) && room.status === 'waiting') {
            // Auto-start is enabled, so we don't need the button.
            // Maybe show a status message instead?
            startGameBtn.classList.add('hidden');
        } else {
            startGameBtn.classList.add('hidden');
        }
    } else {
        // Spectator
        updateSpectatorView(room.players);
        startGameBtn.classList.add('hidden');
    }
}

function getSeatName(idx) {
    return ['Bottom', 'Left', 'Top', 'Right'][idx];
}

function getUsernameFromToken() {
    // Simple decode if needed, or rely on login set
    if (myUsername) return myUsername;
    const token = localStorage.getItem('hearts_token');
    if (token) {
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            myUsername = payload.username;
            return myUsername;
        } catch (e) { return null; }
    }
    return null;
}

function updateOpponents(players) {
    if (myPlayerIndex === -1) return; // Should use updateSpectatorView

    players.forEach((p, index) => {
        // Clear if null
        if (!p) {
            // Handle empty seat visual if needed
            return;
        }

        const relativeIndex = (index - myPlayerIndex + 4) % 4;
        let posId = '';
        if (index === myPlayerIndex) posId = 'player-me';
        else if (relativeIndex === 1) posId = 'player-left';
        else if (relativeIndex === 2) posId = 'player-top';
        else if (relativeIndex === 3) posId = 'player-right';

        const el = document.getElementById(posId);
        if (el) {
            // Update Avatar
            const img = el.querySelector('.avatar-img');
            const nameEl = el.querySelector('.avatar-name');

            if (p.avatar) {
                img.src = p.avatar;
            } else {
                // Default avatar if none set
                // Fix btoa unicode issue
                img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#ddd"/><text x="50" y="55" font-size="40" text-anchor="middle" dominant-baseline="middle">👤</text></svg>`)))}`;
            }

            if (currentPhase === 'passing' && p.hasPassed) {
                nameEl.textContent = p.name + ' ✓';
            } else {
                nameEl.textContent = p.name;
            }
        }
    });
}

function updateSpectatorView(players) {
    // View as if sitting at Bottom (0)
    players.forEach((p, index) => {
        let posId = '';
        if (index === 0) posId = 'player-me';
        else if (index === 1) posId = 'player-left';
        else if (index === 2) posId = 'player-top';
        else if (index === 3) posId = 'player-right';

        const el = document.getElementById(posId);
        if (el) {
            const img = el.querySelector('.avatar-img');
            const nameEl = el.querySelector('.avatar-name');

            if (p) {
                if (p.avatar) {
                    img.src = p.avatar;
                } else {
                    img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#ddd"/><text x="50" y="55" font-size="40" text-anchor="middle" dominant-baseline="middle">👤</text></svg>`)))}`;
                }
                nameEl.textContent = p.name;
            } else {
                img.src = '';
                nameEl.textContent = 'Empty';
            }
        }
    });
}

function updateGameUI(state) {
    currentPhase = state.gamePhase;
    passDirection = state.passDirection;
    gamePhaseEl.textContent = `Phase: ${state.gamePhase} (Round ${state.roundNumber + 1})`;

    // Pass Arrow
    passArrowEl.className = '';
    if (state.gamePhase === 'passing') {
        passArrowEl.classList.remove('hidden');
        if (state.passDirection === 0) passArrowEl.classList.add('rotate-left');
        else if (state.passDirection === 1) passArrowEl.classList.add('rotate-right');
        else if (state.passDirection === 2) passArrowEl.classList.add('rotate-across');
        else passArrowEl.classList.add('hidden');
    } else {
        passArrowEl.classList.add('hidden');
    }

    // Scoreboards
    roundScoreListEl.innerHTML = '';
    totalScoreListEl.innerHTML = '';

    state.players.forEach(p => {
        // Round Score
        let li = document.createElement('li');
        li.innerHTML = `<span>${p.name}</span> <span>${p.roundScore}</span>`;
        roundScoreListEl.appendChild(li);

        // Total Score
        li = document.createElement('li');
        li.innerHTML = `<span>${p.name}</span> <span>${p.score}</span>`;
        totalScoreListEl.appendChild(li);
    });

    // Avatars & Turn
    state.players.forEach((p, index) => {
        if (myPlayerIndex === -1) {
            // Spectator view logic for turn highlight
            let posId = '';
            if (index === 0) posId = 'player-me';
            else if (index === 1) posId = 'player-left';
            else if (index === 2) posId = 'player-top';
            else if (index === 3) posId = 'player-right';
            const el = document.getElementById(posId);
            if (el) {
                if (index === state.currentTurn && state.gamePhase === 'playing') el.classList.add('active-turn');
                else el.classList.remove('active-turn');
            }
            return;
        }

        const relativeIndex = (index - myPlayerIndex + 4) % 4;
        let posId = '';
        if (index === myPlayerIndex) posId = 'player-me';
        else if (relativeIndex === 1) posId = 'player-left';
        else if (relativeIndex === 2) posId = 'player-top';
        else if (relativeIndex === 3) posId = 'player-right';

        const el = document.getElementById(posId);
        if (el) {
            if (index === state.currentTurn && state.gamePhase === 'playing') el.classList.add('active-turn');
            else el.classList.remove('active-turn');

            if (index === myPlayerIndex) {
                document.getElementById('my-score').textContent = `Score: ${p.score} (${p.roundScore})`;
            }

            // Checkmark
            if (state.gamePhase === 'passing' && p.hasPassed) {
                el.querySelector('.avatar-name').textContent = p.name + ' ✓';
            } else {
                el.querySelector('.avatar-name').textContent = p.name;
            }

            // Update Avatar if changed (though roomState usually handles this, gameState has it too)
            const img = el.querySelector('.avatar-img');
            if (p.avatar && img.src !== p.avatar) {
                img.src = p.avatar;
            }
        }
    });

    renderTrick(state.currentTrick);

    if (currentPhase === 'passing' && myPlayerIndex !== -1) {
        passBtn.classList.remove('hidden');
        if (selectedCards.length === 3) passBtn.disabled = false;
        else passBtn.disabled = true;
    } else {
        passBtn.classList.add('hidden');
        selectedCards = [];
    }
}

// ... Keep existing helper functions (createCardElement, getSuitSymbol, etc.) but update renderTrick for relative positioning
function renderTrick(trick) {
    trickAreaEl.innerHTML = '';
    trick.forEach(play => {
        let relativeIndex;
        if (myPlayerIndex === -1) {
            // Spectator: 0 is bottom
            relativeIndex = play.playerId;
        } else {
            relativeIndex = (play.playerId - myPlayerIndex + 4) % 4;
        }

        let pos = '';
        if (relativeIndex === 0) pos = 'bottom';
        else if (relativeIndex === 1) pos = 'left';
        else if (relativeIndex === 2) pos = 'top';
        else if (relativeIndex === 3) pos = 'right';

        const cardEl = createCardElement(play.card);
        cardEl.classList.add('trick-card');
        cardEl.dataset.pos = pos;
        trickAreaEl.appendChild(cardEl);
    });
}

function createCardElement(card) {
    const el = document.createElement('div');
    el.className = `card ${['H', 'D'].includes(card.suit) ? 'red' : 'black'}`;
    const suitSymbol = getSuitSymbol(card.suit);
    el.innerHTML = `
        <div class="corner-top">${card.rank}<br>${suitSymbol}</div>
        <div class="center-suit">${suitSymbol}</div>
        <div class="corner-bottom">${card.rank}<br>${suitSymbol}</div>
    `;
    return el;
}

function getSuitSymbol(suit) {
    switch (suit) {
        case 'H': return '♥';
        case 'D': return '♦';
        case 'S': return '♠';
        case 'C': return '♣';
            return '';
    }
}

function toggleSelection(card, el) {
    const index = selectedCards.findIndex(c => c.suit === card.suit && c.rank === card.rank);
    if (index === -1) {
        if (selectedCards.length < 3) {
            selectedCards.push(card);
            el.classList.add('selected');
        }
    } else {
        selectedCards.splice(index, 1);
        el.classList.remove('selected');
    }
    passBtn.disabled = selectedCards.length !== 3;
}

function renderHand() {
    myHandEl.innerHTML = '';
    myHandData.forEach(card => {
        const cardEl = createCardElement(card);
        cardEl.addEventListener('click', () => {
            if (currentPhase === 'passing') {
                toggleSelection(card, cardEl);
            } else if (currentPhase === 'playing') {
                if (!checkOperationCooldown('playCard', 300)) {
                    return; // Prevent rapid clicking
                }
                socket.emit('playCard', card);
            }
        });
        if (selectedCards.some(c => c.suit === card.suit && c.rank === card.rank)) {
            cardEl.classList.add('selected');
        }
        myHandEl.appendChild(cardEl);
    });
}

passBtn.addEventListener('click', () => {
    if (selectedCards.length !== 3) {
        showToast('Please select exactly 3 cards', 'warning');
        return;
    }
    if (!checkOperationCooldown('passCards', 1000)) {
        return;
    }
    setButtonLoading(passBtn, true);
    socket.emit('passCards', selectedCards);
    passBtn.classList.add('hidden');
    showToast('Cards Passed', 'success');
    animatePass();
    setTimeout(() => setButtonLoading(passBtn, false), 500);
});

function animatePass() {
    // ... Copy animation logic from previous script, update target finding ...
    const myArea = document.querySelector('.my-hand');
    const selectedEls = myArea.querySelectorAll('.card.selected');

    selectedEls.forEach(el => {
        const clone = el.cloneNode(true);
        const rect = el.getBoundingClientRect();
        clone.style.position = 'fixed';
        clone.style.top = rect.top + 'px';
        clone.style.left = rect.left + 'px';
        clone.style.zIndex = 1000;
        clone.classList.remove('selected');
        document.body.appendChild(clone);

        el.style.opacity = 0;

        let targetEl = null;
        if (passDirection === 0) targetEl = document.querySelector('#player-left .avatar');
        else if (passDirection === 1) targetEl = document.querySelector('#player-right .avatar');
        else if (passDirection === 2) targetEl = document.querySelector('#player-top .avatar');

        let targetX, targetY;
        if (targetEl) {
            const rect = targetEl.getBoundingClientRect();
            targetX = rect.left + rect.width / 2;
            targetY = rect.top + rect.height / 2;
        } else {
            const tableCenter = document.querySelector('.table').getBoundingClientRect();
            targetX = tableCenter.left + tableCenter.width / 2;
            targetY = tableCenter.top + tableCenter.height / 2;
        }

        setTimeout(() => {
            clone.style.transition = 'all 0.5s ease-in';
            clone.style.top = targetY + 'px';
            clone.style.left = targetX + 'px';
            clone.style.opacity = 0;
            clone.style.transform = 'scale(0.5)';
        }, 50);

        setTimeout(() => {
            clone.remove();
        }, 600);
    });
}

function showNotification(text) {
    notificationArea.textContent = text;
    notificationArea.style.opacity = 1;
    setTimeout(() => {
        notificationArea.style.opacity = 0;
    }, 2000);
}

// Add disconnect detection
socket.on('disconnect', () => {
    showToast('Disconnected from server. Attempting to reconnect...', 'warning');
});

socket.on('reconnect', () => {
    showToast('Reconnected to server!', 'success');
});

socket.on('shootTheMoonOption', () => {
    moonAnimation.classList.remove('hidden');
    setTimeout(() => {
        moonAnimation.classList.add('hidden');
        moonChoiceModal.classList.remove('hidden');
    }, 3000);
});

moonSubBtn.addEventListener('click', () => {
    socket.emit('chooseMoonOption', 'subtract');
    moonChoiceModal.classList.add('hidden');
});

moonAddBtn.addEventListener('click', () => {
    socket.emit('chooseMoonOption', 'add');
    moonChoiceModal.classList.add('hidden');
});
