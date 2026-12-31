const socket = io({ autoConnect: false });

const DEFAULT_AVATAR = (window.HeartsAvatars && window.HeartsAvatars.DEFAULT_AVATAR)
    || `data:image/svg+xml;base64,${btoa(
        unescape(
            encodeURIComponent(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#1e4d33"/></svg>'
            )
        )
    )}`;

function t(key, vars) {
    return window.HeartsI18n ? window.HeartsI18n.t(key, vars) : key;
}

// Screens & Modals
const loginScreen = document.getElementById('login-screen');
const lobbyScreen = document.getElementById('lobby-screen');
const gameScreen = document.getElementById('game-screen');
const profileModal = document.getElementById('profile-modal');
const guestProfileNote = document.getElementById('guest-profile-note');
const profileAvatarWrapper = document.getElementById('profile-avatar-wrapper');
const passwordModal = document.getElementById('password-modal');
const passwordModalTitle = document.getElementById('password-modal-title');
const passwordModalForm = document.getElementById('password-modal-form');
const joinRoomPasswordInput = document.getElementById('join-room-password');
const passwordCancelBtn = document.getElementById('password-cancel-btn');
const scoreboardModal = document.getElementById('scoreboard');
const scoreListEl = document.getElementById('score-list');
const eloStatusNoteEl = document.getElementById('elo-status-note');
const seriesSummaryBoxEl = document.getElementById('series-summary-box');
const matchHighlightsEl = document.getElementById('match-highlights');
const matchReviewSummaryEl = document.getElementById('match-review-summary');
const readyNextBtn = document.getElementById('ready-next-btn');
const saveShareCardBtn = document.getElementById('save-share-card-btn');
const closeScoreBtn = document.getElementById('close-score');
const roundHistoryModal = document.getElementById('round-history-modal');
const roundHistorySummaryEl = document.getElementById('round-history-summary');
const roundReviewBoxEl = document.getElementById('round-review-box');
const roundHistoryTableWrap = document.getElementById('round-history-table-wrap');
const closeRoundHistoryBtn = document.getElementById('close-round-history-btn');
const lastTrickModal = document.getElementById('last-trick-modal');
const lastTrickSummaryEl = document.getElementById('last-trick-summary');
const lastTrickCardsEl = document.getElementById('last-trick-cards');
const closeLastTrickBtn = document.getElementById('close-last-trick-btn');
const sharePreviewModal = document.getElementById('share-preview-modal');
const sharePreviewImg = document.getElementById('share-preview-img');
const downloadSharePngBtn = document.getElementById('download-share-png-btn');
const closeSharePreviewBtn = document.getElementById('close-share-preview-btn');
const editRulesModal = document.getElementById('edit-rules-modal');
const editRulesForm = document.getElementById('edit-rules-form');
const closeEditRulesBtn = document.getElementById('close-edit-rules-btn');
const editRuleTargetScoreEl = document.getElementById('edit-rule-target-score');
const editRuleSeriesLengthEl = document.getElementById('edit-rule-series-length');
const editRuleAiDifficultyEl = document.getElementById('edit-rule-ai-difficulty');
const editRuleJackDiamondsEl = document.getElementById('edit-rule-jack-diamonds');
const editRuleExactResetEl = document.getElementById('edit-rule-exact-reset');
const editRuleAllowDoubleEl = document.getElementById('edit-rule-allow-double');
const editRuleSecretBountyEl = document.getElementById('edit-rule-secret-bounty');
const editRuleChaosModeEl = document.getElementById('edit-rule-chaos-mode');
const editRuleTeamModeEl = document.getElementById('edit-rule-team-mode');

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
const leaderboardTabBtns = document.querySelectorAll('.lb-tab');
const leaderboardPeriodBar = document.getElementById('leaderboard-period-bar');
const leaderboardPeriodBtns = document.querySelectorAll('.lb-period-btn');
const refreshLeaderboardBtn = document.getElementById('refresh-leaderboard-btn');
const quickAiBtn = document.getElementById('quick-ai-btn');
const createRoomForm = document.getElementById('create-room-form');
const newRoomNameInput = document.getElementById('new-room-name');
const newRoomPasswordInput = document.getElementById('new-room-password');
const ruleTargetScoreEl = document.getElementById('rule-target-score');
const ruleSeriesLengthEl = document.getElementById('rule-series-length');
const ruleAiDifficultyEl = document.getElementById('rule-ai-difficulty');
const ruleJackDiamondsEl = document.getElementById('rule-jack-diamonds');
const rulePrivateRoomEl = document.getElementById('rule-private-room');
const ruleExactResetEl = document.getElementById('rule-exact-reset');
const ruleAllowDoubleEl = document.getElementById('rule-allow-double');
const ruleSecretBountyEl = document.getElementById('rule-secret-bounty');
const ruleChaosModeEl = document.getElementById('rule-chaos-mode');
const ruleTeamModeEl = document.getElementById('rule-team-mode');
const createRoomBtn = document.getElementById('create-room-btn');
const lobbyUsernameEl = document.getElementById('lobby-username');
const showProfileBtn = document.getElementById('show-profile-btn');
const inGameProfileBtn = document.getElementById('in-game-profile-btn');
const logoutBtn = document.getElementById('logout-btn');
const closeProfileBtn = document.getElementById('close-profile-btn');
const profileStatsEl = document.getElementById('profile-stats');
const profileRivalrySectionEl = document.getElementById('profile-rivalry-section');
const matchHistoryListEl = document.getElementById('match-history-list');

// Avatar UI
const avatarUpload = document.getElementById('avatar-upload');
const saveAvatarBtn = document.getElementById('save-avatar-btn');
const currentAvatarImg = document.getElementById('current-avatar');
const avatarOptionsContainer = document.getElementById('avatar-options');

// Game UI
const tableEl = document.querySelector('.table');
const myHandEl = document.getElementById('my-hand');
const trickAreaEl = document.getElementById('trick-area');
const passBtn = document.getElementById('pass-btn');
const leaveRoomBtn = document.getElementById('leave-room-btn');
const inviteBtn = document.getElementById('invite-btn');
const scoresModalBtn = document.getElementById('scores-modal-btn');
const lastTrickBtn = document.getElementById('last-trick-btn');
const pauseBtn = document.getElementById('pause-btn');
const pauseOverlay = document.getElementById('pause-overlay');
const pauseOverlayBy = document.getElementById('pause-overlay-by');
const resumeGameBtn = document.getElementById('resume-game-btn');
const muteBtn = document.getElementById('mute-btn');
const botControlsBar = document.getElementById('bot-controls-bar');
const waitingRoomTitle = document.getElementById('waiting-room-title');
const waitingRoomRulesEl = document.getElementById('waiting-room-rules');
const hostBotActions = document.getElementById('host-bot-actions');
const addBotBtn = document.getElementById('add-bot-btn');
const fillBotsBtn = document.getElementById('fill-bots-btn');
const removeBotBtn = document.getElementById('remove-bot-btn');
const editRulesBtn = document.getElementById('edit-rules-btn');
const startGameBtn = document.getElementById('start-game-btn');
const notificationArea = document.getElementById('notification-area');
const gamePhaseEl = document.getElementById('game-phase');
const turnBannerEl = document.getElementById('turn-banner');
const turnTimerEl = document.getElementById('turn-timer');
const passDirectionEl = document.getElementById('pass-direction');
const heartsBrokenBadge = document.getElementById('hearts-broken-badge');
const passArrowEl = document.getElementById('pass-arrow');
const tapHintEl = document.getElementById('tap-hint');
const autoPlayBanner = document.getElementById('autoplay-banner');
const autoPlayToggleBtn = document.getElementById('autoplay-toggle-btn');
const spectatorBadge = document.getElementById('spectator-badge');
const switchViewBtn = document.getElementById('switch-view-btn');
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
const danmakuForm = document.getElementById('danmaku-form');
const danmakuInput = document.getElementById('danmaku-input');
const danmakuLane = document.getElementById('danmaku-lane');
const moonThreatBanner = document.getElementById('moon-threat-banner');
const rivalryBanner = document.getElementById('rivalry-banner');
const variantStatusBarEl = document.getElementById('variant-status-bar');
const doublePromptCardEl = document.getElementById('double-prompt-card');
const doublePromptTitleEl = document.getElementById('double-prompt-title');
const doubleConfirmBtn = document.getElementById('double-confirm-btn');
const doubleSkipBtn = document.getElementById('double-skip-btn');
const bountyChoiceCardEl = document.getElementById('bounty-choice-card');
const bountyChoiceBtnsEl = document.getElementById('bounty-choice-btns');
const flagPickerBar = document.getElementById('flag-picker-bar');
const flagOptBtns = document.querySelectorAll('.flag-opt-btn');
const flagDismissBtn = document.getElementById('flag-dismiss-btn');
const spectatorGuessCard = document.getElementById('spectator-guess-card');
const spectatorGuessBtnsEl = document.getElementById('spectator-guess-btns');
const feltInlayEl = document.querySelector('.table-felt-inlay');
const throwPicker = document.getElementById('throw-picker');
const throwPickerTitle = document.getElementById('throw-picker-title');
const throwItemBtns = document.querySelectorAll('.throw-item-btn');
const appearanceBtn = document.getElementById('appearance-btn');
const appearancePopover = document.getElementById('appearance-popover');
const themeSwatchBtns = document.querySelectorAll('.theme-swatch');
const soundPackBtns = document.querySelectorAll('.sound-pack-btn[data-sound-pack]');
const hapticsToggleBtn = document.getElementById('haptics-toggle-btn');
const langToggleBtns = document.querySelectorAll('.lang-toggle-btn');

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
}

// State
let myUsername = null;
let myIsGuest = false;
let myStats = null;
let currentRoomId = null;
let currentRoomState = null;
let latestRoomsList = [];
let latestLeaderboard = [];
let latestRivalries = null;
let activeLeaderboardTab = 'elo';
let activeLeaderboardPeriod = 'all';
let latestGameState = null;
let latestMatchSummary = null;
let latestShareCardDataUrl = null;
let latestRoundReview = null;
let hasClickedReadyNext = false;
let pendingDoubleCard = null;
let activeBounty = null;
let dismissedFlagRound = -1;
let mySpectatorGuessSeat = null;
let lastObservedRound = -1;
let myPlayerIndex = -1;
let spectatorPerspective = 0;
let selectedCards = [];
let newlyReceivedKeys = new Set();
let newCardsTimer = null;
let armedCardKey = null;
let hasPassedThisRound = false;
let currentPhase = 'waiting';
let passDirection = 0;
let myHandData = [];
let selectedAvatar = null;
let isLoginMode = true;
let isOperationInProgress = false;
let pendingSoloAi = false;
let pendingPasswordRoomId = null;
let pendingInviteRoomId = new URLSearchParams(window.location.search).get('room');
let wasMyTurn = false;
let shouldAnimateDeal = false;
let pendingThrowSeat = null;
let danmakuTrackToggle = 0;
let effectTimer = null;
let moonTimer = null;
let tableShakeTimer = null;
let climaxTimer = null;
let rivalryBannerTimer = null;
let notificationTimer = null;
let countdownInterval = null;
let turnTimerInterval = null;
const emoteTimers = new Map();
const seatReactTimers = new Map();
const operationCooldowns = new Map();

// --- i18n Initialization ---
if (window.HeartsI18n) {
    window.HeartsI18n.applyToDom();
}

const lobbyRulesBtn = document.getElementById('lobby-rules-btn');
const inGameRulesBtn = document.getElementById('in-game-rules-btn');
if (lobbyRulesBtn) {
    lobbyRulesBtn.addEventListener('click', () => {
        if (window.HeartsRulesGuide) {
            const target = window.HeartsMultiGame ? window.HeartsMultiGame.getSelectedGameType() : 'hearts';
            window.HeartsRulesGuide.open(target);
        }
    });
}
if (inGameRulesBtn) {
    inGameRulesBtn.addEventListener('click', () => {
        if (window.HeartsRulesGuide) {
            const target = latestGameState?.gameType || currentRoomState?.gameType || 'hearts';
            window.HeartsRulesGuide.open(target);
        }
    });
}

langToggleBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        if (!window.HeartsI18n) return;
        window.HeartsI18n.toggleLang();
        authBtn.textContent = isLoginMode ? t('tabLogin') : t('tabRegister');
        if (window.HeartsMultiGame) {
            window.HeartsMultiGame.syncLobbyOptionsForGame(window.HeartsMultiGame.getSelectedGameType());
        }
        renderRoomList(latestRoomsList);
        renderActiveLeaderboardTab();
        syncHapticsUI();
        if (currentRoomState) renderRoomUI(currentRoomState);
        if (latestGameState) updateGameUI(latestGameState);
        const rulesModal = document.getElementById('rules-guide-modal');
        if (rulesModal && !rulesModal.classList.contains('hidden') && window.HeartsRulesGuide) {
            window.HeartsRulesGuide.render();
        }
    });
});

// --- Utilities ---
function isTouchDevice() {
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 768;
}

function cardKey(card) {
    return `${card.suit}-${card.rank}`;
}

function getPassDirectionLabel(dir, isTeamMode = false) {
    if (dir === 0) return t('passLeft');
    if (dir === 1) return t('passRight');
    if (dir === 2) return isTeamMode ? t('passToTeammate') : t('passAcross');
    if (dir === 3) return t('passHold');
    return '';
}

function setButtonLoading(button, isLoading) {
    if (!button) return;
    if (isLoading) {
        if (!button.dataset.originalText) {
            button.dataset.originalText = button.textContent;
        }
        button.disabled = true;
        button.textContent = '...';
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

function getMaxPlayers() {
    return latestGameState?.maxPlayers || currentRoomState?.maxPlayers || 4;
}

function getBaseSeatIndex() {
    const maxP = getMaxPlayers();
    return myPlayerIndex === -1 ? (spectatorPerspective % maxP) : myPlayerIndex;
}

function getPositionId(seatIndex) {
    const maxP = getMaxPlayers();
    const base = getBaseSeatIndex();
    const relativeIndex = (seatIndex - base + maxP) % maxP;
    if (maxP === 3) {
        if (relativeIndex === 0) return 'player-me';
        if (relativeIndex === 1) return 'player-right';
        return 'player-left';
    }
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

    let suitTransitions = 0;
    if (window.innerWidth > 640) {
        for (let i = 1; i < count; i++) {
            if (myHandData[i].suit !== myHandData[i - 1].suit) {
                suitTransitions += 1;
            }
        }
    }

    const styles = getComputedStyle(document.documentElement);
    const cardWidth = parseFloat(styles.getPropertyValue('--card-width')) || 70;
    const suitGapTotal = suitTransitions * 8;
    const availableWidth = Math.max(260, window.innerWidth - 24 - suitGapTotal);
    const idealVisibleStep = Math.min(cardWidth * 0.56, (availableWidth - cardWidth) / (count - 1));
    const stepFloor = count >= 18 ? 13 : (count >= 15 ? 15 : 18);
    const minStep = Math.max(stepFloor, idealVisibleStep);
    const overlap = Math.min(-6, Math.floor(minStep - cardWidth));
    document.documentElement.style.setProperty('--card-overlap', `${overlap}px`);
}

window.addEventListener('resize', () => {
    if (armedCardKey && !isTouchDevice()) {
        clearArmedCard();
        if (myHandData.length > 0) renderHand();
        return;
    }
    if (myHandData.length > 0) {
        updateHandLayoutOverlap();
    }
});

function isMyTurnNow() {
    if (!latestGameState || latestGameState.paused || currentPhase !== 'playing' || myPlayerIndex === -1) {
        return false;
    }
    if (latestGameState.currentTurn !== myPlayerIndex) return false;
    const gt = latestGameState.gameType || 'hearts';
    if (gt === 'bigtwo' || gt === 'doudizhu' || gt === 'cheat') return true;
    return (latestGameState.currentTrick || []).length < 4;
}

function evaluateCardLegality(card) {
    if (!latestGameState) {
        return { ok: true };
    }
    const gt = latestGameState.gameType || 'hearts';
    if (gt !== 'hearts') {
        if (window.HeartsMultiGame) {
            return window.HeartsMultiGame.evaluateSingleCardLegality(gt, card, myHandData, latestGameState);
        }
        return { ok: true };
    }
    if (!window.HeartsRules) {
        return { ok: true };
    }
    return window.HeartsRules.validatePlayCard({
        hand: myHandData,
        card,
        currentTrick: latestGameState.currentTrick,
        heartsBroken: latestGameState.heartsBroken,
        tricksPlayed: latestGameState.tricksPlayed,
        doublePig: Boolean(latestGameState.chaosEvent && latestGameState.chaosEvent.id === 'doublePig')
    });
}

function clearArmedCard() {
    armedCardKey = null;
    tapHintEl.classList.add('hidden');
    tapHintEl.textContent = '';
}

function clearNewCardsHighlight() {
    if (newCardsTimer) {
        clearTimeout(newCardsTimer);
        newCardsTimer = null;
    }
    newlyReceivedKeys.clear();
}

function updateTurnTimerDisplay() {
    if (!latestGameState) {
        turnTimerEl.classList.add('hidden');
        turnTimerEl.classList.remove('timer-warn', 'timer-danger');
        return;
    }
    if (latestGameState.paused) {
        if (typeof latestGameState.pausedTurnRemainingMs === 'number') {
            const frozenSec = Math.max(1, Math.ceil(latestGameState.pausedTurnRemainingMs / 1000));
            turnTimerEl.textContent = `⏸ ${frozenSec}s`;
            turnTimerEl.classList.remove('hidden', 'timer-warn', 'timer-danger');
        } else {
            turnTimerEl.classList.add('hidden');
            turnTimerEl.classList.remove('timer-warn', 'timer-danger');
        }
        return;
    }
    if (!latestGameState.turnDeadline) {
        turnTimerEl.classList.add('hidden');
        turnTimerEl.classList.remove('timer-warn', 'timer-danger');
        return;
    }
    const remainingSec = Math.max(0, Math.ceil((latestGameState.turnDeadline - Date.now()) / 1000));
    turnTimerEl.textContent = `⏱ ${remainingSec}s`;
    turnTimerEl.classList.remove('hidden', 'timer-warn', 'timer-danger');
    if (remainingSec <= 5) {
        turnTimerEl.classList.add('timer-danger');
    } else if (remainingSec <= 10) {
        turnTimerEl.classList.add('timer-warn');
    }
}

function startTurnTimerLoop() {
    if (turnTimerInterval) clearInterval(turnTimerInterval);
    updateTurnTimerDisplay();
    turnTimerInterval = setInterval(updateTurnTimerDisplay, 250);
}

function stopTurnTimerLoop() {
    if (turnTimerInterval) {
        clearInterval(turnTimerInterval);
        turnTimerInterval = null;
    }
    turnTimerEl.classList.add('hidden');
}

function resetLocalGameUI() {
    if (countdownInterval) {
        clearInterval(countdownInterval);
        countdownInterval = null;
    }
    stopTurnTimerLoop();
    clearNewCardsHighlight();
    myPlayerIndex = -1;
    spectatorPerspective = 0;
    currentRoomState = null;
    latestGameState = null;
    selectedCards = [];
    clearArmedCard();
    hasPassedThisRound = false;
    wasMyTurn = false;
    shouldAnimateDeal = false;
    currentPhase = 'waiting';
    passDirection = 0;
    myHandData = [];

    myHandEl.innerHTML = '';
    trickAreaEl.innerHTML = '';
    roundScoreListEl.innerHTML = '';
    totalScoreListEl.innerHTML = '';
    gamePhaseEl.textContent = t('waitingCount', { count: 0 });
    turnBannerEl.classList.add('hidden');
    turnBannerEl.classList.remove('my-turn', 'paused-banner', 'teammate-pass');
    passDirectionEl.textContent = '';
    heartsBrokenBadge.classList.add('hidden');
    passArrowEl.className = 'hidden';
    passBtn.classList.add('hidden');
    passBtn.disabled = true;
    pauseBtn.classList.add('hidden');
    pauseBtn.classList.remove('active');
    pauseOverlay.classList.add('hidden');
    autoPlayBanner.classList.add('hidden');
    autoPlayToggleBtn.classList.add('hidden');
    autoPlayToggleBtn.classList.remove('active');
    spectatorBadge.classList.add('hidden');
    switchViewBtn.classList.add('hidden');
    botControlsBar.classList.add('hidden');
    hostBotActions.classList.add('hidden');
    startGameBtn.classList.add('hidden');
    lastTrickBtn.disabled = true;
    moonChoiceModal.classList.add('hidden');
    scoreboardModal.classList.add('hidden');
    roundHistoryModal.classList.add('hidden');
    lastTrickModal.classList.add('hidden');
    if (sharePreviewModal) sharePreviewModal.classList.add('hidden');
    if (editRulesModal) editRulesModal.classList.add('hidden');
    emotePicker.classList.add('hidden');
    if (throwPicker) throwPicker.classList.add('hidden');
    if (appearancePopover) appearancePopover.classList.add('hidden');
    if (moonThreatBanner) moonThreatBanner.classList.add('hidden');
    if (rivalryBanner) rivalryBanner.classList.add('hidden');
    if (variantStatusBarEl) {
        variantStatusBarEl.classList.add('hidden');
        variantStatusBarEl.innerHTML = '';
    }
    if (doublePromptCardEl) doublePromptCardEl.classList.add('hidden');
    if (bountyChoiceCardEl) bountyChoiceCardEl.classList.add('hidden');
    if (flagPickerBar) flagPickerBar.classList.add('hidden');
    if (spectatorGuessCard) spectatorGuessCard.classList.add('hidden');
    if (seriesSummaryBoxEl) seriesSummaryBoxEl.classList.add('hidden');
    if (rivalryBannerTimer) {
        clearTimeout(rivalryBannerTimer);
        rivalryBannerTimer = null;
    }
    if (feltInlayEl) feltInlayEl.classList.remove('moon-threat-active');
    if (tableEl) tableEl.classList.remove('seats-3');
    if (window.HeartsMultiGame) window.HeartsMultiGame.reset();
    if (danmakuLane) danmakuLane.innerHTML = '';
    latestMatchSummary = null;
    latestShareCardDataUrl = null;
    latestRoundReview = null;
    hasClickedReadyNext = false;
    pendingDoubleCard = null;
    activeBounty = null;
    dismissedFlagRound = -1;
    mySpectatorGuessSeat = null;
    lastObservedRound = -1;
    pendingThrowSeat = null;
    document.getElementById('my-score').textContent = 'Score: 0';

    ['player-me', 'player-left', 'player-top', 'player-right'].forEach(posId => {
        const el = document.getElementById(posId);
        if (!el) return;
        el.classList.remove('active-turn', 'disconnected', 'team-blue', 'team-gold');
        const img = el.querySelector('.avatar-img');
        img.src = DEFAULT_AVATAR;
        img.classList.remove('frame-emerald', 'frame-gold', 'frame-grandmaster');
        el.querySelector('.avatar-name').textContent = posId === 'player-me' ? 'Me' : t('emptySeat');
        const miniScore = el.querySelector('.player-mini-score');
        if (miniScore) {
            miniScore.classList.add('hidden');
            miniScore.textContent = '';
        }
        const kickBtn = el.querySelector('.kick-seat-btn');
        if (kickBtn) kickBtn.classList.add('hidden');
        const backContainer = el.querySelector('.card-back-container');
        if (backContainer) backContainer.innerHTML = '';
    });
}

// --- Auth Logic ---
tabLogin.addEventListener('click', () => {
    isLoginMode = true;
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
    authBtn.textContent = t('tabLogin');
    statusMsg.textContent = '';
});

tabRegister.addEventListener('click', () => {
    isLoginMode = false;
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
    authBtn.textContent = t('tabRegister');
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
        statusMsg.textContent = t('networkError');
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
        statusMsg.textContent = t('networkError');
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

// --- Leaderboard (3 Tabs: ELO / Rivalry / Moons + All/Month/Week Period) ---
async function loadLeaderboard() {
    try {
        const periodParam = encodeURIComponent(activeLeaderboardPeriod || 'all');
        const [lbRes, rivRes] = await Promise.all([
            fetch(`/api/leaderboard?sort=elo&period=${periodParam}`),
            fetch('/api/rivalries')
        ]);
        if (lbRes.ok) {
            const data = await lbRes.json();
            latestLeaderboard = data.leaderboard || [];
        }
        if (rivRes.ok) {
            latestRivalries = await rivRes.json();
        }
        renderActiveLeaderboardTab();
    } catch (e) {
        console.error('Failed to load leaderboard:', e);
    }
}

function renderActiveLeaderboardTab() {
    leaderboardTabBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.lbTab === activeLeaderboardTab);
    });
    if (leaderboardPeriodBar) {
        leaderboardPeriodBar.classList.toggle('hidden', activeLeaderboardTab !== 'elo');
    }
    leaderboardPeriodBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.lbPeriod === activeLeaderboardPeriod);
    });
    if (activeLeaderboardTab === 'rivalry') {
        renderRivalryBoard(latestRivalries);
    } else if (activeLeaderboardTab === 'moons') {
        renderMoonBoard(latestRivalries);
    } else {
        renderLeaderboard(latestLeaderboard);
    }
}

function renderLeaderboard(entries) {
    leaderboardListEl.innerHTML = '';
    if (!entries || !entries.length) {
        const li = document.createElement('li');
        li.className = 'empty-state';
        li.textContent = t('noLeaderboard');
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
        const tierSpan = document.createElement('span');
        tierSpan.className = 'lb-tier';
        tierSpan.textContent = entry.tier?.icon || '🥇';
        const nameSpan = document.createElement('span');
        nameSpan.className = 'lb-name';
        const badgeIcons = (entry.cosmetics?.badges || []).slice(0, 2).join('');
        nameSpan.textContent = badgeIcons ? `${entry.username} ${badgeIcons}` : entry.username;
        left.appendChild(rankSpan);
        left.appendChild(tierSpan);
        left.appendChild(nameSpan);

        const right = document.createElement('span');
        right.className = 'lb-meta';
        if (activeLeaderboardPeriod !== 'all') {
            const delta = Number(entry.elo_delta) || 0;
            const deltaPart = delta !== 0 ? ` · ${delta > 0 ? `+${delta}` : delta} ELO` : '';
            right.textContent = `${entry.wins}W/${entry.games_played}G (${entry.winRate}%)${deltaPart}`;
        } else {
            const eloVal = entry.elo ?? 1200;
            right.textContent = `${eloVal} · ${entry.wins}W/${entry.games_played}G (${entry.winRate}%)`;
        }

        li.appendChild(left);
        li.appendChild(right);
        leaderboardListEl.appendChild(li);
    });
}

function renderRivalryBoard(data) {
    leaderboardListEl.innerHTML = '';
    const nemeses = data?.nemeses || [];
    const feeders = data?.feeders || [];

    if (!nemeses.length && !feeders.length) {
        const li = document.createElement('li');
        li.className = 'empty-state';
        li.textContent = t('noRivalries');
        leaderboardListEl.appendChild(li);
        return;
    }

    if (nemeses.length) {
        const hdr = document.createElement('li');
        hdr.className = 'lb-section-header';
        hdr.textContent = t('rivalryNemesisHeader');
        leaderboardListEl.appendChild(hdr);

        nemeses.slice(0, 5).forEach((row, idx) => {
            const li = document.createElement('li');
            const left = document.createElement('span');
            left.className = 'lb-name';
            left.textContent = `${idx + 1}. ${row.from_user} 😈→ ${row.to_user}`;
            const right = document.createElement('span');
            right.className = 'lb-meta';
            right.textContent = `♠Q×${row.qs_fed} · ♥×${row.hearts_fed}`;
            li.appendChild(left);
            li.appendChild(right);
            leaderboardListEl.appendChild(li);
        });
    }

    if (feeders.length) {
        const hdr2 = document.createElement('li');
        hdr2.className = 'lb-section-header';
        hdr2.textContent = t('rivalryFeederHeader');
        leaderboardListEl.appendChild(hdr2);

        feeders.slice(0, 4).forEach((row, idx) => {
            const li = document.createElement('li');
            const left = document.createElement('span');
            left.className = 'lb-name';
            left.textContent = `${idx + 1}. ${row.username}`;
            const right = document.createElement('span');
            right.className = 'lb-meta';
            right.textContent = `♠Q×${row.total_qs} · ♥×${row.total_hearts}`;
            li.appendChild(left);
            li.appendChild(right);
            leaderboardListEl.appendChild(li);
        });
    }
}

function renderMoonBoard(data) {
    leaderboardListEl.innerHTML = '';
    const shooters = data?.moonShooters || [];
    const blockers = data?.moonBlockers || [];

    if (!shooters.length && !blockers.length) {
        const li = document.createElement('li');
        li.className = 'empty-state';
        li.textContent = t('noLeaderboard');
        leaderboardListEl.appendChild(li);
        return;
    }

    if (shooters.length) {
        const hdr = document.createElement('li');
        hdr.className = 'lb-section-header';
        hdr.textContent = t('rivalryShooterHeader');
        leaderboardListEl.appendChild(hdr);

        shooters.slice(0, 5).forEach((row, idx) => {
            const li = document.createElement('li');
            const left = document.createElement('span');
            left.className = 'lb-name';
            left.textContent = `${idx + 1}. ${row.tier?.icon || '🌙'} ${row.username}`;
            const right = document.createElement('span');
            right.className = 'lb-meta';
            right.textContent = `🌙×${row.shoot_moons} · ELO ${row.elo}`;
            li.appendChild(left);
            li.appendChild(right);
            leaderboardListEl.appendChild(li);
        });
    }

    if (blockers.length) {
        const hdr2 = document.createElement('li');
        hdr2.className = 'lb-section-header';
        hdr2.textContent = t('rivalryBlockerHeader');
        leaderboardListEl.appendChild(hdr2);

        blockers.slice(0, 5).forEach((row, idx) => {
            const li = document.createElement('li');
            const left = document.createElement('span');
            left.className = 'lb-name';
            left.textContent = `${idx + 1}. ${row.username}`;
            const right = document.createElement('span');
            right.className = 'lb-meta';
            right.textContent = `🏹×${row.total_blocked}`;
            li.appendChild(left);
            li.appendChild(right);
            leaderboardListEl.appendChild(li);
        });
    }
}

leaderboardTabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        activeLeaderboardTab = btn.dataset.lbTab || 'elo';
        renderActiveLeaderboardTab();
    });
});

leaderboardPeriodBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const nextPeriod = btn.dataset.lbPeriod || 'all';
        if (nextPeriod === activeLeaderboardPeriod) return;
        activeLeaderboardPeriod = nextPeriod;
        renderActiveLeaderboardTab();
        loadLeaderboard();
    });
});

refreshLeaderboardBtn.addEventListener('click', loadLeaderboard);

// --- Password Modal ---
passwordModalForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const pwd = joinRoomPasswordInput.value.trim();
    if (!pendingPasswordRoomId || !pwd) return;
    socket.emit('joinRoom', { roomId: pendingPasswordRoomId, password: pwd });
    joinRoomPasswordInput.value = '';
    passwordModal.classList.add('hidden');
});

passwordCancelBtn.addEventListener('click', () => {
    pendingPasswordRoomId = null;
    joinRoomPasswordInput.value = '';
    passwordModal.classList.add('hidden');
});

passwordModal.addEventListener('click', (event) => {
    if (event.target === passwordModal) {
        pendingPasswordRoomId = null;
        joinRoomPasswordInput.value = '';
        passwordModal.classList.add('hidden');
    }
});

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

function handleForegroundResume() {
    if (document.visibilityState && document.visibilityState !== 'visible') return;
    const token = getAuthToken();
    if (!token) return;
    if (!socket.connected) {
        socket.auth = { token };
        socket.connect();
    } else if (currentRoomId) {
        socket.emit('syncRoomState', currentRoomId);
    }
}

document.addEventListener('visibilitychange', handleForegroundResume);
window.addEventListener('online', handleForegroundResume);

socket.on('activeRoom', ({ roomId, roomName }) => {
    if (!currentRoomId && roomId) {
        showToast(`Rejoining active game: ${roomName}`, 'info');
        socket.emit('joinRoom', roomId);
    }
});

socket.on('passwordRequired', ({ roomId, roomName }) => {
    pendingPasswordRoomId = roomId;
    passwordModalTitle.textContent = `${t('passPrompt')} (${roomName})`;
    joinRoomPasswordInput.value = '';
    passwordModal.classList.remove('hidden');
    joinRoomPasswordInput.focus();
});

socket.on('kicked', ({ roomName }) => {
    currentRoomId = null;
    resetLocalGameUI();
    gameScreen.classList.add('hidden');
    lobbyScreen.classList.remove('hidden');
    showToast(t('kickedToast', { room: roomName || 'room' }), 'warning');
    loadLeaderboard();
});

// --- Lobby Events ---
socket.on('roomList', (rooms) => {
    latestRoomsList = rooms || [];
    renderRoomList(latestRoomsList);
});

socket.on('roomCreated', (roomId) => {
    setButtonLoading(createRoomBtn, false);
    setButtonLoading(quickAiBtn, false);
    newRoomNameInput.value = '';
    newRoomPasswordInput.value = '';
    socket.emit('joinRoom', roomId);
    if (pendingSoloAi) {
        pendingSoloAi = false;
        setTimeout(() => socket.emit('fillBots', roomId), 120);
    }
});

socket.on('roomState', (room) => {
    pendingPasswordRoomId = null;
    passwordModal.classList.add('hidden');
    currentRoomId = room.id;
    currentRoomState = room;
    lobbyScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');
    renderRoomUI(room);
});

// --- Game Events ---
socket.on('gameStarting', ({ countdown }) => {
    scoreboardModal.classList.add('hidden');
    hasClickedReadyNext = false;
    if (readyNextBtn) {
        readyNextBtn.disabled = false;
        readyNextBtn.classList.remove('ready-done');
        readyNextBtn.textContent = t('readyNextBtn');
    }
    if (countdownInterval) clearInterval(countdownInterval);
    let remaining = Math.max(1, Math.round(Number(countdown) || 3));
    showNotification(`${remaining}...`, 1100);
    countdownInterval = setInterval(() => {
        remaining -= 1;
        if (remaining > 0) {
            showNotification(`${remaining}...`, 1100);
        } else {
            clearInterval(countdownInterval);
            countdownInterval = null;
        }
    }, 1000);
});

socket.on('rivalryBanner', (payload) => {
    if (!rivalryBanner || !payload) return;
    const isZh = window.HeartsI18n && window.HeartsI18n.getLang() === 'zh';
    rivalryBanner.textContent = isZh ? payload.textZh : payload.textEn;
    rivalryBanner.classList.remove('hidden');
    if (rivalryBannerTimer) clearTimeout(rivalryBannerTimer);
    rivalryBannerTimer = setTimeout(() => {
        rivalryBanner.classList.add('hidden');
        rivalryBannerTimer = null;
    }, 6800);
});

socket.on('roundReview', (review) => {
    if (!review) return;
    latestRoundReview = review;
    if (Array.isArray(review.players) && review.players.length > 0) {
        showToast(t('aiReviewToast', { round: review.round }), 'info');
    }
});

socket.on('passedCardsReceived', (cards) => {
    clearNewCardsHighlight();
    if (Array.isArray(cards) && cards.length > 0) {
        cards.forEach(c => newlyReceivedKeys.add(cardKey(c)));
        showToast(t('newCardsToast'), 'info');
        newCardsTimer = setTimeout(() => {
            newlyReceivedKeys.clear();
            newCardsTimer = null;
            renderHand();
        }, 5000);
    }
});

socket.on('trickResolved', ({ winnerId, points, hasQS, hasJD }) => {
    animateTrickCollect(winnerId);
    if (hasQS) {
        triggerTableShake();
    }
    if (points !== 0) {
        showScoreFloat(winnerId, points, hasQS, hasJD);
        triggerSeatReaction(winnerId, points < 0 ? 'bonus-react' : 'hit-react');
    }
});

socket.on('autoPlayNotice', ({ username, enabled }) => {
    if (username === getUsernameFromToken()) {
        showToast(enabled ? t('autoPlayBanner') : 'Manual control resumed', 'info');
    }
});

socket.on('pauseChanged', ({ paused, by }) => {
    showToast(paused ? t('pausedToast', { name: by }) : t('resumedToast', { name: by }), 'info');
});

socket.on('gameState', (state) => {
    const prevTrickLen = latestGameState ? latestGameState.currentTrick.length : 0;
    latestGameState = state;
    if (state.lastRoundReview) {
        latestRoundReview = state.lastRoundReview;
    }
    updateGameUI(state);
    renderHand();

    if (state.paused) {
        stopTurnTimerLoop();
        updateTurnTimerDisplay();
    } else if (state.turnDeadline) {
        startTurnTimerLoop();
    } else {
        stopTurnTimerLoop();
    }

    if (state.currentTrick.length > prevTrickLen && window.HeartsSound) {
        window.HeartsSound.playCard();
    }
});

socket.on('yourHand', (hand) => {
    const prevLen = myHandData.length;
    const isFreshDeal = Array.isArray(hand) && hand.length >= 8 && prevLen === 0;
    myHandData = hand || [];
    if (isFreshDeal) {
        shouldAnimateDeal = true;
    }
    if (latestGameState && latestGameState.gameType && latestGameState.gameType !== 'hearts') {
        selectedCards = selectedCards.filter(sc =>
            myHandData.some(hc => hc.suit === sc.suit && hc.rank === sc.rank)
        );
    }
    clearArmedCard();
    renderHand();
});

socket.on('modePrompt', (prompt) => {
    if (window.HeartsMultiGame) window.HeartsMultiGame.handleModePrompt(prompt);
});

socket.on('modeEvent', (ev) => {
    if (window.HeartsMultiGame) window.HeartsMultiGame.handleModeEvent(ev);
});

socket.on('modeHint', (hint) => {
    if (window.HeartsMultiGame) window.HeartsMultiGame.handleModeHint(hint);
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

socket.on('itemThrown', ({ fromSeat, targetSeat, item }) => {
    animateThrownItem(fromSeat, targetSeat, item);
});

socket.on('danmaku', ({ sender, text, isSpectator }) => {
    spawnDanmaku(sender, text, isSpectator);
});

socket.on('moonBlocked', ({ blockerName, targetName }) => {
    if (window.HeartsSound) window.HeartsSound.playMoonBlocked();
    showToast(t('moonBlockedToast', { blocker: blockerName, target: targetName }), 'success');
});

socket.on('climaxPlay', ({ type, playerName }) => {
    triggerClimaxSpotlight();
    if (window.HeartsSound) window.HeartsSound.playClimax();
    if (type === 'qsSnipe') {
        showToast(t('climaxQsSnipe', { name: playerName }), 'warning');
    } else if (type === 'moonClimax') {
        showToast(t('climaxMoon'), 'info');
    }
});

function renderRoundReviewBox(container, review) {
    if (!container) return;
    container.innerHTML = '';
    if (!review || !Array.isArray(review.players) || review.players.length === 0) {
        container.classList.add('hidden');
        return;
    }

    const isZh = window.HeartsI18n && window.HeartsI18n.getLang() === 'zh';
    container.classList.remove('hidden');

    const title = document.createElement('div');
    title.className = 'review-title';
    title.textContent = `${t('aiReviewTitle')} · ${t('roundLabel', { n: review.round })}`;
    container.appendChild(title);

    const accRow = document.createElement('div');
    accRow.className = 'review-acc-row';
    review.players.forEach(p => {
        const chip = document.createElement('span');
        chip.className = 'review-acc-chip';
        const extras = [];
        if (p.brilliancies > 0) extras.push(`!!×${p.brilliancies}`);
        if (p.blunders > 0) extras.push(`??×${p.blunders}`);
        chip.textContent = `${p.name}: ${p.accuracy}%${extras.length ? ` (${extras.join(' ')})` : ''}`;
        accRow.appendChild(chip);
    });
    container.appendChild(accRow);

    if (Array.isArray(review.keyMoments) && review.keyMoments.length > 0) {
        const list = document.createElement('ul');
        list.className = 'review-moments-list';
        review.keyMoments.forEach(m => {
            const li = document.createElement('li');
            const tag = document.createElement('span');
            tag.className = `review-tag ${m.tag === '!!' ? 'brilliant' : 'blunder'}`;
            tag.textContent = m.tag;
            li.appendChild(tag);
            li.appendChild(document.createTextNode(isZh ? m.textZh : m.textEn));
            list.appendChild(li);
        });
        container.appendChild(list);
    }
}

function renderSeriesSummaryBox(series, isZh) {
    if (!seriesSummaryBoxEl) return;
    seriesSummaryBoxEl.innerHTML = '';
    if (!series || series.length <= 1) {
        seriesSummaryBoxEl.classList.add('hidden');
        return;
    }

    const title = document.createElement('div');
    title.className = 'series-summary-title';
    if (series.isComplete && series.champion) {
        title.textContent = t('seriesChampionBanner', { name: series.champion.name });
    } else {
        title.textContent = t('seriesStandingsTitle', { done: series.gamesCompleted, len: series.length });
    }
    seriesSummaryBoxEl.appendChild(title);

    const grid = document.createElement('div');
    grid.className = 'series-standings-grid';
    (series.standings || []).forEach((s, idx) => {
        const chip = document.createElement('div');
        chip.className = `series-standing-chip ${series.isComplete && idx === 0 ? 'champion' : ''}`;
        const left = document.createElement('span');
        left.textContent = `${idx === 0 && series.isComplete ? '👑 ' : `#${idx + 1} `}${s.name}`;
        const right = document.createElement('span');
        right.textContent = `${s.wins}${isZh ? '胜' : 'W'} · ${s.totalScore}${isZh ? '分' : 'pt'}`;
        chip.appendChild(left);
        chip.appendChild(right);
        grid.appendChild(chip);
    });
    seriesSummaryBoxEl.appendChild(grid);

    if (series.isComplete && series.awards) {
        const a = series.awards;
        const pills = [];
        if (a.topFeeder) pills.push(isZh ? `😈 喂猪王: ${a.topFeeder.name} (×${a.topFeeder.value})` : `😈 Sniper: ${a.topFeeder.name}`);
        if (a.topVictim) pills.push(isZh ? `💸 慈善家: ${a.topVictim.name} (×${a.topVictim.value})` : `💸 Magnet: ${a.topVictim.name}`);
        if (a.topMoon) pills.push(isZh ? `🌙 射月传奇: ${a.topMoon.name}` : `🌙 Moon: ${a.topMoon.name}`);
        if (a.topProphet) pills.push(isZh ? `🔮 预言大师: ${a.topProphet.name}` : `🔮 Oracle: ${a.topProphet.name}`);
        if (a.topBackfire) pills.push(isZh ? `🤡 打脸王: ${a.topBackfire.name}` : `🤡 Jinxed: ${a.topBackfire.name}`);

        if (pills.length > 0) {
            const row = document.createElement('div');
            row.className = 'series-awards-row';
            pills.forEach(text => {
                const span = document.createElement('span');
                span.className = 'series-award-pill';
                span.textContent = text;
                row.appendChild(span);
            });
            seriesSummaryBoxEl.appendChild(row);
        }
    }

    seriesSummaryBoxEl.classList.remove('hidden');
}

function renderScoreboardModal(results, summary) {
    const isZh = window.HeartsI18n && window.HeartsI18n.getLang() === 'zh';
    scoreListEl.innerHTML = '';

    const eloApplied = Boolean(summary?.eloApplied);
    if (eloStatusNoteEl) {
        if (summary && !eloApplied) {
            eloStatusNoteEl.textContent = t('eloUnrankedNote');
            eloStatusNoteEl.classList.remove('hidden');
        } else {
            eloStatusNoteEl.classList.add('hidden');
        }
    }

    renderSeriesSummaryBox(summary?.series || null, isZh);

    (results || []).forEach(entry => {
        const li = document.createElement('li');
        li.className = 'settlement-row';
        if (entry.isWinner) li.classList.add('winner-row');

        const left = document.createElement('div');
        left.className = 'settlement-left';

        const nameLine = document.createElement('div');
        nameLine.className = 'settlement-name';
        const botTag = entry.isBot ? ' 🤖' : '';
        const tierIcon = !entry.isBot && entry.tier?.icon ? `${entry.tier.icon} ` : '';
        nameLine.textContent = `#${entry.rank} ${tierIcon}${entry.name}${botTag}${entry.isWinner ? ' 🏆' : ''}`;
        left.appendChild(nameLine);

        if (entry.title) {
            const badge = document.createElement('span');
            badge.className = 'mvp-title-pill';
            badge.textContent = `${entry.title.icon || ''} ${isZh ? entry.title.zh : entry.title.en}`;
            left.appendChild(badge);
        }

        const right = document.createElement('div');
        right.className = 'settlement-right';
        const scoreEl = document.createElement('div');
        scoreEl.className = 'settlement-score';
        scoreEl.textContent = `${entry.score} ${isZh ? '分' : 'pts'}`;
        right.appendChild(scoreEl);

        if (eloApplied && !entry.isBot && typeof entry.eloAfter === 'number') {
            const delta = Number(entry.eloDelta) || 0;
            const eloEl = document.createElement('div');
            eloEl.className = `elo-delta ${delta > 0 ? 'up' : (delta < 0 ? 'down' : 'flat')}`;
            const sign = delta > 0 ? `+${delta}` : String(delta);
            eloEl.textContent = `ELO ${entry.eloAfter} (${sign})`;
            right.appendChild(eloEl);
        }

        li.appendChild(left);
        li.appendChild(right);
        scoreListEl.appendChild(li);
    });

    if (matchHighlightsEl) {
        const highlights = summary?.highlights || [];
        matchHighlightsEl.innerHTML = '';
        if (highlights.length > 0) {
            matchHighlightsEl.classList.remove('hidden');
            const hTitle = document.createElement('div');
            hTitle.className = 'highlights-title';
            hTitle.textContent = t('highlightsTitle');
            matchHighlightsEl.appendChild(hTitle);
            highlights.forEach(item => {
                const p = document.createElement('p');
                p.className = 'highlight-line';
                p.textContent = `• ${isZh ? item.textZh : item.textEn}`;
                matchHighlightsEl.appendChild(p);
            });
        } else {
            matchHighlightsEl.classList.add('hidden');
        }
    }

    renderRoundReviewBox(matchReviewSummaryEl, summary?.lastRoundReview || latestRoundReview);

    if (readyNextBtn) {
        const isSpectator = myPlayerIndex === -1;
        readyNextBtn.classList.toggle('hidden', isSpectator);
        readyNextBtn.disabled = hasClickedReadyNext;
        readyNextBtn.classList.toggle('ready-done', hasClickedReadyNext);
        if (!hasClickedReadyNext) {
            readyNextBtn.textContent = t('readyNextBtn');
        }
    }
}

socket.on('gameOver', (results) => {
    stopTurnTimerLoop();
    hasClickedReadyNext = false;
    if (window.HeartsSound) window.HeartsSound.playGameOver();
    latestMatchSummary = {
        roomName: currentRoomState?.name || 'Hearts Room',
        results,
        highlights: [],
        eloApplied: false,
        lastRoundReview: latestRoundReview
    };
    renderScoreboardModal(results, latestMatchSummary);
    scoreboardModal.classList.remove('hidden');
    loadLeaderboard();
});

socket.on('matchSummary', (summary) => {
    if (!summary) return;
    latestMatchSummary = summary;
    if (summary.lastRoundReview) latestRoundReview = summary.lastRoundReview;
    renderScoreboardModal(summary.results, summary);
    scoreboardModal.classList.remove('hidden');
});

socket.on('readyNextUpdate', ({ readyCount, totalPlayers }) => {
    if (!readyNextBtn) return;
    readyNextBtn.textContent = hasClickedReadyNext
        ? t('readyNextDone', { ready: readyCount, total: totalPlayers })
        : t('readyNextCount', { ready: readyCount, total: totalPlayers });
});

if (readyNextBtn) {
    readyNextBtn.addEventListener('click', () => {
        if (hasClickedReadyNext) return;
        hasClickedReadyNext = true;
        readyNextBtn.disabled = true;
        readyNextBtn.classList.add('ready-done');
        socket.emit('readyNextGame');
    });
}

if (saveShareCardBtn) {
    saveShareCardBtn.addEventListener('click', () => {
        if (!latestMatchSummary || !window.HeartsShareCard) return;
        const lang = window.HeartsI18n ? window.HeartsI18n.getLang() : 'en';
        if (sharePreviewModal && sharePreviewImg && window.HeartsShareCard.generateShareCardDataUrl) {
            latestShareCardDataUrl = window.HeartsShareCard.generateShareCardDataUrl(latestMatchSummary, lang);
            if (latestShareCardDataUrl) {
                sharePreviewImg.src = latestShareCardDataUrl;
                sharePreviewModal.classList.remove('hidden');
                return;
            }
        }
        window.HeartsShareCard.downloadShareCard(latestMatchSummary, lang);
        showToast(t('shareCardSaved'), 'success');
    });
}

if (downloadSharePngBtn) {
    downloadSharePngBtn.addEventListener('click', () => {
        if (!latestMatchSummary || !window.HeartsShareCard) return;
        const lang = window.HeartsI18n ? window.HeartsI18n.getLang() : 'en';
        window.HeartsShareCard.downloadShareCard(latestMatchSummary, lang, latestShareCardDataUrl);
        showToast(t('shareCardSaved'), 'success');
    });
}

if (closeSharePreviewBtn && sharePreviewModal) {
    closeSharePreviewBtn.addEventListener('click', () => {
        sharePreviewModal.classList.add('hidden');
    });
    sharePreviewModal.addEventListener('click', (e) => {
        if (e.target === sharePreviewModal) {
            sharePreviewModal.classList.add('hidden');
        }
    });
}

closeScoreBtn.addEventListener('click', () => {
    scoreboardModal.classList.add('hidden');
});

socket.on('chaosEvent', (evt) => {
    if (!evt) return;
    const isZh = window.HeartsI18n && window.HeartsI18n.getLang() === 'zh';
    showToast(t('chaosEventToast', {
        icon: evt.icon || '🎲',
        name: isZh ? evt.nameZh : evt.nameEn,
        desc: isZh ? evt.descZh : evt.descEn
    }), 'warning');
});

socket.on('doublePrompt', ({ card }) => {
    if (!doublePromptCardEl || !doublePromptTitleEl) return;
    pendingDoubleCard = card;
    doublePromptTitleEl.textContent = card === 'DJ' ? t('doublePromptDJ') : t('doublePromptSQ');
    doublePromptCardEl.classList.remove('hidden');
});

socket.on('cardDoubled', ({ card, name }) => {
    const label = card === 'DJ' ? '♦J (-20)' : '♠Q (+26)';
    if (window.HeartsSound) window.HeartsSound.playClimax();
    showToast(t('cardDoubledToast', { name, card: label }), 'warning');
});

if (doubleConfirmBtn) {
    doubleConfirmBtn.addEventListener('click', () => {
        if (!pendingDoubleCard) return;
        socket.emit('declareDouble', { card: pendingDoubleCard, double: true });
        pendingDoubleCard = null;
        doublePromptCardEl.classList.add('hidden');
    });
}

if (doubleSkipBtn) {
    doubleSkipBtn.addEventListener('click', () => {
        if (!pendingDoubleCard) return;
        socket.emit('declareDouble', { card: pendingDoubleCard, double: false });
        pendingDoubleCard = null;
        doublePromptCardEl.classList.add('hidden');
    });
}

socket.on('bountyOptions', ({ choices }) => {
    if (!bountyChoiceCardEl || !bountyChoiceBtnsEl || !Array.isArray(choices)) return;
    const isZh = window.HeartsI18n && window.HeartsI18n.getLang() === 'zh';
    activeBounty = null;
    bountyChoiceBtnsEl.innerHTML = '';
    choices.forEach(opt => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bounty-option-btn';
        const title = document.createElement('span');
        title.className = 'bounty-option-title';
        title.textContent = `${opt.icon || '🎯'} ${isZh ? opt.nameZh : opt.nameEn} (${opt.reward} pts)`;
        const desc = document.createElement('span');
        desc.className = 'bounty-option-desc';
        desc.textContent = isZh ? opt.descZh : opt.descEn;
        btn.appendChild(title);
        btn.appendChild(desc);
        btn.addEventListener('click', () => {
            socket.emit('chooseBounty', opt.id);
            bountyChoiceCardEl.classList.add('hidden');
        });
        bountyChoiceBtnsEl.appendChild(btn);
    });
    bountyChoiceCardEl.classList.remove('hidden');
});

socket.on('bountyChosen', (bounty) => {
    activeBounty = bounty || null;
    if (bountyChoiceCardEl) bountyChoiceCardEl.classList.add('hidden');
    if (latestGameState) renderVariantStatusBar(latestGameState);
});

socket.on('bountyResults', ({ results }) => {
    activeBounty = null;
    if (bountyChoiceCardEl) bountyChoiceCardEl.classList.add('hidden');
    const winners = (results || []).filter(r => r.succeeded);
    if (winners.length > 0) {
        const names = winners.map(w => w.name).join(', ');
        showToast(t('bountySuccessToast', { names }), 'success');
    }
});

socket.on('scoreReset', ({ playerId, name, newScore }) => {
    if (window.HeartsSound) window.HeartsSound.playShootMoon();
    if (typeof playerId === 'number') {
        triggerSeatReaction(playerId, 'bonus-react');
    }
    showToast(t('scoreResetToast', { name, score: newScore }), 'success');
});

// --- Pre-Round Trash-Talk Flags & Spectator ♠Q Betting ---
if (flagOptBtns && flagOptBtns.length) {
    flagOptBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const flagId = btn.dataset.flagId;
            if (!flagId) return;
            if (window.HeartsSound) window.HeartsSound.playSelect();
            socket.emit('declareFlag', flagId);
            if (flagPickerBar) flagPickerBar.classList.add('hidden');
        });
    });
}

if (flagDismissBtn && flagPickerBar) {
    flagDismissBtn.addEventListener('click', () => {
        dismissedFlagRound = latestGameState ? latestGameState.roundNumber : dismissedFlagRound;
        flagPickerBar.classList.add('hidden');
    });
}

socket.on('flagDeclared', (entry) => {
    if (!entry) return;
    const isZh = window.HeartsI18n && window.HeartsI18n.getLang() === 'zh';
    if (window.HeartsSound) window.HeartsSound.vibrate('flag');
    showToast(t('flagDeclaredToast', {
        name: entry.name,
        icon: entry.icon || '🚩',
        flag: isZh ? entry.nameZh : entry.nameEn
    }), 'info');
});

socket.on('flagResults', ({ results }) => {
    const isZh = window.HeartsI18n && window.HeartsI18n.getLang() === 'zh';
    (results || []).forEach(r => {
        const flagName = isZh ? r.nameZh : r.nameEn;
        if (window.HeartsSound) window.HeartsSound.playFlag(Boolean(r.succeeded));
        if (r.succeeded) {
            triggerSeatReaction(r.seatId, 'bonus-react');
            showToast(t('flagProphecyToast', { name: r.name, flag: flagName }), 'success');
        } else {
            triggerSeatReaction(r.seatId, 'hit-react');
            showToast(t('flagBackfireToast', { name: r.name, flag: flagName }), 'warning');
        }
    });
});

socket.on('spectatorGuessAck', (entry) => {
    if (!entry) return;
    mySpectatorGuessSeat = entry.targetSeat;
    if (window.HeartsSound) window.HeartsSound.playSelect();
    showToast(t('spectatorGuessPicked', { name: entry.targetName }), 'info');
    if (latestGameState) renderSpectatorGuessWidget(latestGameState);
});

socket.on('spectatorGuessResolved', ({ victimName, winners }) => {
    if (spectatorGuessCard) spectatorGuessCard.classList.add('hidden');
    if (Array.isArray(winners) && winners.length > 0) {
        if (window.HeartsSound) window.HeartsSound.playFlag(true);
        showToast(t('spectatorGuessHitToast', { names: winners.join(', '), victim: victimName }), 'success');
    } else if (myPlayerIndex === -1) {
        showToast(t('spectatorGuessMissToast', { victim: victimName }), 'info');
    }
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
function readSelectedRoomOptions() {
    const gameType = window.HeartsMultiGame ? window.HeartsMultiGame.getSelectedGameType() : 'hearts';
    const rawTarget = Number(ruleTargetScoreEl?.value);
    const targetScore = gameType === 'hearts'
        ? ([1, 30, 50, 100].includes(rawTarget) ? rawTarget : 100)
        : (Number.isFinite(rawTarget) && rawTarget > 0 ? rawTarget : undefined);
    const rawSeries = Number(ruleSeriesLengthEl?.value);
    const seriesLength = [1, 3, 5].includes(rawSeries) ? rawSeries : 1;
    return {
        gameType,
        targetScore,
        seriesLength,
        aiDifficulty: ruleAiDifficultyEl?.value === 'casual' ? 'casual' : 'expert',
        jackOfDiamonds: Boolean(ruleJackDiamondsEl?.checked),
        isPrivate: Boolean(rulePrivateRoomEl?.checked),
        exactReset: Boolean(ruleExactResetEl?.checked),
        allowDouble: Boolean(ruleAllowDoubleEl?.checked),
        secretBounty: Boolean(ruleSecretBountyEl?.checked),
        chaosMode: Boolean(ruleChaosModeEl?.checked),
        teamMode: Boolean(ruleTeamModeEl?.checked),
        password: (newRoomPasswordInput?.value || '').trim()
    };
}

quickAiBtn.addEventListener('click', () => {
    if (!checkOperationCooldown('createRoom', 1000)) {
        showToast('Please wait a moment...', 'warning');
        return;
    }
    const activeName = getUsernameFromToken() || 'Player';
    const opts = readSelectedRoomOptions();
    pendingSoloAi = true;
    setButtonLoading(quickAiBtn, true);
    socket.emit('createRoom', {
        name: `${activeName} vs AI`,
        gameType: opts.gameType,
        targetScore: opts.targetScore,
        seriesLength: opts.seriesLength,
        aiDifficulty: opts.aiDifficulty,
        jackOfDiamonds: opts.jackOfDiamonds,
        exactReset: opts.exactReset,
        allowDouble: opts.allowDouble,
        secretBounty: opts.secretBounty,
        chaosMode: opts.chaosMode,
        teamMode: opts.teamMode,
        isPrivate: true
    });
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
    const opts = readSelectedRoomOptions();
    pendingSoloAi = false;
    setButtonLoading(createRoomBtn, true);
    socket.emit('createRoom', { name, ...opts });
});

function renderRoomList(rooms) {
    roomListEl.innerHTML = '';
    if (!rooms || rooms.length === 0) {
        const li = document.createElement('li');
        li.className = 'empty-state';
        li.textContent = t('noRooms');
        roomListEl.appendChild(li);
        return;
    }

    rooms.forEach(room => {
        const li = document.createElement('li');
        const info = document.createElement('span');
        const gt = room.gameType || 'hearts';
        const maxP = room.maxPlayers || 4;
        const modeTag = window.HeartsMultiGame ? window.HeartsMultiGame.getGameBadgeText(gt) : '♥';
        const parts = [modeTag, `${room.playerCount}/${maxP}`];
        if (room.botCount > 0) parts.push(`${room.botCount} AI`);
        if (gt === 'hearts') {
            if (room.rules?.targetScore === 1) parts.push('⚡1R');
            else if (room.rules?.targetScore === 30) parts.push('30pts');
            else if (room.rules?.targetScore === 50) parts.push('50pts');
            if (room.rules?.seriesLength > 1) parts.push(`🏆BO${room.rules.seriesLength}`);
            if (room.rules?.jackOfDiamonds) parts.push('♦J -10');
            if (room.rules?.exactReset) parts.push('💯');
            if (room.rules?.allowDouble) parts.push('🔥×2');
            if (room.rules?.secretBounty) parts.push('🎯');
            if (room.rules?.chaosMode) parts.push('🎲');
            if (room.rules?.teamMode) parts.push('🤝2v2');
        } else if (room.rules?.targetScore) {
            parts.push(gt === 'spades' ? `${room.rules.targetScore}pts` : `${room.rules.targetScore}R`);
        }
        const lockIcon = room.hasPassword ? '🔒 ' : '';
        info.textContent = `${lockIcon}${room.name} (${parts.join(' · ')}) - ${room.status}`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = room.status === 'playing' && room.playerCount >= maxP ? t('watch') : t('join');
        btn.addEventListener('click', () => socket.emit('joinRoom', room.id));

        li.appendChild(info);
        li.appendChild(btn);
        roomListEl.appendChild(li);
    });
}

// --- Bot Controls, Invite, Auto-Play, Spectator ---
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

if (editRulesBtn && editRulesModal) {
    editRulesBtn.addEventListener('click', () => {
        if (!currentRoomState || !currentRoomState.rules) return;
        const r = currentRoomState.rules;
        if (editRuleTargetScoreEl) editRuleTargetScoreEl.value = String(r.targetScore || 100);
        if (editRuleSeriesLengthEl) editRuleSeriesLengthEl.value = String(r.seriesLength || 1);
        if (editRuleAiDifficultyEl) editRuleAiDifficultyEl.value = r.aiDifficulty || 'expert';
        if (editRuleJackDiamondsEl) editRuleJackDiamondsEl.checked = Boolean(r.jackOfDiamonds);
        if (editRuleExactResetEl) editRuleExactResetEl.checked = Boolean(r.exactReset);
        if (editRuleAllowDoubleEl) editRuleAllowDoubleEl.checked = Boolean(r.allowDouble);
        if (editRuleSecretBountyEl) editRuleSecretBountyEl.checked = Boolean(r.secretBounty);
        if (editRuleChaosModeEl) editRuleChaosModeEl.checked = Boolean(r.chaosMode);
        if (editRuleTeamModeEl) editRuleTeamModeEl.checked = Boolean(r.teamMode);
        editRulesModal.classList.remove('hidden');
    });
}

if (editRulesForm && editRulesModal) {
    editRulesForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!currentRoomId) return;
        const rawTarget = Number(editRuleTargetScoreEl?.value);
        const rawSeries = Number(editRuleSeriesLengthEl?.value);
        const rules = {
            targetScore: [1, 30, 50, 100].includes(rawTarget) ? rawTarget : 100,
            seriesLength: [1, 3, 5].includes(rawSeries) ? rawSeries : 1,
            aiDifficulty: editRuleAiDifficultyEl?.value === 'casual' ? 'casual' : 'expert',
            jackOfDiamonds: Boolean(editRuleJackDiamondsEl?.checked),
            exactReset: Boolean(editRuleExactResetEl?.checked),
            allowDouble: Boolean(editRuleAllowDoubleEl?.checked),
            secretBounty: Boolean(editRuleSecretBountyEl?.checked),
            chaosMode: Boolean(editRuleChaosModeEl?.checked),
            teamMode: Boolean(editRuleTeamModeEl?.checked)
        };
        socket.emit('updateRules', { roomId: currentRoomId, rules });
        editRulesModal.classList.add('hidden');
    });
}

if (closeEditRulesBtn && editRulesModal) {
    closeEditRulesBtn.addEventListener('click', () => {
        editRulesModal.classList.add('hidden');
    });
    editRulesModal.addEventListener('click', (e) => {
        if (e.target === editRulesModal) {
            editRulesModal.classList.add('hidden');
        }
    });
}

socket.on('rulesUpdated', ({ by }) => {
    showToast(t('rulesUpdatedToast', { by: by || 'Host' }), 'info');
});

autoPlayBanner.addEventListener('click', () => {
    socket.emit('toggleAutoPlay', false);
});

autoPlayToggleBtn.addEventListener('click', () => {
    const me = latestGameState && myPlayerIndex !== -1 ? latestGameState.players[myPlayerIndex] : null;
    const nextState = !(me && me.isAutoPlay);
    socket.emit('toggleAutoPlay', nextState);
});

function handleTogglePauseClick() {
    if (!checkOperationCooldown('togglePause', 300)) return;
    socket.emit('togglePause');
}

pauseBtn.addEventListener('click', handleTogglePauseClick);
resumeGameBtn.addEventListener('click', handleTogglePauseClick);

switchViewBtn.addEventListener('click', () => {
    spectatorPerspective = (spectatorPerspective + 1) % getMaxPlayers();
    if (latestGameState) {
        updateGameUI(latestGameState);
    } else if (currentRoomState) {
        renderRoomUI(currentRoomState);
    }
});

inviteBtn.addEventListener('click', async () => {
    if (!currentRoomId) return;
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(currentRoomId)}`;
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(inviteUrl);
            showToast(t('inviteCopied'), 'success');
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
        const rSign = p.roundScore >= 0 ? `+${p.roundScore}` : String(p.roundScore);
        right.textContent = `${p.score} (${rSign})`;
        li.appendChild(left);
        li.appendChild(right);
        summaryList.appendChild(li);
    });
    roundHistorySummaryEl.appendChild(summaryList);

    renderRoundReviewBox(roundReviewBoxEl, latestRoundReview || latestGameState.lastRoundReview);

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
    roundTh.textContent = '#';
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
    const ptsLabel = lt.points >= 0 ? `+${lt.points}` : String(lt.points);
    lastTrickSummaryEl.textContent = `${lt.winnerName} (${ptsLabel} pts)`;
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

// --- Appearance (Tabletop Themes & Sound Packs) ---
function applyTableTheme(themeName) {
    const valid = ['emerald', 'midnight', 'burgundy', 'slate'];
    const chosen = valid.includes(themeName) ? themeName : 'emerald';
    if (chosen === 'emerald') {
        document.body.removeAttribute('data-theme');
    } else {
        document.body.dataset.theme = chosen;
    }
    localStorage.setItem('hearts_theme', chosen);
    themeSwatchBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.themeChoice === chosen);
    });
}

function syncSoundPackUI() {
    const activePack = window.HeartsSound ? window.HeartsSound.getPack() : 'classic';
    soundPackBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.soundPack === activePack);
    });
}

function syncHapticsUI() {
    if (!hapticsToggleBtn) return;
    const enabled = window.HeartsSound ? window.HeartsSound.isHapticsEnabled() : true;
    hapticsToggleBtn.classList.toggle('active', enabled);
    hapticsToggleBtn.textContent = enabled ? t('hapticsOn') : t('hapticsOff');
}

applyTableTheme(localStorage.getItem('hearts_theme') || 'emerald');
syncSoundPackUI();
syncHapticsUI();

if (appearanceBtn && appearancePopover) {
    appearanceBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        emotePicker.classList.add('hidden');
        if (throwPicker) throwPicker.classList.add('hidden');
        appearancePopover.classList.toggle('hidden');
    });

    themeSwatchBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            applyTableTheme(btn.dataset.themeChoice);
        });
    });

    soundPackBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (window.HeartsSound) {
                window.HeartsSound.setPack(btn.dataset.soundPack);
                syncSoundPackUI();
            }
        });
    });

    if (hapticsToggleBtn) {
        hapticsToggleBtn.addEventListener('click', () => {
            if (window.HeartsSound) {
                window.HeartsSound.toggleHaptics();
                syncHapticsUI();
            }
        });
    }
}

// --- Emotes, Top Danmaku & Throw-Item Props ---
const THROW_ICONS = {
    flower: { fly: '💐', burst: '🌸✨', react: 'bonus-react' },
    tomato: { fly: '🍅', burst: '💥🍅', react: 'hit-react' },
    bomb: { fly: '💣', burst: '💥♠️', react: 'hit-react' },
    cheers: { fly: '🍻', burst: '✨🥂', react: 'bonus-react' }
};

function openThrowPickerForSeat(seatIndex, playerName, anchorEl) {
    if (!throwPicker || !tableEl || myPlayerIndex === -1 || seatIndex === myPlayerIndex) return;
    pendingThrowSeat = seatIndex;
    throwPickerTitle.textContent = t('throwHintTitle', { name: playerName });
    throwPicker.classList.remove('hidden');

    const tableRect = tableEl.getBoundingClientRect();
    const anchorRect = anchorEl.getBoundingClientRect();
    const pickerWidth = throwPicker.offsetWidth || 216;
    const pickerHeight = throwPicker.offsetHeight || 82;

    let left = (anchorRect.left - tableRect.left) + (anchorRect.width / 2) - (pickerWidth / 2);
    let top = (anchorRect.bottom - tableRect.top) + 8;
    if (top + pickerHeight > tableRect.height - 14) {
        top = (anchorRect.top - tableRect.top) - pickerHeight - 8;
    }
    left = Math.max(10, Math.min(tableRect.width - pickerWidth - 10, left));
    top = Math.max(10, top);

    throwPicker.style.left = `${Math.round(left)}px`;
    throwPicker.style.top = `${Math.round(top)}px`;
}

function animateThrownItem(fromSeat, targetSeat, item) {
    const spec = THROW_ICONS[item] || THROW_ICONS.flower;
    const fromEl = document.getElementById(getPositionId(fromSeat));
    const targetEl = document.getElementById(getPositionId(targetSeat));
    const fromAnchor = fromEl ? (fromEl.querySelector('.avatar-img') || fromEl) : null;
    const targetAnchor = targetEl ? (targetEl.querySelector('.avatar-img') || targetEl) : null;
    if (!fromAnchor || !targetAnchor) return;

    const r1 = fromAnchor.getBoundingClientRect();
    const r2 = targetAnchor.getBoundingClientRect();
    const sx = r1.left + r1.width / 2;
    const sy = r1.top + r1.height / 2;
    const ex = r2.left + r2.width / 2;
    const ey = r2.top + r2.height / 2;
    const mx = (sx + ex) / 2;
    const my = Math.min(sy, ey) - 68;

    const proj = document.createElement('div');
    proj.className = 'throw-projectile';
    proj.textContent = spec.fly;
    proj.style.left = '0px';
    proj.style.top = '0px';
    document.body.appendChild(proj);

    const onImpact = () => {
        proj.remove();
        if (window.HeartsSound) window.HeartsSound.playThrowItem(item);
        triggerSeatReaction(targetSeat, spec.react);
        if (item === 'bomb') triggerTableShake();

        const burst = document.createElement('div');
        burst.className = 'throw-burst';
        burst.textContent = spec.burst;
        burst.style.left = `${ex}px`;
        burst.style.top = `${ey}px`;
        document.body.appendChild(burst);
        setTimeout(() => burst.remove(), 580);
    };

    if (typeof proj.animate === 'function') {
        const anim = proj.animate([
            { transform: `translate(${sx - 15}px, ${sy - 15}px) scale(0.75) rotate(0deg)`, opacity: 0.9 },
            { transform: `translate(${mx - 15}px, ${my - 15}px) scale(1.22) rotate(180deg)`, opacity: 1, offset: 0.5 },
            { transform: `translate(${ex - 15}px, ${ey - 15}px) scale(1.05) rotate(360deg)`, opacity: 1 }
        ], {
            duration: 520,
            easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)'
        });
        anim.onfinish = onImpact;
    } else {
        onImpact();
    }
}

function spawnDanmaku(sender, text, isSpectator) {
    if (!danmakuLane || !text) return;
    const pill = document.createElement('div');
    pill.className = 'danmaku-item';
    const track = danmakuTrackToggle % 2;
    danmakuTrackToggle += 1;
    pill.style.top = track === 0 ? '2px' : '22px';

    const senderSpan = document.createElement('span');
    senderSpan.className = 'danmaku-sender';
    senderSpan.textContent = isSpectator ? `[${t('spectatorTag')}] ${sender}:` : `${sender}:`;
    pill.appendChild(senderSpan);
    pill.appendChild(document.createTextNode(text));
    danmakuLane.appendChild(pill);

    const laneWidth = danmakuLane.offsetWidth || window.innerWidth;
    const itemWidth = pill.offsetWidth || 160;
    const totalDist = laneWidth + itemWidth + 40;
    const duration = Math.max(5200, Math.min(8200, totalDist * 5.2));

    if (typeof pill.animate === 'function') {
        const anim = pill.animate([
            { transform: 'translateX(0px)' },
            { transform: `translateX(-${totalDist}px)` }
        ], {
            duration,
            easing: 'linear'
        });
        anim.onfinish = () => pill.remove();
    } else {
        setTimeout(() => pill.remove(), 4000);
    }
}

function triggerClimaxSpotlight() {
    if (!tableEl) return;
    if (climaxTimer) clearTimeout(climaxTimer);
    tableEl.classList.remove('climax-spotlight');
    void tableEl.offsetWidth;
    tableEl.classList.add('climax-spotlight');
    climaxTimer = setTimeout(() => {
        tableEl.classList.remove('climax-spotlight');
        climaxTimer = null;
    }, 580);
}

throwItemBtns.forEach(btn => {
    btn.addEventListener('click', (event) => {
        event.stopPropagation();
        if (pendingThrowSeat === null) return;
        if (!checkOperationCooldown('throwItem', 2500)) {
            showToast(t('throwCooldown'), 'info');
            return;
        }
        socket.emit('throwItem', { targetSeat: pendingThrowSeat, item: btn.dataset.item });
        throwPicker.classList.add('hidden');
        pendingThrowSeat = null;
    });
});

emoteToggleBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    if (appearancePopover) appearancePopover.classList.add('hidden');
    if (throwPicker) throwPicker.classList.add('hidden');
    emotePicker.classList.toggle('hidden');
});

emoteOptions.forEach(btn => {
    btn.addEventListener('click', () => {
        const emote = btn.dataset.emote;
        socket.emit('sendEmote', emote);
        emotePicker.classList.add('hidden');
    });
});

if (danmakuForm && danmakuInput) {
    danmakuForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const text = danmakuInput.value.trim();
        if (!text) return;
        if (!checkOperationCooldown('danmaku', 2000)) return;
        socket.emit('sendDanmaku', text);
        danmakuInput.value = '';
        emotePicker.classList.add('hidden');
    });
}

document.addEventListener('click', (event) => {
    if (!emotePicker.classList.contains('hidden') && !emotePicker.contains(event.target) && event.target !== emoteToggleBtn) {
        emotePicker.classList.add('hidden');
    }
    if (appearancePopover && !appearancePopover.classList.contains('hidden') && !appearancePopover.contains(event.target) && event.target !== appearanceBtn) {
        appearancePopover.classList.add('hidden');
    }
    if (throwPicker && !throwPicker.classList.contains('hidden') && !throwPicker.contains(event.target)) {
        throwPicker.classList.add('hidden');
        pendingThrowSeat = null;
    }
});

// --- Illustrated Art Initialization & Avatar Picker ---
(function initVectorArtAssets() {
    if (window.HeartsCardArt) {
        const heroCrest = document.getElementById('login-hero-crest');
        if (heroCrest) heroCrest.innerHTML = window.HeartsCardArt.getHeroCrestSvg();

        const qsArt = document.getElementById('qs-effect-art');
        if (qsArt) {
            qsArt.innerHTML = `
                <span class="qs-corner">Q${window.HeartsCardArt.suitPipSvg('S', 'qs-corner-pip')}</span>
                <div class="qs-art-inner">${window.HeartsCardArt.getCardFaceSvg({ suit: 'S', rank: 'Q' })}</div>
            `;
        }

        const brokenHeartArt = document.getElementById('broken-heart-art');
        if (brokenHeartArt) {
            brokenHeartArt.innerHTML = window.HeartsCardArt.getBrokenHeartSvg();
        }
    }

    if (currentAvatarImg) {
        currentAvatarImg.src = DEFAULT_AVATAR;
    }

    if (avatarOptionsContainer && window.HeartsAvatars && Array.isArray(window.HeartsAvatars.PRESETS)) {
        avatarOptionsContainer.innerHTML = '';
        window.HeartsAvatars.PRESETS.forEach(preset => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'avatar-option';
            btn.title = preset.label;
            const img = document.createElement('img');
            img.src = preset.uri;
            img.alt = preset.label;
            btn.appendChild(img);
            btn.addEventListener('click', () => {
                selectedAvatar = preset.uri;
                currentAvatarImg.src = selectedAvatar;
                avatarUpload.value = '';
                avatarOptionsContainer.querySelectorAll('.avatar-option').forEach(b => b.classList.remove('selected-preset'));
                btn.classList.add('selected-preset');
            });
            avatarOptionsContainer.appendChild(btn);
        });
    }
})();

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
    const isZh = window.HeartsI18n && window.HeartsI18n.getLang() === 'zh';
    const eloVal = stats.elo ?? 1200;
    const tierLabel = stats.tier
        ? `${stats.tier.icon} ${isZh ? stats.tier.nameZh : stats.tier.nameEn}`
        : '';
    const entries = [
        ['ELO', `${eloVal}${tierLabel ? ` (${tierLabel})` : ''}`],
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

function renderProfileRivalries(user) {
    if (!profileRivalrySectionEl) return;
    if (!user || myIsGuest || !window.HeartsWardrobe) {
        profileRivalrySectionEl.innerHTML = '';
        profileRivalrySectionEl.classList.add('hidden');
        return;
    }
    window.HeartsWardrobe.renderProfileWardrobeAndRivalries({
        container: profileRivalrySectionEl,
        user,
        token: getAuthToken(),
        showToast,
        onUpdated: () => showProfile()
    });
}

function renderMatchHistory(history) {
    matchHistoryListEl.innerHTML = '';
    if (!history || history.length === 0) {
        const li = document.createElement('li');
        li.textContent = t('noHistory');
        matchHistoryListEl.appendChild(li);
        return;
    }

    history.forEach(item => {
        const li = document.createElement('li');
        const left = document.createElement('span');
        const moonTag = item.shot_moon ? ' 🌙' : '';
        const eloDelta = Number(item.elo_change) || 0;
        const eloTag = eloDelta !== 0 ? ` (${eloDelta > 0 ? `+${eloDelta}` : eloDelta} ELO)` : '';
        left.textContent = `#${item.rank} — ${item.score} pts${moonTag}${eloTag}`;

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
        renderProfileStats({ rank: '-', wins: 0, games_played: 0, shoot_moons: 0, busts: 0, elo: 1200 });
        renderProfileRivalries(null);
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
                    busts: profileData.user.busts,
                    elo: profileData.user.elo,
                    tier: profileData.user.tier
                };
                renderProfileStats(myStats);
                renderProfileRivalries(profileData.user);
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

// --- Effects & Animations ---
function animateTrickCollect(winnerId) {
    const posId = getPositionId(winnerId);
    const winnerEl = document.getElementById(posId);
    const targetAvatar = winnerEl ? winnerEl.querySelector('.avatar-img') : null;
    if (!targetAvatar) return;

    const targetRect = targetAvatar.getBoundingClientRect();
    const targetX = targetRect.left + targetRect.width / 2;
    const targetY = targetRect.top + targetRect.height / 2;

    const trickCards = trickAreaEl.querySelectorAll('.trick-card');
    trickCards.forEach(cardEl => {
        const rect = cardEl.getBoundingClientRect();
        const dx = targetX - (rect.left + rect.width / 2);
        const dy = targetY - (rect.top + rect.height / 2);
        cardEl.classList.add('collecting');
        cardEl.style.transform = `translate(${dx}px, ${dy}px) scale(0.32)`;
        cardEl.style.opacity = '0';
    });
}

function triggerTableShake() {
    if (!tableEl) return;
    if (tableShakeTimer) clearTimeout(tableShakeTimer);
    tableEl.classList.remove('impact-shake');
    void tableEl.offsetWidth;
    tableEl.classList.add('impact-shake');
    tableShakeTimer = setTimeout(() => {
        tableEl.classList.remove('impact-shake');
        tableShakeTimer = null;
    }, 450);
}

function triggerSeatReaction(playerId, reactionClass) {
    const posId = getPositionId(playerId);
    const el = document.getElementById(posId);
    const container = el ? (el.querySelector('.avatar-container') || el.querySelector('.me-badge')) : null;
    if (!container) return;

    if (seatReactTimers.has(posId)) {
        clearTimeout(seatReactTimers.get(posId));
    }
    container.classList.remove('hit-react', 'bonus-react');
    void container.offsetWidth;
    container.classList.add(reactionClass);
    seatReactTimers.set(posId, setTimeout(() => {
        container.classList.remove('hit-react', 'bonus-react');
        seatReactTimers.delete(posId);
    }, 520));
}

function showScoreFloat(winnerId, points, hasQS, hasJD) {
    const posId = getPositionId(winnerId);
    const winnerEl = document.getElementById(posId);
    const anchor = winnerEl ? winnerEl.querySelector('.score-float-anchor') : null;
    if (!anchor) return;

    const badge = document.createElement('div');
    badge.className = 'score-float';
    if (points < 0) {
        badge.classList.add('bonus');
        badge.textContent = hasJD ? `✨ ${points} ♦J` : `✨ ${points}`;
    } else if (hasQS || points >= 13) {
        badge.classList.add('penalty-big');
        badge.textContent = `😱 +${points}${hasQS ? ' ♠Q' : ''}`;
    } else {
        badge.classList.add('penalty');
        badge.textContent = `💔 +${points}`;
    }

    anchor.appendChild(badge);
    setTimeout(() => badge.remove(), 1500);
}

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
        triggerTableShake();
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
    }, 1800);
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

function renderRuleBadges(room) {
    waitingRoomRulesEl.innerHTML = '';
    if (!room || !room.rules) return;
    const gt = room.gameType || 'hearts';
    const isZh = window.HeartsI18n && window.HeartsI18n.getLang() === 'zh';
    const tags = [];

    if (window.HeartsMultiGame) {
        tags.push(window.HeartsMultiGame.getGameBadgeText(gt));
    }

    if (gt === 'hearts') {
        const targetTag = room.rules.targetScore === 1
            ? t('targetBlitz1')
            : `${t('targetScoreLabel')}: ${room.rules.targetScore}`;
        tags.push(targetTag);
    } else if (gt === 'spades') {
        tags.push(room.rules.targetScore === 1 ? t('targetBlitz1') : `${t('targetScoreLabel')}: ${room.rules.targetScore}`);
    } else {
        tags.push(isZh ? `${room.rules.targetScore} 局赛制` : `${room.rules.targetScore} Rounds`);
    }

    tags.push(`${t('aiLevelLabel')}: ${room.rules.aiDifficulty === 'casual' ? t('aiCasual') : t('aiExpert')}`);

    if (gt === 'hearts') {
        if (room.rules.seriesLength > 1) {
            tags.push(room.rules.seriesLength === 5 ? t('seriesBo5') : t('seriesBo3'));
        }
        if (room.rules.jackOfDiamonds) tags.push('♦J -10');
        if (room.rules.exactReset) tags.push(t('exactResetLabel'));
        if (room.rules.allowDouble) tags.push(t('allowDoubleLabel'));
        if (room.rules.secretBounty) tags.push(t('secretBountyLabel'));
        if (room.rules.chaosMode) tags.push(t('chaosModeLabel'));
    }
    if (room.rules.teamMode) tags.push(t('teamModeLabel'));
    if (room.hasPassword) tags.push('🔒');
    if (room.isPrivate) tags.push(t('privateRoomLabel'));
    if (room.rules.teamMode && room.status === 'waiting') tags.push(t('swapSeatHint'));

    tags.forEach(text => {
        const span = document.createElement('span');
        span.className = 'rule-badge';
        span.textContent = text;
        waitingRoomRulesEl.appendChild(span);
    });
}

function renderRoomUI(room) {
    const activeUsername = getUsernameFromToken();
    const mySeat = room.players.findIndex(p => p && p.username === activeUsername);
    myPlayerIndex = mySeat;

    const maxP = room.maxPlayers || room.players.length || 4;
    if (tableEl) tableEl.classList.toggle('seats-3', maxP === 3);

    const isSpectator = mySeat === -1;
    spectatorBadge.classList.toggle('hidden', !isSpectator);
    switchViewBtn.classList.toggle('hidden', !isSpectator);

    renderSeats(room.players, room.status === 'playing' ? latestGameState : null, room);

    const isHost = room.hostId === activeUsername;
    const seatedCount = room.players.filter(p => p !== null).length;
    const isFull = seatedCount === maxP;
    const gt = room.gameType || 'hearts';
    const modeTag = window.HeartsMultiGame ? `${window.HeartsMultiGame.getGameBadgeText(gt)} ` : '';

    if (room.status === 'waiting') {
        botControlsBar.classList.remove('hidden');
        waitingRoomTitle.textContent = `${modeTag}${room.name} (${seatedCount}/${maxP})`;
        renderRuleBadges(room);
        gamePhaseEl.textContent = t('waitingCountOf', { count: seatedCount, max: maxP });
        turnBannerEl.classList.add('hidden');
        pauseBtn.classList.add('hidden');
        pauseBtn.classList.remove('active');
        pauseOverlay.classList.add('hidden');
        if (flagPickerBar) flagPickerBar.classList.add('hidden');
        if (spectatorGuessCard) spectatorGuessCard.classList.add('hidden');
        if (editRulesBtn) editRulesBtn.classList.toggle('hidden', gt !== 'hearts');
        stopTurnTimerLoop();

        if (isHost) {
            hostBotActions.classList.remove('hidden');
            addBotBtn.disabled = isFull;
            fillBotsBtn.disabled = isFull;
            removeBotBtn.disabled = (room.botCount || 0) === 0;
            startGameBtn.classList.toggle('hidden', !isFull);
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

function renderSeats(players, gameState, roomInfo) {
    const activeUsername = getUsernameFromToken();
    const isZh = window.HeartsI18n && window.HeartsI18n.getLang() === 'zh';
    const maxP = gameState?.maxPlayers || roomInfo?.maxPlayers || players.length || 4;
    if (tableEl) tableEl.classList.toggle('seats-3', maxP === 3);

    const isPlayingNow = Boolean(gameState && gameState.gamePhase && gameState.gamePhase !== 'waiting');
    const isWaitingRoom = Boolean(!isPlayingNow && roomInfo && roomInfo.status === 'waiting');
    const isTeamMode = Boolean((gameState?.rules || roomInfo?.rules)?.teamMode);
    const canHostKick = Boolean(isWaitingRoom && roomInfo.hostId === activeUsername);
    const flagMap = new Map();
    if (gameState && Array.isArray(gameState.roundFlags)) {
        gameState.roundFlags.forEach(f => flagMap.set(f.seatId, f));
    }

    players.forEach((p, index) => {
        const posId = getPositionId(index);
        const el = document.getElementById(posId);
        if (!el) return;

        el.classList.remove('team-blue', 'team-gold');
        if (isTeamMode) {
            el.classList.add(index % 2 === 0 ? 'team-blue' : 'team-gold');
        }

        const img = el.querySelector('.avatar-img');
        const nameEl = el.querySelector('.avatar-name');
        const miniScoreEl = el.querySelector('.player-mini-score');
        const kickBtn = el.querySelector('.kick-seat-btn');
        const backContainer = el.querySelector('.card-back-container');
        const avatarContainer = el.querySelector('.avatar-container');

        const existingFlagPill = el.querySelector('.seat-flag-pill');
        if (existingFlagPill) existingFlagPill.remove();
        const existingModeBadge = el.querySelector('.seat-mode-badge');
        if (existingModeBadge) existingModeBadge.remove();

        if (!p) {
            img.src = DEFAULT_AVATAR;
            img.classList.remove('frame-emerald', 'frame-gold', 'frame-grandmaster');
            const teamTag = isTeamMode ? `${index % 2 === 0 ? '🔵' : '🟡'} ` : '';
            nameEl.textContent = `${teamTag}${t('emptySeat')}`;
            el.classList.remove('active-turn', 'disconnected');
            if (avatarContainer) {
                avatarContainer.classList.remove('throw-target');
                if (isWaitingRoom && myPlayerIndex !== -1 && index !== myPlayerIndex) {
                    avatarContainer.classList.add('swap-target');
                    avatarContainer.onclick = () => socket.emit('swapSeat', index);
                } else {
                    avatarContainer.classList.remove('swap-target');
                    avatarContainer.onclick = null;
                }
            }
            if (miniScoreEl) {
                miniScoreEl.classList.add('hidden');
                miniScoreEl.textContent = '';
            }
            if (kickBtn) kickBtn.classList.add('hidden');
            if (backContainer) backContainer.innerHTML = '';
            return;
        }

        if (avatarContainer && posId !== 'player-me') {
            avatarContainer.classList.remove('swap-target', 'throw-target');
            if (isWaitingRoom && isTeamMode && myPlayerIndex !== -1 && index !== myPlayerIndex) {
                avatarContainer.classList.add('swap-target');
                avatarContainer.onclick = (event) => {
                    if (event.target && event.target.closest('.kick-seat-btn')) return;
                    event.stopPropagation();
                    socket.emit('swapSeat', index);
                };
            } else if (myPlayerIndex !== -1 && index !== myPlayerIndex) {
                avatarContainer.classList.add('throw-target');
                avatarContainer.onclick = (event) => {
                    if (event.target && event.target.closest('.kick-seat-btn')) return;
                    event.stopPropagation();
                    emotePicker.classList.add('hidden');
                    if (appearancePopover) appearancePopover.classList.add('hidden');
                    openThrowPickerForSeat(index, p.name, avatarContainer);
                };
            } else {
                avatarContainer.onclick = null;
            }
        }

        const nextSrc = p.avatar || DEFAULT_AVATAR;
        if (img.src !== nextSrc) {
            img.src = nextSrc;
        }
        img.classList.remove('frame-emerald', 'frame-gold', 'frame-grandmaster');
        const frameId = p.cosmetics?.avatarFrame;
        if (frameId && frameId !== 'default') {
            img.classList.add(`frame-${frameId}`);
        }

        if (p.connected === false) {
            el.classList.add('disconnected');
        } else {
            el.classList.remove('disconnected');
        }

        let label = isTeamMode ? `${index % 2 === 0 ? '🔵' : '🟡'} ${p.name}` : p.name;
        if (p.isAutoPlay && !p.isBot) {
            label += ' 🤖';
        }
        if (gameState && gameState.gamePhase === 'passing' && p.hasPassed) {
            label += ' ✓';
        }
        if (p.connected === false) {
            label += ' (Offline)';
        }
        nameEl.textContent = label;

        const seatFlag = flagMap.get(index);
        if (seatFlag && isPlayingNow) {
            const flagEl = document.createElement('div');
            flagEl.className = 'seat-flag-pill';
            flagEl.textContent = `${seatFlag.icon || '🚩'} ${isZh ? seatFlag.nameZh : seatFlag.nameEn}`;
            const hostParent = avatarContainer || el.querySelector('.me-meta');
            if (hostParent) hostParent.appendChild(flagEl);
        }

        if (isPlayingNow && window.HeartsMultiGame) {
            const modeBadge = window.HeartsMultiGame.getSeatExtraBadge(gameState, p);
            if (modeBadge) {
                const badgeEl = document.createElement('div');
                badgeEl.className = `seat-mode-badge ${modeBadge.cls}`;
                badgeEl.textContent = modeBadge.text;
                const hostParent = avatarContainer || el.querySelector('.me-meta');
                if (hostParent) hostParent.appendChild(badgeEl);
            }
        }

        if (kickBtn) {
            if (canHostKick && p.username !== activeUsername) {
                kickBtn.textContent = `✕ ${t('kickConfirm')}`;
                kickBtn.classList.remove('hidden');
                kickBtn.onclick = (event) => {
                    event.stopPropagation();
                    socket.emit('kickPlayer', { roomId: roomInfo.id, username: p.username });
                };
            } else {
                kickBtn.classList.add('hidden');
                kickBtn.onclick = null;
            }
        }

        if (gameState) {
            const isTurnActive = index === gameState.currentTurn &&
                (gameState.gamePhase === 'playing' || gameState.gamePhase === 'bidding');
            if (isTurnActive) {
                el.classList.add('active-turn');
            } else {
                el.classList.remove('active-turn');
            }

            if (miniScoreEl) {
                miniScoreEl.classList.remove('hidden');
                const rSign = p.roundScore >= 0 ? `+${p.roundScore}` : String(p.roundScore);
                miniScoreEl.textContent = `${p.score} (${rSign})`;
            }

            if (backContainer && posId !== 'player-me') {
                backContainer.innerHTML = '';
                if (typeof p.cardCount === 'number' && p.cardCount > 0) {
                    const badge = document.createElement('span');
                    badge.className = 'card-back-badge';
                    const icon = document.createElement('span');
                    icon.className = 'card-count-icon';
                    if (window.HeartsCardArt) {
                        const cbStyle = p.cosmetics?.cardBack || 'classic';
                        icon.innerHTML = window.HeartsCardArt.getCardBackSvg('card-count-svg', cbStyle);
                    }
                    const countSpan = document.createElement('span');
                    countSpan.textContent = String(p.cardCount);
                    badge.appendChild(icon);
                    badge.appendChild(countSpan);
                    backContainer.appendChild(badge);
                }
            }
        }
    });
}

function renderVariantStatusBar(state) {
    if (!variantStatusBarEl) return;
    variantStatusBarEl.innerHTML = '';
    if (!state || state.gamePhase === 'waiting') {
        variantStatusBarEl.classList.add('hidden');
        return;
    }

    const isZh = window.HeartsI18n && window.HeartsI18n.getLang() === 'zh';
    const pills = [];

    if (state.series && state.series.length > 1) {
        pills.push({
            cls: 'bounty',
            text: t('seriesProgressBadge', { cur: state.series.currentGame, len: state.series.length })
        });
    }
    if (state.rules?.targetScore === 1) {
        pills.push({ cls: 'chaos', text: t('targetBlitz1') });
    }
    if (state.chaosEvent) {
        pills.push({
            cls: 'chaos',
            text: `${state.chaosEvent.icon || '🎲'} ${isZh ? state.chaosEvent.nameZh : state.chaosEvent.nameEn}`
        });
    }
    if (state.doubledCards?.SQ) {
        pills.push({ cls: 'doubled', text: `🔥 ♠Q ×2 (+26)` });
    }
    if (state.doubledCards?.DJ) {
        pills.push({ cls: 'doubled', text: `💎 ♦J ×2 (-20)` });
    }
    if (state.rules?.teamMode && state.teamScores) {
        const [b, g] = state.teamScores.totals || [0, 0];
        pills.push({ cls: 'team-score', text: `${t('teamBlue')} ${b} : ${t('teamGold')} ${g}` });
    }
    if (activeBounty) {
        pills.push({
            cls: 'bounty',
            text: `${t('bountyActivePrefix')}: ${activeBounty.icon || ''} ${isZh ? activeBounty.nameZh : activeBounty.nameEn}`
        });
    }

    if (pills.length === 0) {
        variantStatusBarEl.classList.add('hidden');
        return;
    }

    pills.forEach(p => {
        const span = document.createElement('span');
        span.className = `variant-pill ${p.cls}`;
        span.textContent = p.text;
        variantStatusBarEl.appendChild(span);
    });
    variantStatusBarEl.classList.remove('hidden');
}

function renderFlagPickerBar(state) {
    if (!flagPickerBar) return;
    if (
        !state ||
        myPlayerIndex === -1 ||
        state.paused ||
        (state.gamePhase !== 'playing' && state.gamePhase !== 'doubling') ||
        (state.tricksPlayed || 0) >= 2 ||
        dismissedFlagRound === state.roundNumber
    ) {
        flagPickerBar.classList.add('hidden');
        return;
    }
    const alreadyDeclared = Array.isArray(state.roundFlags) && state.roundFlags.some(f => f.seatId === myPlayerIndex);
    flagPickerBar.classList.toggle('hidden', alreadyDeclared);
}

function renderSpectatorGuessWidget(state) {
    if (!spectatorGuessCard || !spectatorGuessBtnsEl) return;
    const summary = state?.spectatorGuessSummary;
    const canGuess = Boolean(
        state &&
        myPlayerIndex === -1 &&
        !state.paused &&
        (state.gamePhase === 'passing' || state.gamePhase === 'doubling' || state.gamePhase === 'playing') &&
        summary &&
        !summary.closed
    );

    if (!canGuess) {
        spectatorGuessCard.classList.add('hidden');
        return;
    }

    spectatorGuessBtnsEl.innerHTML = '';
    (state.players || []).forEach((p, idx) => {
        if (!p) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `spectator-guess-btn ${mySpectatorGuessSeat === idx ? 'picked' : ''}`;

        const nameSpan = document.createElement('span');
        nameSpan.textContent = mySpectatorGuessSeat === idx ? `✓ ${p.name}` : p.name;
        const votesSpan = document.createElement('span');
        votesSpan.className = 'spectator-guess-votes';
        const votes = summary.counts?.[idx] || 0;
        votesSpan.textContent = `${votes}`;

        btn.appendChild(nameSpan);
        btn.appendChild(votesSpan);
        btn.addEventListener('click', () => {
            if (!currentRoomId) return;
            socket.emit('spectatorGuessQs', { roomId: currentRoomId, targetSeat: idx });
        });
        spectatorGuessBtnsEl.appendChild(btn);
    });
    spectatorGuessCard.classList.remove('hidden');
}

function updateTurnBanner(state) {
    turnBannerEl.classList.remove('hidden', 'my-turn', 'paused-banner', 'teammate-pass');
    if (state.paused) {
        turnBannerEl.textContent = t('pausedBanner');
        turnBannerEl.classList.add('paused-banner');
        return;
    }

    if (state.gameType && state.gameType !== 'hearts' && window.HeartsMultiGame) {
        const custom = window.HeartsMultiGame.updateTurnBannerText(state, myPlayerIndex);
        if (custom) {
            turnBannerEl.textContent = custom.text;
            if (custom.isMyTurn) {
                turnBannerEl.classList.add('my-turn');
                if (!wasMyTurn && window.HeartsSound) window.HeartsSound.playYourTurn();
                wasMyTurn = true;
            } else {
                wasMyTurn = false;
            }
            return;
        }
    }

    if (state.gamePhase === 'doubling') {
        turnBannerEl.textContent = t('doublingPhaseBanner');
        return;
    }
    if (state.gamePhase === 'passing') {
        if (myPlayerIndex === -1) {
            turnBannerEl.textContent = t('playersPassing');
        } else if (hasPassedThisRound) {
            turnBannerEl.textContent = t('waitingOthersPass');
        } else if (state.rules?.teamMode && state.passDirection === 2) {
            turnBannerEl.textContent = t('passToTeammateBanner');
            turnBannerEl.classList.add('teammate-pass');
        } else {
            turnBannerEl.textContent = t('selectThree');
            turnBannerEl.classList.add('my-turn');
        }
        return;
    }

    if (state.gamePhase === 'playing') {
        const activePlayer = state.players[state.currentTurn];
        if (myPlayerIndex !== -1 && state.currentTurn === myPlayerIndex && state.currentTrick.length < 4) {
            turnBannerEl.textContent = t('yourTurn');
            turnBannerEl.classList.add('my-turn');
            if (!wasMyTurn && window.HeartsSound) {
                window.HeartsSound.playYourTurn();
            }
            wasMyTurn = true;
        } else {
            wasMyTurn = false;
            turnBannerEl.textContent = activePlayer ? t('turnOf', { name: activePlayer.name }) : '...';
        }
        return;
    }

    wasMyTurn = false;
    if (state.gamePhase === 'moon_decision') {
        turnBannerEl.textContent = t('moonDecisionBanner');
    } else if (state.gamePhase === 'waiting_next_round') {
        turnBannerEl.textContent = t('nextRoundSoon');
    } else {
        turnBannerEl.classList.add('hidden');
    }
}

function updateGameUI(state) {
    const previousPhase = currentPhase;
    const gt = state.gameType || 'hearts';
    const isHearts = gt === 'hearts';
    currentPhase = state.gamePhase;
    passDirection = state.passDirection;

    if (state.roundNumber !== lastObservedRound) {
        lastObservedRound = state.roundNumber;
        mySpectatorGuessSeat = null;
        if (dismissedFlagRound !== state.roundNumber) dismissedFlagRound = -1;
        if (!isHearts) selectedCards = [];
    }

    botControlsBar.classList.add('hidden');
    if (editRulesModal) editRulesModal.classList.add('hidden');
    lastTrickBtn.disabled = !state.lastTrick;

    if (doublePromptCardEl && state.gamePhase !== 'doubling') {
        doublePromptCardEl.classList.add('hidden');
        pendingDoubleCard = null;
    }
    if (isHearts) {
        renderVariantStatusBar(state);
        renderFlagPickerBar(state);
        renderSpectatorGuessWidget(state);
    } else {
        if (variantStatusBarEl) { variantStatusBarEl.classList.add('hidden'); variantStatusBarEl.innerHTML = ''; }
        if (flagPickerBar) flagPickerBar.classList.add('hidden');
        if (spectatorGuessCard) spectatorGuessCard.classList.add('hidden');
    }

    const canShowPauseBtn = myPlayerIndex !== -1 && state.gamePhase !== 'waiting' && state.gamePhase !== 'finished';
    pauseBtn.classList.toggle('hidden', !canShowPauseBtn);
    if (canShowPauseBtn) {
        pauseBtn.textContent = state.paused ? t('resumeBtn') : t('pauseBtn');
        pauseBtn.classList.toggle('active', Boolean(state.paused));
    }

    if (moonThreatBanner && feltInlayEl) {
        const threat = isHearts && state.moonThreat && state.gamePhase === 'playing' ? state.moonThreat : null;
        feltInlayEl.classList.toggle('moon-threat-active', Boolean(threat));
        moonThreatBanner.classList.toggle('hidden', !threat);
        if (threat) {
            moonThreatBanner.textContent = t('moonThreatBanner', { name: threat.name, points: threat.points });
        }
    }

    pauseOverlay.classList.toggle('hidden', !state.paused);
    if (state.paused) {
        pauseOverlayBy.textContent = t('pausedByText', { name: state.pausedBy || 'Player' });
        resumeGameBtn.classList.toggle('hidden', myPlayerIndex === -1);
    }

    if (previousPhase !== 'passing' && currentPhase === 'passing') {
        selectedCards = [];
        hasPassedThisRound = false;
        clearNewCardsHighlight();
    }
    if (previousPhase !== currentPhase || state.paused) {
        clearArmedCard();
        if (!isHearts && currentPhase !== 'playing') {
            selectedCards = [];
        }
    }

    const modeBadgePrefix = !isHearts && window.HeartsMultiGame
        ? `${window.HeartsMultiGame.getGameBadgeText(gt)} · `
        : '';
    gamePhaseEl.textContent = `${modeBadgePrefix}${t('roundLabel', { n: state.roundNumber + 1 })}`;
    passDirectionEl.textContent = isHearts ? getPassDirectionLabel(state.passDirection, Boolean(state.rules?.teamMode)) : '';
    heartsBrokenBadge.classList.toggle('hidden', !isHearts || !state.heartsBroken);

    passArrowEl.className = '';
    if (isHearts && state.gamePhase === 'passing') {
        if (state.passDirection === 0) passArrowEl.classList.add('rotate-left');
        else if (state.passDirection === 1) passArrowEl.classList.add('rotate-right');
        else if (state.passDirection === 2) passArrowEl.classList.add('rotate-across');
        else passArrowEl.classList.add('hidden');
    } else {
        passArrowEl.classList.add('hidden');
    }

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

    renderSeats(state.players, state, currentRoomState);
    const me = myPlayerIndex !== -1 ? state.players[myPlayerIndex] : null;
    if (me) {
        const rSign = me.roundScore >= 0 ? `+${me.roundScore}` : String(me.roundScore);
        document.getElementById('my-score').textContent = `${t('scorePrefix')}: ${me.score} (${rSign})`;
        if (me.hasPassed) {
            hasPassedThisRound = true;
        }
        autoPlayBanner.classList.toggle('hidden', !me.isAutoPlay);
        autoPlayToggleBtn.classList.remove('hidden');
        autoPlayToggleBtn.classList.toggle('active', Boolean(me.isAutoPlay));
    } else {
        autoPlayBanner.classList.add('hidden');
        autoPlayToggleBtn.classList.add('hidden');
    }

    updateTurnBanner(state);
    renderTrick(state.currentTrick || []);

    if (isHearts && currentPhase === 'passing' && myPlayerIndex !== -1 && !hasPassedThisRound) {
        passBtn.classList.remove('hidden');
        passBtn.textContent = t('passBtnText', { count: selectedCards.length });
        passBtn.disabled = Boolean(state.paused) || selectedCards.length !== 3;
    } else {
        passBtn.classList.add('hidden');
        if (isHearts && currentPhase !== 'passing') {
            selectedCards = [];
            hasPassedThisRound = false;
        }
    }

    if (window.HeartsMultiGame) {
        window.HeartsMultiGame.onGameState(state);
    }
}

function renderTrick(trick) {
    const base = getBaseSeatIndex();
    const desiredKeys = trick.map(play => `${play.playerId}:${cardKey(play.card)}`);
    const existingNodes = new Map();
    trickAreaEl.querySelectorAll('.trick-card').forEach(node => {
        existingNodes.set(node.dataset.trickKey, node);
    });

    // Clear if trick reset or shrunk
    if (desiredKeys.length === 0) {
        trickAreaEl.innerHTML = '';
        return;
    }

    // Remove stale cards no longer in currentTrick
    for (const [k, node] of existingNodes.entries()) {
        if (!desiredKeys.includes(k)) {
            node.remove();
            existingNodes.delete(k);
        }
    }

    trick.forEach((play, idx) => {
        const key = desiredKeys[idx];
        const relativeIndex = (play.playerId - base + 4) % 4;
        let pos = 'right';
        if (relativeIndex === 0) pos = 'bottom';
        else if (relativeIndex === 1) pos = 'left';
        else if (relativeIndex === 2) pos = 'top';

        let cardEl = existingNodes.get(key);
        if (!cardEl) {
            cardEl = createCardElement(play.card);
            cardEl.classList.add('trick-card');
            cardEl.dataset.trickKey = key;
            trickAreaEl.appendChild(cardEl);
        }
        cardEl.dataset.pos = pos;
        cardEl.style.zIndex = String(10 + idx);
    });
}

function createCardElement(card) {
    const el = document.createElement('div');
    const isJoker = card.suit === 'J';
    const isRedJoker = isJoker && card.rank === 'R';
    const isRed = card.suit === 'H' || card.suit === 'D' || isRedJoker;
    const isCourt = card.rank === 'J' || card.rank === 'Q' || card.rank === 'K' || isJoker;
    const isAce = card.rank === 'A';
    const isJdBonus = Boolean(card.suit === 'D' && card.rank === 'J' && latestGameState?.rules?.jackOfDiamonds);

    el.className = `card ${isRed ? 'red' : 'black'}`;
    if (isJoker) {
        el.classList.add(isRedJoker ? 'joker-red' : 'joker-black');
    }
    if (isCourt) el.classList.add('card-court');
    if (isAce) el.classList.add('card-ace');
    if (card.suit === 'S' && card.rank === 'Q') {
        el.classList.add('card-qs');
    } else if (isJdBonus) {
        el.classList.add('card-jd');
    }

    const suitSymbol = getSuitSymbol(card.suit);
    const pipHtml = window.HeartsCardArt ? window.HeartsCardArt.suitPipSvg(card.suit, 'corner-pip') : suitSymbol;
    const displayRank = isJoker ? (isRedJoker ? '大王' : '小王') : card.rank;

    const topCorner = document.createElement('div');
    topCorner.className = 'corner-top';
    topCorner.innerHTML = `<span class="corner-rank">${displayRank}</span>${pipHtml}`;

    const stage = document.createElement('div');
    stage.className = 'card-art-stage';
    if (window.HeartsCardArt) {
        stage.innerHTML = window.HeartsCardArt.getCardFaceSvg(card, { jackOfDiamonds: isJdBonus });
        if (!isCourt && !isAce && !isJoker) {
            const mobilePip = document.createElement('span');
            mobilePip.className = 'mobile-center-pip';
            mobilePip.innerHTML = window.HeartsCardArt.suitPipSvg(card.suit, 'mobile-pip-svg');
            stage.appendChild(mobilePip);
        }
    } else {
        const fallback = document.createElement('div');
        fallback.className = 'center-suit';
        fallback.textContent = suitSymbol;
        stage.appendChild(fallback);
    }

    const bottomCorner = document.createElement('div');
    bottomCorner.className = 'corner-bottom';
    bottomCorner.innerHTML = `<span class="corner-rank">${displayRank}</span>${pipHtml}`;

    el.appendChild(topCorner);
    el.appendChild(stage);
    el.appendChild(bottomCorner);
    return el;
}

function getSuitSymbol(suit) {
    switch (suit) {
        case 'H': return '♥';
        case 'D': return '♦';
        case 'S': return '♠';
        case 'C': return '♣';
        case 'J': return '★';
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
    passBtn.textContent = t('passBtnText', { count: selectedCards.length });
    passBtn.disabled = selectedCards.length !== 3;
}

function toggleMultiGameSelection(card, el, gameType) {
    const index = selectedCards.findIndex(c => c.suit === card.suit && c.rank === card.rank);
    if (index === -1) {
        if (gameType === 'cheat' && selectedCards.length >= 4) {
            showToast('At most 4 cards per play in Cheat', 'warning');
            return;
        }
        selectedCards.push(card);
        el.classList.add('selected');
        if (window.HeartsSound) window.HeartsSound.playSelect();
    } else {
        selectedCards.splice(index, 1);
        el.classList.remove('selected');
        if (window.HeartsSound) window.HeartsSound.playSelect();
    }
    if (window.HeartsMultiGame && latestGameState) {
        window.HeartsMultiGame.onHandSelectionChanged(latestGameState);
    }
}

function renderHand() {
    updateHandLayoutOverlap();
    myHandEl.innerHTML = '';

    const gt = latestGameState?.gameType || 'hearts';
    const isMultiSelect = Boolean(window.HeartsMultiGame && window.HeartsMultiGame.isMultiSelectMode(gt));
    const myTurn = isMyTurnNow();
    if (!myTurn && armedCardKey) {
        clearArmedCard();
    }

    const animateDeal = shouldAnimateDeal;
    shouldAnimateDeal = false;

    myHandData.forEach((card, idx) => {
        const cardEl = createCardElement(card);
        const key = cardKey(card);

        if (idx > 0 && !isMultiSelect && card.suit !== myHandData[idx - 1].suit) {
            cardEl.classList.add('suit-gap');
        }

        if (animateDeal) {
            cardEl.classList.add('card-deal-in');
            cardEl.style.setProperty('--deal-delay', `${idx * 22}ms`);
        }

        if (newlyReceivedKeys.has(key)) {
            cardEl.classList.add('card-new');
            const newBadge = document.createElement('span');
            newBadge.className = 'card-new-badge';
            newBadge.textContent = 'NEW';
            cardEl.appendChild(newBadge);
        }

        const isPaused = Boolean(latestGameState && latestGameState.paused);
        const isSelected = selectedCards.some(c => c.suit === card.suit && c.rank === card.rank);

        if (isPaused) {
            cardEl.classList.add('card-locked');
            if (isSelected) cardEl.classList.add('selected');
        } else if (gt === 'hearts' && currentPhase === 'passing') {
            if (hasPassedThisRound) {
                cardEl.classList.add('card-locked');
            } else {
                cardEl.classList.add('card-selectable');
            }
            if (isSelected) cardEl.classList.add('selected');
        } else if (isMultiSelect && currentPhase === 'playing') {
            if (myTurn) {
                cardEl.classList.add('card-selectable');
            }
            if (isSelected) cardEl.classList.add('selected');
        } else if (myTurn) {
            const check = evaluateCardLegality(card);
            if (check.ok) {
                cardEl.classList.add('card-playable');
                if (armedCardKey === key) {
                    cardEl.classList.add('card-armed');
                }
            } else {
                cardEl.classList.add('card-disabled');
                cardEl.dataset.disabledReason = check.error;
            }
        }

        cardEl.addEventListener('click', () => {
            if (latestGameState && latestGameState.paused) {
                showToast(t('gamePausedHint'), 'info');
                return;
            }

            if (gt === 'hearts' && currentPhase === 'passing') {
                toggleSelection(card, cardEl);
                return;
            }

            if (isMultiSelect && currentPhase === 'playing') {
                toggleMultiGameSelection(card, cardEl, gt);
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

                if (isTouchDevice() && armedCardKey !== key) {
                    armedCardKey = key;
                    tapHintEl.textContent = t('tapAgainPlay', { card: `${card.rank}${getSuitSymbol(card.suit)}` });
                    tapHintEl.classList.remove('hidden');
                    if (window.HeartsSound) window.HeartsSound.playSelect();
                    renderHand();
                    return;
                }

                if (!checkOperationCooldown('playCard', 300)) {
                    return;
                }
                clearArmedCard();
                clearNewCardsHighlight();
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

if (window.HeartsMultiGame) {
    window.HeartsMultiGame.init({
        socket,
        createCardElement,
        getSelectedCards: () => selectedCards,
        setSelectedCards: (next) => { selectedCards = Array.isArray(next) ? next : []; },
        renderHand,
        showToast,
        triggerTableShake,
        getMyHand: () => myHandData,
        getMyPlayerIndex: () => myPlayerIndex,
        getLatestGameState: () => latestGameState
    });
}
