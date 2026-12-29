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
const guestProfileNote = document.getElementById('guest-profile-note');
const profileAvatarWrapper = document.getElementById('profile-avatar-wrapper');
const scoreboardModal = document.getElementById('scoreboard');
const scoreListEl = document.getElementById('score-list');
const closeScoreBtn = document.getElementById('close-score');
const roundHistoryModal = document.getElementById('round-history-modal');
const roundHistorySummaryEl = document.getElementById('round-history-summary');
const roundHistoryTableWrap = document.getElementById('round-history-table-wrap');
const closeRoundHistoryBtn = document.getElementById('close-round-history-btn');
const lastTrickModal = document.getElementById('last-trick-modal');
const lastTrickSummaryEl = document.getElementById('last-trick-summary');
const lastTrickCardsEl = document.getElementById('last-trick-cards');
const closeLastTrickBtn = document.getElementById('close-last-trick-btn');

// Auth UI
const authForm = document.getElementById('auth-form');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const authBtn = document.getElementById('auth-btn');
const guestBtn = document.getElementById('guest-btn');
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const statusMsg = document.getElementById('status-msg');

// Lobby UI
const roomListEl = document.getElementById('room-list');
const leaderboardListEl = document.getElementById('leaderboard-list');
const refreshLeaderboardBtn = document.getElementById('refresh-leaderboard-btn');
const quickAiBtn = document.getElementById('quick-ai-btn');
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
const inviteBtn = document.getElementById('invite-btn');
const scoresModalBtn = document.getElementById('scores-modal-btn');
const lastTrickBtn = document.getElementById('last-trick-btn');
const muteBtn = document.getElementById('mute-btn');
const botControlsBar = document.getElementById('bot-controls-bar');
const waitingRoomTitle = document.getElementById('waiting-room-title');
const hostBotActions = document.getElementById('host-bot-actions');
const addBotBtn = document.getElementById('add-bot-btn');
const fillBotsBtn = document.getElementById('fill-bots-btn');
const removeBotBtn = document.getElementById('remove-bot-btn');
const startGameBtn = document.getElementById('start-game-btn');
const notificationArea = document.getElementById('notification-area');
const gamePhaseEl = document.getElementById('game-phase');
const turnBannerEl = document.getElementById('turn-banner');
const passDirectionEl = document.getElementById('pass-direction');
const heartsBrokenBadge = document.getElementById('hearts-broken-badge');
const passArrowEl = document.getElementById('pass-arrow');
const tapHintEl = document.getElementById('tap-hint');
const roundScoreListEl = document.getElementById('round-score-list');
const totalScoreListEl = document.getElementById('total-score-list');
const moonChoiceModal = document.getElementById('moon-choice-modal');
const moonAnimation = document.getElementById('moon-animation');
const moonSubBtn = document.getElementById('moon-sub');
const moonAddBtn = document.getElementById('moon-add');
const effectOverlay = document.getElementById('effect-overlay');
const qsEffectEl = document.getElementById('qs-effect');
const heartBreakEffectEl = document.getElementById('heart-break-effect');
const emoteToggleBtn = document.getElementById('emote-toggle-btn');
const emotePicker = document.getElementById('emote-picker');
const emoteOptions = document.querySelectorAll('.emote-option');

// State
let myUsername = null;
let myIsGuest = false;
let myStats = null;
let currentRoomId = null;
let currentRoomState = null;
let latestGameState = null;
let myPlayerIndex = -1;
let selectedCards = [];
let armedCardKey = null;
let hasPassedThisRound = false;
let currentPhase = 'waiting';
let passDirection = 0;
let myHandData = [];
let selectedAvatar = null;
let isLoginMode = true;
let isOperationInProgress = false;
let pendingSoloAi = false;
let pendingInviteRoomId = new URLSearchParams(window.location.search).get('room');
let wasMyTurn = false;
let effectTimer = null;
let moonTimer = null;
let notificationTimer = null;
let countdownInterval = null;
const emoteTimers = new Map();
const operationCooldowns = new Map();

// --- Utilities ---
function isTouchDevice() {
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 768;
}

function cardKey(card) {
    return `${card.suit}-${card.rank}`;
}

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

function parseTokenPayload() {
    const token = getAuthToken();
    if (!token) return null;
    try {
        const parts = token.split('.');
        if (parts.length < 2) return null;
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
        return JSON.parse(atob(padded));
    } catch (e) {
        return null;
    }
}

function getUsernameFromToken() {
    if (myUsername) return myUsername;
    const payload = parseTokenPayload();
    if (payload && payload.username) {
        myUsername = payload.username;
        myIsGuest = Boolean(payload.isGuest);
        return myUsername;
    }
    return null;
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

function updateMuteButtonIcon() {
    if (!window.HeartsSound) return;
    muteBtn.textContent = window.HeartsSound.isMuted() ? '🔇' : '🔊';
}
updateMuteButtonIcon();

muteBtn.addEventListener('click', () => {
    if (!window.HeartsSound) return;
    const muted = window.HeartsSound.toggleMute();
    updateMuteButtonIcon();
    showToast(muted ? 'Sound muted' : 'Sound enabled', 'info');
});

function updateHandLayoutOverlap() {
    const count = myHandData.length;
    if (count <= 1) {
        document.documentElement.style.setProperty('--card-overlap', '0px');
        return;
    }

    const styles = getComputedStyle(document.documentElement);
    const cardWidth = parseFloat(styles.getPropertyValue('--card-width')) || 70;
    const availableWidth = Math.max(260, window.innerWidth - 28);
    const idealVisibleStep = Math.min(cardWidth * 0.56, (availableWidth - cardWidth) / (count - 1));
    const minStep = Math.max(18, idealVisibleStep);
    const overlap = Math.min(-6, Math.round(minStep - cardWidth));
    document.documentElement.style.setProperty('--card-overlap', `${overlap}px`);
}

window.addEventListener('resize', () => {
    if (myHandData.length > 0) {
        updateHandLayoutOverlap();
    }
});

function isMyTurnNow() {
    return Boolean(
        latestGameState &&
        currentPhase === 'playing' &&
        myPlayerIndex !== -1 &&
        latestGameState.currentTurn === myPlayerIndex &&
        latestGameState.currentTrick.length < 4
    );
}

function evaluateCardLegality(card) {
    if (!window.HeartsRules || !latestGameState) {
        return { ok: true };
    }
    return window.HeartsRules.validatePlayCard({
        hand: myHandData,
        card,
        currentTrick: latestGameState.currentTrick,
        heartsBroken: latestGameState.heartsBroken,
        tricksPlayed: latestGameState.tricksPlayed
    });
}

function clearArmedCard() {
    armedCardKey = null;
    tapHintEl.classList.add('hidden');
    tapHintEl.textContent = '';
}

function resetLocalGameUI() {
    if (countdownInterval) {
        clearInterval(countdownInterval);
        countdownInterval = null;
    }
    myPlayerIndex = -1;
    currentRoomState = null;
    latestGameState = null;
    selectedCards = [];
    clearArmedCard();
    hasPassedThisRound = false;
    wasMyTurn = false;
    currentPhase = 'waiting';
    passDirection = 0;
    myHandData = [];

    myHandEl.innerHTML = '';
    trickAreaEl.innerHTML = '';
    roundScoreListEl.innerHTML = '';
    totalScoreListEl.innerHTML = '';
    gamePhaseEl.textContent = 'Waiting';
    turnBannerEl.classList.add('hidden');
    turnBannerEl.classList.remove('my-turn');
    passDirectionEl.textContent = '';
    heartsBrokenBadge.classList.add('hidden');
    passArrowEl.className = 'hidden';
    passBtn.classList.add('hidden');
    passBtn.disabled = true;
    botControlsBar.classList.add('hidden');
    hostBotActions.classList.add('hidden');
    startGameBtn.classList.add('hidden');
    lastTrickBtn.disabled = true;
    moonChoiceModal.classList.add('hidden');
    scoreboardModal.classList.add('hidden');
    roundHistoryModal.classList.add('hidden');
    lastTrickModal.classList.add('hidden');
    emotePicker.classList.add('hidden');
    document.getElementById('my-score').textContent = 'Score: 0';

    ['player-me', 'player-left', 'player-top', 'player-right'].forEach(posId => {
        const el = document.getElementById(posId);
        if (!el) return;
        el.classList.remove('active-turn', 'disconnected');
        el.querySelector('.avatar-img').src = DEFAULT_AVATAR;
        el.querySelector('.avatar-name').textContent = posId === 'player-me' ? 'Me' : 'Empty';
        const miniScore = el.querySelector('.player-mini-score');
        if (miniScore) {
            miniScore.classList.add('hidden');
            miniScore.textContent = '';
        }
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
                myIsGuest = false;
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

guestBtn.addEventListener('click', async () => {
    if (isOperationInProgress) return;
    isOperationInProgress = true;
    setButtonLoading(guestBtn, true);
    statusMsg.textContent = '';

    try {
        const res = await fetch('/api/guest', { method: 'POST' });
        const data = await res.json();
        if (data.success && data.token) {
            localStorage.setItem('hearts_token', data.token);
            myUsername = data.user.username;
            myIsGuest = true;
            connectSocket(data.token);
        } else {
            statusMsg.textContent = data.error || 'Failed to start guest session';
        }
    } catch (e) {
        statusMsg.textContent = 'Network error';
    } finally {
        isOperationInProgress = false;
        setButtonLoading(guestBtn, false);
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
    getUsernameFromToken();
    statusMsg.textContent = 'Auto-logging in...';
    connectSocket(savedToken);
}

logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('hearts_token');
    currentRoomId = null;
    myUsername = null;
    myIsGuest = false;
    socket.disconnect();
    location.reload();
});

// --- Leaderboard ---
async function loadLeaderboard() {
    try {
        const res = await fetch('/api/leaderboard');
        if (!res.ok) return;
        const data = await res.json();
        renderLeaderboard(data.leaderboard || []);
    } catch (e) {
        console.error('Failed to load leaderboard:', e);
    }
}

function renderLeaderboard(entries) {
    leaderboardListEl.innerHTML = '';
    if (!entries.length) {
        const li = document.createElement('li');
        li.className = 'empty-state';
        li.textContent = 'No completed matches yet. Be the first champion!';
        leaderboardListEl.appendChild(li);
        return;
    }

    const medals = ['🥇', '🥈', '🥉'];
    entries.forEach(entry => {
        const li = document.createElement('li');

        const left = document.createElement('div');
        left.className = 'lb-left';
        const rankSpan = document.createElement('span');
        rankSpan.className = 'lb-rank';
        rankSpan.textContent = medals[entry.rank - 1] || `#${entry.rank}`;
        const nameSpan = document.createElement('span');
        nameSpan.className = 'lb-name';
        nameSpan.textContent = entry.username;
        left.appendChild(rankSpan);
        left.appendChild(nameSpan);

        const right = document.createElement('span');
        right.className = 'lb-meta';
        const moonStr = entry.shoot_moons > 0 ? ` · 🌙${entry.shoot_moons}` : '';
        right.textContent = `${entry.wins}W/${entry.games_played}G (${entry.winRate}%)${moonStr}`;

        li.appendChild(left);
        li.appendChild(right);
        leaderboardListEl.appendChild(li);
    });
}

refreshLeaderboardBtn.addEventListener('click', loadLeaderboard);

// --- Socket Lifecycle ---
socket.on('connect', () => {
    statusMsg.textContent = '';
    const activeName = getUsernameFromToken();
    if (lobbyUsernameEl && activeName) {
        lobbyUsernameEl.textContent = myIsGuest ? `${activeName} (Guest)` : activeName;
    }

    loginScreen.classList.add('hidden');
    if (currentRoomId) {
        socket.emit('joinRoom', currentRoomId);
    } else if (pendingInviteRoomId) {
        const targetRoom = pendingInviteRoomId;
        pendingInviteRoomId = null;
        window.history.replaceState({}, '', window.location.pathname);
        lobbyScreen.classList.remove('hidden');
        loadLeaderboard();
        socket.emit('joinRoom', targetRoom);
    } else {
        lobbyScreen.classList.remove('hidden');
        gameScreen.classList.add('hidden');
        loadLeaderboard();
    }
});

socket.on('connect_error', (err) => {
    const message = err?.message || 'Connection failed';
    if (message.includes('Authentication')) {
        statusMsg.textContent = message;
        localStorage.removeItem('hearts_token');
        currentRoomId = null;
        myUsername = null;
        myIsGuest = false;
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
    setButtonLoading(quickAiBtn, false);
    newRoomNameInput.value = '';
    socket.emit('joinRoom', roomId);
    if (pendingSoloAi) {
        pendingSoloAi = false;
        setTimeout(() => socket.emit('fillBots', roomId), 120);
    }
});

socket.on('roomState', (room) => {
    currentRoomId = room.id;
    currentRoomState = room;
    lobbyScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');
    renderRoomUI(room);
});

// --- Game Events ---
socket.on('gameStarting', ({ countdown }) => {
    if (countdownInterval) clearInterval(countdownInterval);
    let remaining = Math.max(1, Math.round(Number(countdown) || 3));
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
    const prevTrickLen = latestGameState ? latestGameState.currentTrick.length : 0;
    latestGameState = state;
    updateGameUI(state);
    renderHand();

    if (state.currentTrick.length > prevTrickLen && window.HeartsSound) {
        window.HeartsSound.playCard();
    }
});

socket.on('yourHand', (hand) => {
    myHandData = hand;
    clearArmedCard();
    renderHand();
});

socket.on('passAccepted', () => {
    hasPassedThisRound = true;
    setButtonLoading(passBtn, false);
    passBtn.classList.add('hidden');
    if (window.HeartsSound) window.HeartsSound.playPass();
    showToast('Cards Passed', 'success');
    animatePass();
    renderHand();
});

socket.on('playerEmote', ({ playerId, emote }) => {
    const posId = getPositionId(playerId);
    const el = document.getElementById(posId);
    if (!el) return;
    const bubble = el.querySelector('.emote-bubble');
    if (!bubble) return;

    if (emoteTimers.has(posId)) {
        clearTimeout(emoteTimers.get(posId));
    }
    bubble.textContent = emote;
    bubble.classList.remove('hidden');
    emoteTimers.set(posId, setTimeout(() => {
        bubble.classList.add('hidden');
        emoteTimers.delete(posId);
    }, 2800));
});

socket.on('gameOver', (results) => {
    if (window.HeartsSound) window.HeartsSound.playGameOver();
    scoreListEl.innerHTML = '';
    results.forEach(entry => {
        const li = document.createElement('li');
        if (entry.isWinner) li.classList.add('winner-row');

        const left = document.createElement('span');
        const botTag = entry.isBot ? ' 🤖' : '';
        left.textContent = `#${entry.rank} ${entry.name}${botTag}${entry.isWinner ? ' 🏆' : ''}`;
        const right = document.createElement('span');
        right.textContent = `${entry.score} pts`;

        li.appendChild(left);
        li.appendChild(right);
        scoreListEl.appendChild(li);
    });
    scoreboardModal.classList.remove('hidden');
    loadLeaderboard();
});

closeScoreBtn.addEventListener('click', () => {
    scoreboardModal.classList.add('hidden');
});

socket.on('reset', (msg) => {
    showToast(msg, 'warning');
    const keepRoom = currentRoomState;
    resetLocalGameUI();
    if (keepRoom) {
        currentRoomState = keepRoom;
        renderRoomUI(keepRoom);
    }
});

socket.on('error', (msg) => {
    console.warn('[Server Error]:', msg);
    pendingSoloAi = false;
    setButtonLoading(createRoomBtn, false);
    setButtonLoading(quickAiBtn, false);
    setButtonLoading(startGameBtn, false);
    setButtonLoading(passBtn, false);
    showToast(msg, 'error');
});

socket.on('updateStats', (stats) => {
    myStats = stats;
});

// --- Lobby Controls ---
quickAiBtn.addEventListener('click', () => {
    if (!checkOperationCooldown('createRoom', 1000)) {
        showToast('Please wait a moment...', 'warning');
        return;
    }
    const activeName = getUsernameFromToken() || 'Player';
    pendingSoloAi = true;
    setButtonLoading(quickAiBtn, true);
    socket.emit('createRoom', `${activeName} vs AI`);
});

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
    pendingSoloAi = false;
    setButtonLoading(createRoomBtn, true);
    socket.emit('createRoom', name);
});

function renderRoomList(rooms) {
    roomListEl.innerHTML = '';
    if (!rooms || rooms.length === 0) {
        const li = document.createElement('li');
        li.className = 'empty-state';
        li.textContent = 'No rooms yet. Create one below or click "Solo vs AI"!';
        roomListEl.appendChild(li);
        return;
    }

    rooms.forEach(room => {
        const li = document.createElement('li');
        const info = document.createElement('span');
        const botInfo = room.botCount > 0 ? ` · ${room.botCount} AI` : '';
        info.textContent = `${room.name} (${room.playerCount}/4${botInfo}) - ${room.status}`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = room.status === 'playing' && room.playerCount >= 4 ? 'Watch' : 'Join';
        btn.addEventListener('click', () => socket.emit('joinRoom', room.id));

        li.appendChild(info);
        li.appendChild(btn);
        roomListEl.appendChild(li);
    });
}

// --- Bot Controls & Invite ---
addBotBtn.addEventListener('click', () => {
    if (!currentRoomId || !checkOperationCooldown('botAction', 350)) return;
    socket.emit('addBot', currentRoomId);
});

fillBotsBtn.addEventListener('click', () => {
    if (!currentRoomId || !checkOperationCooldown('botAction', 500)) return;
    socket.emit('fillBots', currentRoomId);
});

removeBotBtn.addEventListener('click', () => {
    if (!currentRoomId || !checkOperationCooldown('botAction', 350)) return;
    socket.emit('removeBot', currentRoomId);
});

inviteBtn.addEventListener('click', async () => {
    if (!currentRoomId) return;
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(currentRoomId)}`;
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(inviteUrl);
            showToast('Invite link copied!', 'success');
            return;
        }
    } catch (e) {
        // Fallback below
    }
    showToast(`Share link: ${inviteUrl}`, 'info');
});

// --- Round History & Last Trick Modals ---
scoresModalBtn.addEventListener('click', () => {
    renderRoundHistoryModal();
    roundHistoryModal.classList.remove('hidden');
});

closeRoundHistoryBtn.addEventListener('click', () => {
    roundHistoryModal.classList.add('hidden');
});

roundHistoryModal.addEventListener('click', (event) => {
    if (event.target === roundHistoryModal) roundHistoryModal.classList.add('hidden');
});

function renderRoundHistoryModal() {
    roundHistorySummaryEl.innerHTML = '';
    roundHistoryTableWrap.innerHTML = '';

    if (!latestGameState || !latestGameState.players) {
        roundHistorySummaryEl.textContent = 'Game has not started yet.';
        return;
    }

    const activePlayers = latestGameState.players.filter(Boolean);
    const summaryList = document.createElement('ul');
    summaryList.id = 'score-list';
    [...activePlayers].sort((a, b) => a.score - b.score).forEach(p => {
        const li = document.createElement('li');
        const left = document.createElement('span');
        left.textContent = p.isBot ? `${p.name} 🤖` : p.name;
        const right = document.createElement('span');
        right.textContent = `Total: ${p.score} (Round: +${p.roundScore})`;
        li.appendChild(left);
        li.appendChild(right);
        summaryList.appendChild(li);
    });
    roundHistorySummaryEl.appendChild(summaryList);

    const history = latestGameState.roundHistory || [];
    if (history.length === 0) {
        const p = document.createElement('p');
        p.textContent = 'Round-by-round history will appear after Round 1 finishes.';
        roundHistoryTableWrap.appendChild(p);
        return;
    }

    const table = document.createElement('table');
    table.className = 'history-table';

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    const roundTh = document.createElement('th');
    roundTh.textContent = 'Round';
    headRow.appendChild(roundTh);
    history[0].scores.forEach(s => {
        const th = document.createElement('th');
        th.textContent = s.name;
        headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    history.forEach(entry => {
        const tr = document.createElement('tr');
        const tdRound = document.createElement('td');
        tdRound.textContent = `#${entry.round}`;
        tr.appendChild(tdRound);
        entry.scores.forEach(s => {
            const td = document.createElement('td');
            const delta = s.roundScore >= 0 ? `+${s.roundScore}` : String(s.roundScore);
            td.textContent = `${s.totalScore} (${delta})`;
            tr.appendChild(td);
        });
        tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    roundHistoryTableWrap.appendChild(table);
}

lastTrickBtn.addEventListener('click', () => {
    if (!latestGameState || !latestGameState.lastTrick) return;
    const lt = latestGameState.lastTrick;
    lastTrickSummaryEl.textContent = `Won by ${lt.winnerName} (+${lt.points} pts)`;
    lastTrickCardsEl.innerHTML = '';

    lt.cards.forEach(entry => {
        const item = document.createElement('div');
        item.className = 'last-trick-item';
        if (entry.playerId === lt.winnerId) {
            item.classList.add('trick-winner');
        }
        const cardEl = createCardElement(entry.card);
        const label = document.createElement('div');
        label.className = 'last-trick-player';
        label.textContent = entry.playerId === lt.winnerId ? `${entry.name} ★` : entry.name;
        item.appendChild(cardEl);
        item.appendChild(label);
        lastTrickCardsEl.appendChild(item);
    });

    lastTrickModal.classList.remove('hidden');
});

closeLastTrickBtn.addEventListener('click', () => {
    lastTrickModal.classList.add('hidden');
});

lastTrickModal.addEventListener('click', (event) => {
    if (event.target === lastTrickModal) lastTrickModal.classList.add('hidden');
});

// --- Emotes ---
emoteToggleBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    emotePicker.classList.toggle('hidden');
});

emoteOptions.forEach(btn => {
    btn.addEventListener('click', () => {
        const emote = btn.dataset.emote;
        socket.emit('sendEmote', emote);
        emotePicker.classList.add('hidden');
    });
});

document.addEventListener('click', (event) => {
    if (!emotePicker.classList.contains('hidden') && !emotePicker.contains(event.target) && event.target !== emoteToggleBtn) {
        emotePicker.classList.add('hidden');
    }
});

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

    if (myIsGuest) {
        guestProfileNote.classList.remove('hidden');
        profileAvatarWrapper.classList.add('hidden');
        renderProfileStats({ rank: '-', wins: 0, games_played: 0, shoot_moons: 0, busts: 0 });
        renderMatchHistory([]);
        return;
    }

    guestProfileNote.classList.add('hidden');
    profileAvatarWrapper.classList.remove('hidden');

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
        if (window.HeartsSound) window.HeartsSound.playShootMoon();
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
        if (window.HeartsSound) window.HeartsSound.playHeartsBroken();
        heartBreakEffectEl.classList.remove('hidden');
    } else if (data.type === 'queenSpades') {
        if (window.HeartsSound) window.HeartsSound.playQueenSpades();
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
    loadLeaderboard();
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

    renderSeats(room.players, room.status === 'playing' ? latestGameState : null);

    const isHost = room.hostId === activeUsername;
    const seatedCount = room.players.filter(p => p !== null).length;
    const isFull = seatedCount === 4;

    if (room.status === 'waiting') {
        botControlsBar.classList.remove('hidden');
        waitingRoomTitle.textContent = `${room.name} (${seatedCount}/4 Players)`;
        gamePhaseEl.textContent = `Waiting (${seatedCount}/4)`;
        turnBannerEl.classList.add('hidden');

        if (isHost) {
            hostBotActions.classList.remove('hidden');
            addBotBtn.disabled = isFull;
            fillBotsBtn.disabled = isFull;
            removeBotBtn.disabled = (room.botCount || 0) === 0;
            if (isFull) {
                startGameBtn.classList.remove('hidden');
            } else {
                startGameBtn.classList.add('hidden');
            }
        } else {
            hostBotActions.classList.add('hidden');
            startGameBtn.classList.add('hidden');
        }
    } else {
        botControlsBar.classList.add('hidden');
        hostBotActions.classList.add('hidden');
        startGameBtn.classList.add('hidden');
    }
}

function renderSeats(players, gameState) {
    players.forEach((p, index) => {
        const posId = getPositionId(index);
        const el = document.getElementById(posId);
        if (!el) return;

        const img = el.querySelector('.avatar-img');
        const nameEl = el.querySelector('.avatar-name');
        const miniScoreEl = el.querySelector('.player-mini-score');
        const backContainer = el.querySelector('.card-back-container');

        if (!p) {
            img.src = DEFAULT_AVATAR;
            nameEl.textContent = 'Empty';
            el.classList.remove('active-turn', 'disconnected');
            if (miniScoreEl) {
                miniScoreEl.classList.add('hidden');
                miniScoreEl.textContent = '';
            }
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

            if (miniScoreEl) {
                miniScoreEl.classList.remove('hidden');
                miniScoreEl.textContent = `${p.score} (+${p.roundScore})`;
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

function updateTurnBanner(state) {
    turnBannerEl.classList.remove('hidden', 'my-turn');
    if (state.gamePhase === 'passing') {
        if (myPlayerIndex === -1) {
            turnBannerEl.textContent = 'Players are passing 3 cards...';
        } else if (hasPassedThisRound) {
            turnBannerEl.textContent = 'Waiting for others to pass...';
        } else {
            turnBannerEl.textContent = 'Select 3 cards to pass';
            turnBannerEl.classList.add('my-turn');
        }
        return;
    }

    if (state.gamePhase === 'playing') {
        const activePlayer = state.players[state.currentTurn];
        if (myPlayerIndex !== -1 && state.currentTurn === myPlayerIndex && state.currentTrick.length < 4) {
            turnBannerEl.textContent = '★ Your Turn!';
            turnBannerEl.classList.add('my-turn');
            if (!wasMyTurn && window.HeartsSound) {
                window.HeartsSound.playYourTurn();
            }
            wasMyTurn = true;
        } else {
            wasMyTurn = false;
            turnBannerEl.textContent = activePlayer ? `${activePlayer.name}'s turn` : 'Playing...';
        }
        return;
    }

    wasMyTurn = false;
    if (state.gamePhase === 'moon_decision') {
        turnBannerEl.textContent = '🌙 Shoot the Moon decision...';
    } else if (state.gamePhase === 'waiting_next_round') {
        turnBannerEl.textContent = 'Next round starting soon...';
    } else {
        turnBannerEl.classList.add('hidden');
    }
}

function updateGameUI(state) {
    const previousPhase = currentPhase;
    currentPhase = state.gamePhase;
    passDirection = state.passDirection;

    botControlsBar.classList.add('hidden');
    lastTrickBtn.disabled = !state.lastTrick;

    if (previousPhase !== 'passing' && currentPhase === 'passing') {
        selectedCards = [];
        hasPassedThisRound = false;
    }
    if (previousPhase !== currentPhase) {
        clearArmedCard();
    }

    gamePhaseEl.textContent = `Round ${state.roundNumber + 1}`;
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

    // Scoreboards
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
        document.getElementById('my-score').textContent = `Score: ${me.score} (+${me.roundScore})`;
        if (me.hasPassed) {
            hasPassedThisRound = true;
        }
    }

    updateTurnBanner(state);
    renderTrick(state.currentTrick);

    if (currentPhase === 'passing' && myPlayerIndex !== -1 && !hasPassedThisRound) {
        passBtn.classList.remove('hidden');
        passBtn.textContent = `Pass Selected (${selectedCards.length}/3)`;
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
            if (window.HeartsSound) window.HeartsSound.playSelect();
        }
    } else {
        selectedCards.splice(index, 1);
        el.classList.remove('selected');
        if (window.HeartsSound) window.HeartsSound.playSelect();
    }
    passBtn.textContent = `Pass Selected (${selectedCards.length}/3)`;
    passBtn.disabled = selectedCards.length !== 3;
}

function renderHand() {
    updateHandLayoutOverlap();
    myHandEl.innerHTML = '';

    const myTurn = isMyTurnNow();
    if (!myTurn && armedCardKey) {
        clearArmedCard();
    }

    let playableOrder = 0;
    myHandData.forEach(card => {
        const cardEl = createCardElement(card);
        const key = cardKey(card);

        if (currentPhase === 'passing') {
            if (hasPassedThisRound) {
                cardEl.classList.add('card-locked');
            } else {
                cardEl.classList.add('card-selectable');
            }
            if (selectedCards.some(c => c.suit === card.suit && c.rank === card.rank)) {
                cardEl.classList.add('selected');
            }
        } else if (myTurn) {
            const check = evaluateCardLegality(card);
            if (check.ok) {
                cardEl.classList.add('card-playable');
                cardEl.style.setProperty('--shimmer-delay', `${(playableOrder * 0.18).toFixed(2)}s`);
                playableOrder += 1;
                if (armedCardKey === key) {
                    cardEl.classList.add('card-armed');
                }
            } else {
                cardEl.classList.add('card-disabled');
                cardEl.dataset.disabledReason = check.error;
            }
        }

        cardEl.addEventListener('click', () => {
            if (currentPhase === 'passing') {
                toggleSelection(card, cardEl);
                return;
            }

            if (currentPhase === 'playing') {
                if (!isMyTurnNow()) {
                    showToast('Not your turn yet', 'info');
                    return;
                }

                const check = evaluateCardLegality(card);
                if (!check.ok) {
                    showToast(check.error, 'warning');
                    return;
                }

                // On touchscreens / small screens, tap once to arm, tap again to play (prevents mis-taps!)
                if (isTouchDevice() && armedCardKey !== key) {
                    armedCardKey = key;
                    tapHintEl.textContent = `Tap ${card.rank}${getSuitSymbol(card.suit)} again to play`;
                    tapHintEl.classList.remove('hidden');
                    if (window.HeartsSound) window.HeartsSound.playSelect();
                    renderHand();
                    return;
                }

                if (!checkOperationCooldown('playCard', 300)) {
                    return;
                }
                clearArmedCard();
                socket.emit('playCard', card);
            }
        });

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
