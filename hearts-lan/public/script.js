const socket = io({ autoConnect: false });

const DEFAULT_AVATAR = `data:image/svg+xml;base64,${btoa(
    unescape(
        encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#ddd"/><text x="50" y="55" font-size="40" text-anchor="middle" dominant-baseline="middle">👤</text></svg>'
        )
    )
)}`;

const PASS_DIRECTION_LABELS = [
    'Pass: Left ←',
    'Pass: Right →',
    'Pass: Across ↑',
    'Hold (No Pass)'
];

// Screens & Modals
const loginScreen = document.getElementById('login-screen');
const lobbyScreen = document.getElementById('lobby-screen');
const gameScreen = document.getElementById('game-screen');
const profileModal = document.getElementById('profile-modal');
const scoreboardModal = document.getElementById('scoreboard');
const scoreListEl = document.getElementById('score-list');
const closeScoreBtn = document.getElementById('close-score');

// Auth UI
const authForm = document.getElementById('auth-form');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const authBtn = document.getElementById('auth-btn');
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const statusMsg = document.getElementById('status-msg');

// Lobby UI
const roomListEl = document.getElementById('room-list');
const createRoomForm = document.getElementById('create-room-form');
const newRoomNameInput = document.getElementById('new-room-name');
const createRoomBtn = document.getElementById('create-room-btn');
const lobbyUsernameEl = document.getElementById('lobby-username');
const showProfileBtn = document.getElementById('show-profile-btn');
const inGameProfileBtn = document.getElementById('in-game-profile-btn');
const logoutBtn = document.getElementById('logout-btn');
const closeProfileBtn = document.getElementById('close-profile-btn');
const profileStatsEl = document.getElementById('profile-stats');
const matchHistoryListEl = document.getElementById('match-history-list');

// Avatar UI
const avatarUpload = document.getElementById('avatar-upload');
const saveAvatarBtn = document.getElementById('save-avatar-btn');
const currentAvatarImg = document.getElementById('current-avatar');
const avatarOptions = document.querySelectorAll('.avatar-option');

// Game UI
const myHandEl = document.getElementById('my-hand');
const trickAreaEl = document.getElementById('trick-area');
const passBtn = document.getElementById('pass-btn');
const leaveRoomBtn = document.getElementById('leave-room-btn');
const startGameBtn = document.getElementById('start-game-btn');
const notificationArea = document.getElementById('notification-area');
const gamePhaseEl = document.getElementById('game-phase');
const passDirectionEl = document.getElementById('pass-direction');
const heartsBrokenBadge = document.getElementById('hearts-broken-badge');
const passArrowEl = document.getElementById('pass-arrow');
const roundScoreListEl = document.getElementById('round-score-list');
const totalScoreListEl = document.getElementById('total-score-list');
const moonChoiceModal = document.getElementById('moon-choice-modal');
const moonAnimation = document.getElementById('moon-animation');
const moonSubBtn = document.getElementById('moon-sub');
const moonAddBtn = document.getElementById('moon-add');
const effectOverlay = document.getElementById('effect-overlay');
const qsEffectEl = document.getElementById('qs-effect');
const heartBreakEffectEl = document.getElementById('heart-break-effect');

// State
let myUsername = null;
let myStats = null;
let currentRoomId = null;
let myPlayerIndex = -1;
let selectedCards = [];
let hasPassedThisRound = false;
let currentPhase = 'waiting';
let passDirection = 0;
let myHandData = [];
let selectedAvatar = null;
let isLoginMode = true;
let isOperationInProgress = false;
let effectTimer = null;
let moonTimer = null;
let notificationTimer = null;
let countdownInterval = null;
const operationCooldowns = new Map();

// --- Utilities ---
function setButtonLoading(button, isLoading) {
    if (!button) return;
    if (isLoading) {
        if (!button.dataset.originalText) {
            button.dataset.originalText = button.textContent;
        }
        button.disabled = true;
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

function showNotification(text, durationMs = 2000) {
    if (notificationTimer) clearTimeout(notificationTimer);
    notificationArea.textContent = text;
    notificationArea.style.opacity = '1';
    notificationTimer = setTimeout(() => {
        notificationArea.style.opacity = '0';
        notificationTimer = null;
    }, durationMs);
}

function checkOperationCooldown(operation, cooldownMs = 500) {
    const now = Date.now();
    const lastTime = operationCooldowns.get(operation);
    if (lastTime && (now - lastTime) < cooldownMs) {
        return false;
    }
    operationCooldowns.set(operation, now);
    return true;
}

function getAuthToken() {
    return localStorage.getItem('hearts_token');
}

function getUsernameFromToken() {
    if (myUsername) return myUsername;
    const token = getAuthToken();
    if (!token) return null;

    try {
        const parts = token.split('.');
        if (parts.length < 2) return null;
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
        const payload = JSON.parse(atob(padded));
        myUsername = payload.username || null;
        return myUsername;
    } catch (e) {
        return null;
    }
}

function getPositionId(seatIndex) {
    const relativeIndex = myPlayerIndex === -1
        ? seatIndex
        : (seatIndex - myPlayerIndex + 4) % 4;
    if (relativeIndex === 0) return 'player-me';
    if (relativeIndex === 1) return 'player-left';
    if (relativeIndex === 2) return 'player-top';
    return 'player-right';
}

function resetLocalGameUI() {
    if (countdownInterval) {
        clearInterval(countdownInterval);
        countdownInterval = null;
    }
    myPlayerIndex = -1;
    selectedCards = [];
    hasPassedThisRound = false;
    currentPhase = 'waiting';
    passDirection = 0;
    myHandData = [];

    myHandEl.innerHTML = '';
    trickAreaEl.innerHTML = '';
    roundScoreListEl.innerHTML = '';
    totalScoreListEl.innerHTML = '';
    gamePhaseEl.textContent = 'Phase: Waiting';
    passDirectionEl.textContent = '';
    heartsBrokenBadge.classList.add('hidden');
    passArrowEl.className = 'hidden';
    passBtn.classList.add('hidden');
    passBtn.disabled = true;
    startGameBtn.classList.add('hidden');
    moonChoiceModal.classList.add('hidden');
    scoreboardModal.classList.add('hidden');
    document.getElementById('my-score').textContent = 'Score: 0';

    ['player-me', 'player-left', 'player-top', 'player-right'].forEach(posId => {
        const el = document.getElementById(posId);
        if (!el) return;
        el.classList.remove('active-turn', 'disconnected');
        el.querySelector('.avatar-img').src = DEFAULT_AVATAR;
        el.querySelector('.avatar-name').textContent = posId === 'player-me' ? 'Me' : 'Empty';
        const backContainer = el.querySelector('.card-back-container');
        if (backContainer) backContainer.innerHTML = '';
    });
}

// --- Auth Logic ---
tabLogin.addEventListener('click', () => {
    isLoginMode = true;
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
    authBtn.textContent = 'Login';
    statusMsg.textContent = '';
});

tabRegister.addEventListener('click', () => {
    isLoginMode = false;
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
    authBtn.textContent = 'Register';
    statusMsg.textContent = '';
});

authForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isOperationInProgress) return;

    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();

    if (!username || !password) {
        statusMsg.textContent = 'Please enter username and password';
        return;
    }

    isOperationInProgress = true;
    setButtonLoading(authBtn, true);
    statusMsg.textContent = '';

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
                tabLogin.click();
                statusMsg.textContent = 'Registration successful! Please login.';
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

function connectSocket(token) {
    socket.auth = { token };
    if (socket.connected) {
        socket.disconnect();
    }
    socket.connect();
}

const savedToken = getAuthToken();
if (savedToken) {
    myUsername = getUsernameFromToken();
    statusMsg.textContent = 'Auto-logging in...';
    connectSocket(savedToken);
}

logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('hearts_token');
    currentRoomId = null;
    myUsername = null;
    socket.disconnect();
    location.reload();
});

// --- Socket Lifecycle ---
socket.on('connect', () => {
    statusMsg.textContent = '';
    const activeName = getUsernameFromToken();
    if (lobbyUsernameEl && activeName) {
        lobbyUsernameEl.textContent = activeName;
    }

    loginScreen.classList.add('hidden');
    if (currentRoomId) {
        socket.emit('joinRoom', currentRoomId);
    } else {
        lobbyScreen.classList.remove('hidden');
        gameScreen.classList.add('hidden');
    }
});

socket.on('connect_error', (err) => {
    const message = err?.message || 'Connection failed';
    if (message.includes('Authentication')) {
        statusMsg.textContent = message;
        localStorage.removeItem('hearts_token');
        currentRoomId = null;
        myUsername = null;
        loginScreen.classList.remove('hidden');
        lobbyScreen.classList.add('hidden');
        gameScreen.classList.add('hidden');
    } else {
        showToast(`Connection error: ${message}`, 'warning');
    }
});

socket.on('disconnect', () => {
    if (getAuthToken()) {
        showToast('Disconnected from server. Attempting to reconnect...', 'warning');
    }
});

socket.io.on('reconnect', () => {
    showToast('Reconnected to server!', 'success');
});

socket.on('activeRoom', ({ roomId, roomName }) => {
    if (!currentRoomId && roomId) {
        showToast(`Rejoining active game: ${roomName}`, 'info');
        socket.emit('joinRoom', roomId);
    }
});

// --- Lobby Events ---
socket.on('roomList', (rooms) => {
    renderRoomList(rooms);
});

socket.on('roomCreated', (roomId) => {
    setButtonLoading(createRoomBtn, false);
    newRoomNameInput.value = '';
    socket.emit('joinRoom', roomId);
});

socket.on('roomState', (room) => {
    currentRoomId = room.id;
    lobbyScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');
    renderRoomUI(room);
});

// --- Game Events ---
socket.on('gameStarting', ({ countdown }) => {
    if (countdownInterval) clearInterval(countdownInterval);
    let remaining = Number(countdown) || 3;
    showNotification(`Game starting in ${remaining}...`, 1100);
    countdownInterval = setInterval(() => {
        remaining -= 1;
        if (remaining > 0) {
            showNotification(`Game starting in ${remaining}...`, 1100);
        } else {
            clearInterval(countdownInterval);
            countdownInterval = null;
        }
    }, 1000);
});

socket.on('gameState', (state) => {
    updateGameUI(state);
});

socket.on('yourHand', (hand) => {
    myHandData = hand;
    renderHand();
});

socket.on('passAccepted', () => {
    hasPassedThisRound = true;
    setButtonLoading(passBtn, false);
    passBtn.classList.add('hidden');
    showToast('Cards Passed', 'success');
    animatePass();
});

socket.on('gameOver', (results) => {
    scoreListEl.innerHTML = '';
    results.forEach(entry => {
        const li = document.createElement('li');
        if (entry.isWinner) li.classList.add('winner-row');

        const left = document.createElement('span');
        left.textContent = `#${entry.rank} ${entry.name}${entry.isWinner ? ' 🏆' : ''}`;
        const right = document.createElement('span');
        right.textContent = `${entry.score} pts`;

        li.appendChild(left);
        li.appendChild(right);
        scoreListEl.appendChild(li);
    });
    scoreboardModal.classList.remove('hidden');
});

closeScoreBtn.addEventListener('click', () => {
    scoreboardModal.classList.add('hidden');
});

socket.on('reset', (msg) => {
    showToast(msg, 'warning');
    resetLocalGameUI();
});

socket.on('error', (msg) => {
    console.warn('[Server Error]:', msg);
    setButtonLoading(createRoomBtn, false);
    setButtonLoading(startGameBtn, false);
    setButtonLoading(passBtn, false);
    showToast(msg, 'error');
});

socket.on('updateStats', (stats) => {
    myStats = stats;
});

// --- Lobby Controls ---
createRoomForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!checkOperationCooldown('createRoom', 1000)) {
        showToast('Please wait before creating another room', 'warning');
        return;
    }
    const name = newRoomNameInput.value.trim();
    if (!name) {
        showToast('Please enter a room name', 'warning');
        return;
    }
    setButtonLoading(createRoomBtn, true);
    socket.emit('createRoom', name);
});

function renderRoomList(rooms) {
    roomListEl.innerHTML = '';
    if (!rooms || rooms.length === 0) {
        const li = document.createElement('li');
        li.className = 'empty-state';
        li.textContent = 'No rooms available yet. Create one below!';
        roomListEl.appendChild(li);
        return;
    }

    rooms.forEach(room => {
        const li = document.createElement('li');
        const info = document.createElement('span');
        info.textContent = `${room.name} (${room.playerCount}/4) - ${room.status}`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = room.status === 'playing' && room.playerCount >= 4 ? 'Watch' : 'Join';
        btn.addEventListener('click', () => socket.emit('joinRoom', room.id));

        li.appendChild(info);
        li.appendChild(btn);
        roomListEl.appendChild(li);
    });
}

// --- Avatar & Profile ---
avatarOptions.forEach(opt => {
    opt.addEventListener('click', () => {
        const avatar = opt.dataset.avatar;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#f0f0f0"/><text x="50" y="65" font-size="60" text-anchor="middle">${avatar}</text></svg>`;
        selectedAvatar = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
        currentAvatarImg.src = selectedAvatar;
        avatarUpload.value = '';
    });
});

saveAvatarBtn.addEventListener('click', async () => {
    if (avatarUpload.files && avatarUpload.files[0]) {
        const file = avatarUpload.files[0];
        if (file.size > 50000) {
            showToast('File too large (max 50KB)', 'warning');
            return;
        }
        const reader = new FileReader();
        reader.onload = async (e) => {
            selectedAvatar = e.target.result;
            currentAvatarImg.src = selectedAvatar;
            await saveAvatarToServer(selectedAvatar);
        };
        reader.readAsDataURL(file);
    } else if (selectedAvatar) {
        await saveAvatarToServer(selectedAvatar);
    } else {
        showToast('Please select or upload an avatar first', 'warning');
    }
});

async function saveAvatarToServer(avatarData) {
    const token = getAuthToken();
    if (!token) {
        showToast('Please log in again', 'error');
        return;
    }

    setButtonLoading(saveAvatarBtn, true);
    try {
        const res = await fetch('/api/updateAvatar', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ avatar: avatarData })
        });
        const data = await res.json();
        if (res.ok && data.success) {
            showToast('Avatar updated!', 'success');
        } else {
            showToast(data.error || 'Failed to update avatar', 'error');
        }
    } catch (e) {
        console.error(e);
        showToast('Failed to update avatar', 'error');
    } finally {
        setButtonLoading(saveAvatarBtn, false);
    }
}

function renderProfileStats(stats) {
    profileStatsEl.innerHTML = '';
    const entries = [
        ['Rank', `#${stats.rank ?? '-'}`],
        ['Wins', String(stats.wins ?? 0)],
        ['Games Played', String(stats.games_played ?? 0)],
        ['Shoot Moons', String(stats.shoot_moons ?? 0)],
        ['Busts', String(stats.busts ?? 0)]
    ];

    entries.forEach(([label, value]) => {
        const div = document.createElement('div');
        const strong = document.createElement('strong');
        strong.textContent = `${label}: `;
        div.appendChild(strong);
        div.appendChild(document.createTextNode(value));
        profileStatsEl.appendChild(div);
    });
}

function renderMatchHistory(history) {
    matchHistoryListEl.innerHTML = '';
    if (!history || history.length === 0) {
        const li = document.createElement('li');
        li.textContent = 'No matches played yet.';
        matchHistoryListEl.appendChild(li);
        return;
    }

    history.forEach(item => {
        const li = document.createElement('li');
        const left = document.createElement('span');
        const moonTag = item.shot_moon ? ' 🌙' : '';
        left.textContent = `Rank #${item.rank} — ${item.score} pts${moonTag}`;

        const right = document.createElement('span');
        right.textContent = item.match_date ? new Date(item.match_date).toLocaleString() : '';

        li.appendChild(left);
        li.appendChild(right);
        matchHistoryListEl.appendChild(li);
    });
}

async function showProfile() {
    profileModal.classList.remove('hidden');

    const username = getUsernameFromToken();
    if (!username) return;

    if (myStats) {
        renderProfileStats(myStats);
    }

    try {
        const [profileRes, historyRes] = await Promise.all([
            fetch(`/api/profile/${encodeURIComponent(username)}`),
            fetch(`/api/history/${encodeURIComponent(username)}`)
        ]);

        if (profileRes.ok) {
            const profileData = await profileRes.json();
            if (profileData.user) {
                currentAvatarImg.src = profileData.user.avatar || DEFAULT_AVATAR;
                myStats = {
                    rank: profileData.user.rank,
                    wins: profileData.user.wins,
                    games_played: profileData.user.games_played,
                    shoot_moons: profileData.user.shoot_moons,
                    busts: profileData.user.busts
                };
                renderProfileStats(myStats);
            }
        }

        if (historyRes.ok) {
            const historyData = await historyRes.json();
            renderMatchHistory(historyData.history);
        }
    } catch (e) {
        console.error('Failed to load profile:', e);
    }
}

showProfileBtn.addEventListener('click', showProfile);
inGameProfileBtn.addEventListener('click', showProfile);

closeProfileBtn.addEventListener('click', () => {
    profileModal.classList.add('hidden');
});

profileModal.addEventListener('click', (event) => {
    if (event.target === profileModal) {
        profileModal.classList.add('hidden');
    }
});

// --- Effects ---
socket.on('effect', (data) => {
    if (data.type === 'shootMoon') {
        if (moonTimer) clearTimeout(moonTimer);
        moonAnimation.classList.remove('hidden');
        moonTimer = setTimeout(() => {
            moonAnimation.classList.add('hidden');
            moonTimer = null;
        }, 3000);
        return;
    }

    if (effectTimer) clearTimeout(effectTimer);
    effectOverlay.classList.remove('hidden');
    qsEffectEl.classList.add('hidden');
    heartBreakEffectEl.classList.add('hidden');

    if (data.type === 'heartsBroken') {
        heartBreakEffectEl.classList.remove('hidden');
    } else if (data.type === 'queenSpades') {
        qsEffectEl.classList.remove('hidden');
    } else {
        effectOverlay.classList.add('hidden');
        return;
    }

    effectTimer = setTimeout(() => {
        qsEffectEl.classList.add('hidden');
        heartBreakEffectEl.classList.add('hidden');
        effectOverlay.classList.add('hidden');
        effectTimer = null;
    }, 2500);
});

socket.on('shootTheMoonOption', () => {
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

// --- Room & Table Logic ---
leaveRoomBtn.addEventListener('click', () => {
    const roomToLeave = currentRoomId;
    currentRoomId = null;
    socket.emit('leaveRoom', roomToLeave);
    resetLocalGameUI();
    gameScreen.classList.add('hidden');
    lobbyScreen.classList.remove('hidden');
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

function renderRoomUI(room) {
    const activeUsername = getUsernameFromToken();
    const mySeat = room.players.findIndex(p => p && p.username === activeUsername);
    myPlayerIndex = mySeat;

    renderSeats(room.players, null);

    const isHost = room.hostId === activeUsername;
    const isFull = room.players.every(p => p !== null);
    if (isHost && room.status === 'waiting' && isFull) {
        startGameBtn.classList.remove('hidden');
    } else {
        startGameBtn.classList.add('hidden');
    }

    if (room.status === 'waiting') {
        const seatedCount = room.players.filter(p => p !== null).length;
        gamePhaseEl.textContent = `Room: ${room.name} (${seatedCount}/4 waiting)`;
    }
}

function renderSeats(players, gameState) {
    players.forEach((p, index) => {
        const posId = getPositionId(index);
        const el = document.getElementById(posId);
        if (!el) return;

        const img = el.querySelector('.avatar-img');
        const nameEl = el.querySelector('.avatar-name');
        const backContainer = el.querySelector('.card-back-container');

        if (!p) {
            img.src = DEFAULT_AVATAR;
            nameEl.textContent = 'Empty';
            el.classList.remove('active-turn', 'disconnected');
            if (backContainer) backContainer.innerHTML = '';
            return;
        }

        const nextSrc = p.avatar || DEFAULT_AVATAR;
        if (img.src !== nextSrc) {
            img.src = nextSrc;
        }

        if (p.connected === false) {
            el.classList.add('disconnected');
        } else {
            el.classList.remove('disconnected');
        }

        let label = p.name;
        if (gameState && gameState.gamePhase === 'passing' && p.hasPassed) {
            label += ' ✓';
        }
        if (p.connected === false) {
            label += ' (Offline)';
        }
        nameEl.textContent = label;

        if (gameState) {
            if (index === gameState.currentTurn && gameState.gamePhase === 'playing') {
                el.classList.add('active-turn');
            } else {
                el.classList.remove('active-turn');
            }

            if (backContainer && posId !== 'player-me') {
                backContainer.innerHTML = '';
                if (typeof p.cardCount === 'number' && p.cardCount > 0) {
                    const badge = document.createElement('span');
                    badge.className = 'card-back-badge';
                    badge.textContent = `🂠 ${p.cardCount}`;
                    backContainer.appendChild(badge);
                }
            }
        }
    });
}

function updateGameUI(state) {
    const previousPhase = currentPhase;
    currentPhase = state.gamePhase;
    passDirection = state.passDirection;

    if (previousPhase !== 'passing' && currentPhase === 'passing') {
        selectedCards = [];
        hasPassedThisRound = false;
    }

    gamePhaseEl.textContent = `Phase: ${state.gamePhase} (Round ${state.roundNumber + 1})`;
    passDirectionEl.textContent = PASS_DIRECTION_LABELS[state.passDirection] || '';

    if (state.heartsBroken) {
        heartsBrokenBadge.classList.remove('hidden');
    } else {
        heartsBrokenBadge.classList.add('hidden');
    }

    // Pass Arrow
    passArrowEl.className = '';
    if (state.gamePhase === 'passing') {
        if (state.passDirection === 0) passArrowEl.classList.add('rotate-left');
        else if (state.passDirection === 1) passArrowEl.classList.add('rotate-right');
        else if (state.passDirection === 2) passArrowEl.classList.add('rotate-across');
        else passArrowEl.classList.add('hidden');
    } else {
        passArrowEl.classList.add('hidden');
    }

    // Scoreboards (safe DOM construction)
    roundScoreListEl.innerHTML = '';
    totalScoreListEl.innerHTML = '';

    state.players.forEach(p => {
        if (!p) return;

        const roundLi = document.createElement('li');
        const roundName = document.createElement('span');
        roundName.textContent = p.name;
        const roundVal = document.createElement('span');
        roundVal.textContent = String(p.roundScore);
        roundLi.appendChild(roundName);
        roundLi.appendChild(roundVal);
        roundScoreListEl.appendChild(roundLi);

        const totalLi = document.createElement('li');
        const totalName = document.createElement('span');
        totalName.textContent = p.name;
        const totalVal = document.createElement('span');
        totalVal.textContent = String(p.score);
        totalLi.appendChild(totalName);
        totalLi.appendChild(totalVal);
        totalScoreListEl.appendChild(totalLi);
    });

    // Seats & My Score
    renderSeats(state.players, state);
    const me = myPlayerIndex !== -1 ? state.players[myPlayerIndex] : null;
    if (me) {
        document.getElementById('my-score').textContent = `Score: ${me.score} (${me.roundScore})`;
        if (me.hasPassed) {
            hasPassedThisRound = true;
        }
    }

    renderTrick(state.currentTrick);

    if (currentPhase === 'passing' && myPlayerIndex !== -1 && !hasPassedThisRound) {
        passBtn.classList.remove('hidden');
        passBtn.disabled = selectedCards.length !== 3;
    } else {
        passBtn.classList.add('hidden');
        if (currentPhase !== 'passing') {
            selectedCards = [];
            hasPassedThisRound = false;
        }
    }
}

function renderTrick(trick) {
    trickAreaEl.innerHTML = '';
    trick.forEach(play => {
        const relativeIndex = myPlayerIndex === -1
            ? play.playerId
            : (play.playerId - myPlayerIndex + 4) % 4;

        let pos = 'right';
        if (relativeIndex === 0) pos = 'bottom';
        else if (relativeIndex === 1) pos = 'left';
        else if (relativeIndex === 2) pos = 'top';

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

    const topCorner = document.createElement('div');
    topCorner.className = 'corner-top';
    topCorner.appendChild(document.createTextNode(card.rank));
    topCorner.appendChild(document.createElement('br'));
    topCorner.appendChild(document.createTextNode(suitSymbol));

    const center = document.createElement('div');
    center.className = 'center-suit';
    center.textContent = suitSymbol;

    const bottomCorner = document.createElement('div');
    bottomCorner.className = 'corner-bottom';
    bottomCorner.appendChild(document.createTextNode(card.rank));
    bottomCorner.appendChild(document.createElement('br'));
    bottomCorner.appendChild(document.createTextNode(suitSymbol));

    el.appendChild(topCorner);
    el.appendChild(center);
    el.appendChild(bottomCorner);
    return el;
}

function getSuitSymbol(suit) {
    switch (suit) {
        case 'H': return '♥';
        case 'D': return '♦';
        case 'S': return '♠';
        case 'C': return '♣';
        default: return '';
    }
}

function toggleSelection(card, el) {
    if (hasPassedThisRound) return;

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
                    return;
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
    if (hasPassedThisRound) return;
    if (selectedCards.length !== 3) {
        showToast('Please select exactly 3 cards', 'warning');
        return;
    }
    if (!checkOperationCooldown('passCards', 1000)) {
        return;
    }
    setButtonLoading(passBtn, true);
    socket.emit('passCards', selectedCards);
});

function animatePass() {
    const selectedEls = myHandEl.querySelectorAll('.card.selected');

    selectedEls.forEach(el => {
        const clone = el.cloneNode(true);
        const rect = el.getBoundingClientRect();
        clone.style.position = 'fixed';
        clone.style.top = `${rect.top}px`;
        clone.style.left = `${rect.left}px`;
        clone.style.zIndex = '1000';
        clone.classList.remove('selected');
        document.body.appendChild(clone);

        el.style.opacity = '0.35';

        let targetEl = null;
        if (passDirection === 0) targetEl = document.querySelector('#player-left .avatar-img');
        else if (passDirection === 1) targetEl = document.querySelector('#player-right .avatar-img');
        else if (passDirection === 2) targetEl = document.querySelector('#player-top .avatar-img');

        let targetX;
        let targetY;
        if (targetEl) {
            const targetRect = targetEl.getBoundingClientRect();
            targetX = targetRect.left + targetRect.width / 2;
            targetY = targetRect.top + targetRect.height / 2;
        } else {
            const tableRect = document.querySelector('.table').getBoundingClientRect();
            targetX = tableRect.left + tableRect.width / 2;
            targetY = tableRect.top + tableRect.height / 2;
        }

        setTimeout(() => {
            clone.style.transition = 'all 0.5s ease-in';
            clone.style.top = `${targetY}px`;
            clone.style.left = `${targetX}px`;
            clone.style.opacity = '0';
            clone.style.transform = 'scale(0.5)';
        }, 50);

        setTimeout(() => {
            clone.remove();
        }, 600);
    });
}
