/**
 * Hearts LAN automated integration test suite.
 *
 * Self-contained by default: launches an isolated in-memory server instance
 * with fast timers so `npm test` runs cleanly in a single command without
 * modifying hearts.db.
 */

const assert = require('node:assert/strict');
const io = require('socket.io-client');
const { createApp } = require('./src/app');
const { validatePlayCard } = require('./src/game/rules');

const TEST_TIMEOUT_MS = 60000;

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
let serverUrl = '';
let appInstance = null;

const colors = {
    reset: '\x1b[0m',
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
    console.log(`${colors[color]}${message}${colors.reset}`);
}

function check(condition, testName) {
    totalTests++;
    if (condition) {
        passedTests++;
        log(`✓ ${testName}`, 'green');
        return true;
    }
    failedTests++;
    log(`✗ ${testName}`, 'red');
    return false;
}

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function waitForEvent(socket, eventName, timeoutMs = 5000) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            socket.off(eventName, handler);
            reject(new Error(`Timed out waiting for "${eventName}"`));
        }, timeoutMs);

        function handler(payload) {
            clearTimeout(timer);
            resolve(payload);
        }
        socket.once(eventName, handler);
    });
}

async function registerAndLogin(username, password) {
    const regRes = await fetch(`${serverUrl}/api/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    });
    const regData = await regRes.json();

    const loginRes = await fetch(`${serverUrl}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    });
    const loginData = await loginRes.json();
    return { regRes, regData, loginRes, loginData, token: loginData.token };
}

function createTestClient(token) {
    return new Promise((resolve, reject) => {
        const socket = io(serverUrl, {
            auth: { token },
            transports: ['websocket']
        });

        socket.activeRoomInfo = null;
        socket.on('activeRoom', (info) => {
            socket.activeRoomInfo = info;
        });

        socket.once('connect', () => resolve(socket));
        socket.once('connect_error', reject);
        socket.on('error', (msg) => {
            socket.lastError = msg;
        });
    });
}

async function testInputValidationAndAuth() {
    log('\n=== 测试1: 输入验证与认证安全 ===', 'blue');

    const res1 = await fetch(`${serverUrl}/api/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'ab', password: 'password123' })
    });
    const data1 = await res1.json();
    check(res1.status === 400 && data1.error.includes('at least 3 characters'), '用户名太短被拒绝');

    const resLong = await fetch(`${serverUrl}/api/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'a'.repeat(35), password: 'password123' })
    });
    const dataLong = await resLong.json();
    check(resLong.status === 400 && dataLong.error.includes('at most 30 characters'), '过长用户名直接拒绝而非静默截断');

    const res2 = await fetch(`${serverUrl}/api/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'test@user', password: 'password123' })
    });
    const data2 = await res2.json();
    check(res2.status === 400 && data2.error.includes('letters, numbers'), '特殊字符被拒绝');

    const res3 = await fetch(`${serverUrl}/api/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'testuser_pw', password: '12345' })
    });
    const data3 = await res3.json();
    check(res3.status === 400 && data3.error.includes('at least 6 characters'), '密码太短被拒绝');

    const { loginData } = await registerAndLogin('auth_check_user', 'password123');
    check(Boolean(loginData.token), '合法用户注册并登录成功');
    check(loginData.user && !('password_hash' in loginData.user), '登录响应不泄露 password_hash');
}

async function testRoomLifecycleAndConcurrency() {
    log('\n=== 测试2: 房间管理、并发保护与空房回收 ===', 'blue');

    const { token } = await registerAndLogin('room_host_1', 'password123');
    const client = await createTestClient(token);

    const createdPromise = waitForEvent(client, 'roomCreated');
    client.emit('createRoom', 'Room A');
    client.emit('createRoom', 'Room B');
    client.emit('createRoom', 'Room C');
    const roomId = await createdPromise;
    await wait(150);

    check(typeof roomId === 'string' && roomId.startsWith('room_'), '房间创建成功且拒绝重复并发创建');
    check(Object.keys(appInstance.rooms).length === 1, '只创建了一个房间实例');

    client.emit('joinRoom', roomId);
    await waitForEvent(client, 'roomState');

    const errPromise = waitForEvent(client, 'error');
    client.emit('startGame', roomId);
    const startErr = await errPromise;
    check(startErr.includes('Room not full'), '房间未满时不能开始游戏');

    // Leaving as last player should clean up the zombie room
    client.emit('leaveRoom', roomId);
    await wait(150);
    check(!appInstance.rooms[roomId], '所有玩家离开后空房间被自动回收');

    // Host can now create a new room cleanly
    const created2 = waitForEvent(client, 'roomCreated');
    client.emit('createRoom', 'Room Recreated');
    const roomId2 = await created2;
    check(Boolean(roomId2) && roomId2 !== roomId, '离开空房间后可重新创建新房间');

    client.emit('joinRoom', roomId2);
    await waitForEvent(client, 'roomState');
    client.disconnect();
    await wait(150);
    check(!appInstance.rooms[roomId2], '等待房主断线后空房间自动回收');
}

async function testAvatarSecurityAndValidation() {
    log('\n=== 测试3: Avatar 鉴权与校验 ===', 'blue');

    const { token: tokenA } = await registerAndLogin('avatar_user_a', 'password123');
    const { token: tokenB } = await registerAndLogin('avatar_user_b', 'password123');

    const unauthRes = await fetch(`${serverUrl}/api/updateAvatar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'avatar_user_a', avatar: 'data:image/png;base64,AA==' })
    });
    check(unauthRes.status === 401, '未鉴权修改头像被拒绝 (401)');

    const crossRes = await fetch(`${serverUrl}/api/updateAvatar`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenB}`
        },
        body: JSON.stringify({ username: 'avatar_user_a', avatar: 'data:image/png;base64,AA==' })
    });
    check(crossRes.status === 403, '越权修改他人头像被拒绝 (403)');

    const hugeAvatar = 'data:image/png;base64,' + 'A'.repeat(150000);
    const hugeRes = await fetch(`${serverUrl}/api/updateAvatar`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({ avatar: hugeAvatar })
    });
    const hugeData = await hugeRes.json();
    check(hugeRes.status === 400 && hugeData.error.includes('Invalid avatar'), '过大 Avatar 返回 JSON 400 拒绝');

    const validSvg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5"/></svg>').toString('base64')}`;
    const okRes = await fetch(`${serverUrl}/api/updateAvatar`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({ avatar: validSvg })
    });
    const okData = await okRes.json();
    check(okRes.status === 200 && okData.success === true, '合法 Avatar 更新成功');
}

async function testFullFourPlayerMatchAndReconnect() {
    log('\n=== 测试4: 4人完整对局、断线重连、结算与战绩 ===', 'blue');

    const names = ['p1_match', 'p2_match', 'p3_match', 'p4_match'];
    const players = [];

    for (const name of names) {
        const { token } = await registerAndLogin(name, 'password123');
        const socket = await createTestClient(token);
        const state = { name, token, socket, hand: [], seatId: -1, latestGameState: null };
        socket.on('yourHand', (hand) => { state.hand = hand; });
        socket.on('gameState', (gs) => { state.latestGameState = gs; });
        players.push(state);
    }

    // Host creates room
    const roomCreated = waitForEvent(players[0].socket, 'roomCreated');
    players[0].socket.emit('createRoom', 'Full Match Room');
    const roomId = await roomCreated;

    // All 4 join
    for (const p of players) {
        const roomStateP = waitForEvent(p.socket, 'roomState');
        p.socket.emit('joinRoom', roomId);
        await roomStateP;
    }

    // Wait for passing phase
    const startDeadline = Date.now() + 5000;
    while (Date.now() < startDeadline) {
        if (players[0].latestGameState && players[0].latestGameState.gamePhase === 'passing') break;
        await wait(50);
    }
    check(players[0].latestGameState?.gamePhase === 'passing', '4人满员后自动开始并进入传牌阶段');

    // Sync seat IDs
    const gs0 = players[0].latestGameState;
    players.forEach(p => {
        const found = gs0.players.find(gp => gp.username === p.name);
        p.seatId = found ? found.id : -1;
    });

    // Reject invalid pass cards
    const invalidPassErr = waitForEvent(players[0].socket, 'error');
    players[0].socket.emit('passCards', [{ suit: 'X', rank: '99' }]);
    const passErrMsg = await invalidPassErr;
    check(passErrMsg.includes('Must pass exactly 3 valid cards'), '非法传牌被服务端拒绝');

    // First player passes 3 cards, then attempts duplicate pass
    const acceptedP = waitForEvent(players[0].socket, 'passAccepted');
    players[0].socket.emit('passCards', players[0].hand.slice(0, 3));
    await acceptedP;

    const dupPassErr = waitForEvent(players[0].socket, 'error');
    players[0].socket.emit('passCards', players[0].hand.slice(0, 3));
    const dupMsg = await dupPassErr;
    check(dupMsg.includes('already passed'), '同一轮重复传牌被拒绝');

    // Remaining 3 players pass
    for (let i = 1; i < 4; i++) {
        players[i].socket.emit('passCards', players[i].hand.slice(0, 3));
    }

    // Wait for playing phase
    while (players[0].latestGameState?.gamePhase !== 'playing') {
        await wait(30);
    }
    check(players[0].latestGameState.gamePhase === 'playing', '4人传牌完成后进入出牌阶段');

    // Test mid-game disconnect & reconnect restores gameState + yourHand
    const targetPlayer = players[1];
    const handBeforeDisconnect = [...targetPlayer.hand];
    targetPlayer.socket.disconnect();
    await wait(100);

    const reconnectedSocket = await createTestClient(targetPlayer.token);
    const activeInfo = reconnectedSocket.activeRoomInfo || await waitForEvent(reconnectedSocket, 'activeRoom');
    check(activeInfo.roomId === roomId, '断线重连后服务端推送 activeRoom 提示恢复对局');

    const restoredStateP = waitForEvent(reconnectedSocket, 'gameState');
    const restoredHandP = waitForEvent(reconnectedSocket, 'yourHand');
    reconnectedSocket.emit('joinRoom', roomId);
    const [restoredState, restoredHand] = await Promise.all([restoredStateP, restoredHandP]);
    check(restoredState.gamePhase === 'playing' && restoredHand.length === handBeforeDisconnect.length, '重连加入房间后完整恢复手牌与对局状态');

    targetPlayer.socket = reconnectedSocket;
    targetPlayer.hand = restoredHand;
    targetPlayer.latestGameState = restoredState;
    reconnectedSocket.on('yourHand', (hand) => { targetPlayer.hand = hand; });
    reconnectedSocket.on('gameState', (gs) => { targetPlayer.latestGameState = gs; });

    // Lower targetScore via live room scores so this single round finishes the match cleanly
    const liveRoom = appInstance.rooms[roomId];
    liveRoom.players.forEach(p => { p.score = 90; });

    let gameOverResults = null;
    players[0].socket.once('gameOver', (res) => { gameOverResults = res; });

    // Play all 13 tricks using valid moves (and handle moon choice if it happens)
    players.forEach(p => {
        p.socket.on('shootTheMoonOption', () => {
            p.socket.emit('chooseMoonOption', 'add');
        });
    });

    const matchDeadline = Date.now() + 15000;
    while (!gameOverResults && Date.now() < matchDeadline) {
        const gs = players[0].latestGameState;
        if (gs && gs.gamePhase === 'playing' && gs.currentTrick.length < 4) {
            const actor = players.find(p => p.seatId === gs.currentTurn);
            if (actor && actor.hand.length > 0) {
                const legalCard = actor.hand.find(c => validatePlayCard({
                    hand: actor.hand,
                    card: c,
                    currentTrick: gs.currentTrick,
                    heartsBroken: gs.heartsBroken,
                    tricksPlayed: gs.tricksPlayed
                }).ok);
                assert.ok(legalCard, 'Expected at least one legal card');
                const expectedTrickLen = gs.currentTrick.length + 1;
                actor.socket.emit('playCard', legalCard);

                // Wait until trick advances or resolves
                const stepDeadline = Date.now() + 1000;
                while (Date.now() < stepDeadline) {
                    const nextGs = players[0].latestGameState;
                    if (!nextGs || nextGs.gamePhase !== 'playing' || nextGs.currentTrick.length >= expectedTrickLen || nextGs.currentTrick.length === 0) {
                        break;
                    }
                    await wait(15);
                }
            }
        }
        await wait(25);
    }

    check(Array.isArray(gameOverResults) && gameOverResults.length === 4, '完整打完一局并触发 gameOver 结算');
    const nonZeroTotal = gameOverResults ? gameOverResults.reduce((s, r) => s + r.score, 0) : 0;
    check(nonZeroTotal > 0, 'gameOver 推送的是实际最终分数（而非归零后的 0）');

    // Verify match_history has exactly 1 record per player (no duplicates!)
    const histRes = await fetch(`${serverUrl}/api/history/p1_match`);
    const histData = await histRes.json();
    check(histData.history.length === 1, '每局结束后每位玩家仅写入 1 条战绩记录（无重复）');

    const profRes = await fetch(`${serverUrl}/api/profile/p1_match`);
    const profData = await profRes.json();
    check(profData.user && profData.user.games_played === 1 && typeof profData.user.rank === 'number', '个人资料接口正确返回实时战绩和排名');

    players.forEach(p => p.socket.disconnect());
}

async function testAiBotsGuestLeaderboardAndEmotes() {
    log('\n=== 测试5: AI 补位、游客体验、排行榜、快捷表情与公网安全头 ===', 'blue');

    // Public deployment headers & shared /js/rules.js
    const rulesRes = await fetch(`${serverUrl}/js/rules.js`);
    const rulesText = await rulesRes.text();
    check(
        rulesRes.status === 200 &&
        rulesRes.headers.get('x-content-type-options') === 'nosniff' &&
        rulesRes.headers.get('x-frame-options') === 'SAMEORIGIN' &&
        rulesText.includes('validatePlayCard'),
        '公网安全响应头与共享 /js/rules.js 正常'
    );

    // Guest quick play
    const guestRes = await fetch(`${serverUrl}/api/guest`, { method: 'POST' });
    const guestData = await guestRes.json();
    check(guestRes.status === 200 && guestData.success && guestData.user.isGuest === true, '游客快速登录成功');

    // Leaderboard reflects previously completed human match
    const lbRes = await fetch(`${serverUrl}/api/leaderboard`);
    const lbData = await lbRes.json();
    check(lbRes.status === 200 && Array.isArray(lbData.leaderboard) && lbData.leaderboard.length > 0, '排行榜接口返回实时排名');

    // Solo human + 3 AI bots full automated round
    const { token } = await registerAndLogin('solo_human_vs_ai', 'password123');
    const humanSocket = await createTestClient(token);
    let humanHand = [];
    let latestState = null;
    let mySeatId = -1;
    let receivedEmote = null;

    humanSocket.on('yourHand', (h) => { humanHand = h; });
    humanSocket.on('gameState', (gs) => {
        latestState = gs;
        const me = gs.players.find(p => p && p.username === 'solo_human_vs_ai');
        if (me) mySeatId = me.id;
    });
    humanSocket.on('playerEmote', (evt) => { receivedEmote = evt; });

    const createdP = waitForEvent(humanSocket, 'roomCreated');
    humanSocket.emit('createRoom', 'Solo AI Arena');
    const roomId = await createdP;

    const joinedP = waitForEvent(humanSocket, 'roomState');
    humanSocket.emit('joinRoom', roomId);
    await joinedP;

    // Test addBot + removeBot + fillBots
    const afterAddP = waitForEvent(humanSocket, 'roomState');
    humanSocket.emit('addBot', roomId);
    const afterAdd = await afterAddP;
    check(afterAdd.botCount === 1, '房主单个添加 AI 成功');

    const afterRemoveP = waitForEvent(humanSocket, 'roomState');
    humanSocket.emit('removeBot', roomId);
    const afterRemove = await afterRemoveP;
    check(afterRemove.botCount === 0, '房主移除 AI 成功');

    const afterFillP = waitForEvent(humanSocket, 'roomState');
    humanSocket.emit('fillBots', roomId);
    const afterFill = await afterFillP;
    check(afterFill.botCount === 3 && afterFill.players.every(Boolean), '一键补满 3 个 AI 成功');

    // Test quick emote broadcast
    humanSocket.emit('sendEmote', '👍 Nice!');
    await wait(80);
    check(receivedEmote && receivedEmote.emote === '👍 Nice!', '房间快捷表情气泡正常广播');

    // Wait for passing phase (3 bots auto-pass; human passes 3 cards)
    const passDeadline = Date.now() + 5000;
    while (Date.now() < passDeadline) {
        if (latestState && latestState.gamePhase === 'passing' && humanHand.length === 13) break;
        await wait(30);
    }
    check(latestState?.gamePhase === 'passing', '1真人+3AI 自动开局并进入传牌阶段');

    humanSocket.emit('passCards', humanHand.slice(0, 3));

    // Wait for playing phase (all 3 AI bots auto-pass!)
    const playStartDeadline = Date.now() + 5000;
    while (Date.now() < playStartDeadline) {
        if (latestState && latestState.gamePhase === 'playing') break;
        await wait(30);
    }
    check(latestState?.gamePhase === 'playing', 'AI 自动完成传牌并进入出牌阶段');

    // Push scores up so 1 round finishes the match
    const liveRoom = appInstance.rooms[roomId];
    liveRoom.players.forEach(p => { p.score = 90; });

    let gameOverResults = null;
    humanSocket.once('gameOver', (res) => { gameOverResults = res; });
    humanSocket.on('shootTheMoonOption', () => {
        humanSocket.emit('chooseMoonOption', 'add');
    });

    let sawLastTrick = false;
    const matchDeadline = Date.now() + 15000;
    while (!gameOverResults && Date.now() < matchDeadline) {
        if (latestState?.lastTrick) sawLastTrick = true;
        if (
            latestState &&
            latestState.gamePhase === 'playing' &&
            latestState.currentTurn === mySeatId &&
            latestState.currentTrick.length < 4 &&
            humanHand.length > 0
        ) {
            const legalCard = humanHand.find(c => validatePlayCard({
                hand: humanHand,
                card: c,
                currentTrick: latestState.currentTrick,
                heartsBroken: latestState.heartsBroken,
                tricksPlayed: latestState.tricksPlayed
            }).ok);
            assert.ok(legalCard, 'Expected legal card for human vs AI');
            const prevLen = humanHand.length;
            humanSocket.emit('playCard', legalCard);
            const waitEnd = Date.now() + 500;
            while (humanHand.length === prevLen && Date.now() < waitEnd) {
                await wait(15);
            }
        }
        await wait(20);
    }

    check(sawLastTrick, '对局中正确记录并推送上一墩 (lastTrick)');
    check(Array.isArray(gameOverResults) && gameOverResults.length === 4, '1真人+3AI 完整打完并正常结算');

    // Verify bots are NOT written into users table or match_history
    const botHistRows = await appInstance.db.all("SELECT * FROM match_history WHERE username LIKE 'bot_%'");
    check(botHistRows.length === 0, 'AI 机器人战绩不污染数据库 match_history');

    // Verify leaving a room with only bots left cleans up the room immediately
    humanSocket.emit('leaveRoom', roomId);
    await wait(150);
    check(!appInstance.rooms[roomId], '最后一个真人离开后含 AI 的房间自动回收');

    humanSocket.disconnect();
}

async function testPrivatePasswordKickAndAutoPlay() {
    log('\n=== 测试6: 私密密码房、房主踢人、自定义规则、超时托管与新牌/收墩事件 ===', 'blue');

    const { token: hostToken } = await registerAndLogin('priv_host', 'password123');
    const { token: guestToken } = await registerAndLogin('priv_guest', 'password123');
    const hostSocket = await createTestClient(hostToken);
    const guestSocket = await createTestClient(guestToken);

    let lobbyRooms = [];
    guestSocket.on('roomList', (list) => { lobbyRooms = list; });

    // Create private + password-protected room with custom rules (50 pts, ♦J -10, casual AI)
    const createdP = waitForEvent(hostSocket, 'roomCreated');
    hostSocket.emit('createRoom', {
        name: 'VIP Secret Table',
        password: 'secret42',
        isPrivate: true,
        targetScore: 50,
        jackOfDiamonds: true,
        aiDifficulty: 'casual'
    });
    const roomId = await createdP;
    await wait(100);

    check(!lobbyRooms.some(r => r.id === roomId), '私密房不在公开大厅列表中展示');

    const hostJoinP = waitForEvent(hostSocket, 'roomState');
    hostSocket.emit('joinRoom', roomId);
    const hostRoomState = await hostJoinP;
    check(
        hostRoomState.hasPassword === true &&
        hostRoomState.rules.targetScore === 50 &&
        hostRoomState.rules.jackOfDiamonds === true &&
        hostRoomState.rules.aiDifficulty === 'casual',
        '自定义规则（50分 / ♦J-10 / 休闲AI）与密码属性生效'
    );

    // Guest tries joining without password -> passwordRequired
    const pwdReqP = waitForEvent(guestSocket, 'passwordRequired');
    guestSocket.emit('joinRoom', roomId);
    const pwdReq = await pwdReqP;
    check(pwdReq && pwdReq.roomId === roomId, '无密码进入密码房触发 passwordRequired');

    // Guest tries wrong password -> error
    const wrongPwdP = waitForEvent(guestSocket, 'error');
    guestSocket.emit('joinRoom', { roomId, password: 'wrong' });
    const wrongPwdErr = await wrongPwdP;
    check(wrongPwdErr.includes('Incorrect room password'), '错误密码被拒绝');

    // Guest joins with correct password
    const guestJoinP = waitForEvent(guestSocket, 'roomState');
    guestSocket.emit('joinRoom', { roomId, password: 'secret42' });
    await guestJoinP;
    check(true, '输入正确密码成功加入私密房');

    // Host kicks guest
    const kickedP = waitForEvent(guestSocket, 'kicked');
    hostSocket.emit('kickPlayer', { roomId, username: 'priv_guest' });
    const kickedInfo = await kickedP;
    check(kickedInfo && kickedInfo.roomName === 'VIP Secret Table', '房主踢人成功并通知被踢玩家返回大厅');

    // Fill with 3 AI bots and test timeout auto-play + passedCardsReceived + trickResolved
    let sawPassedCardsReceived = false;
    let sawTrickResolved = false;
    let sawAutoPlayNotice = false;
    let latestState = null;

    hostSocket.on('passedCardsReceived', (cards) => {
        if (Array.isArray(cards) && cards.length === 3) sawPassedCardsReceived = true;
    });
    hostSocket.on('trickResolved', (evt) => {
        if (evt && typeof evt.winnerId === 'number') sawTrickResolved = true;
    });
    hostSocket.on('autoPlayNotice', (evt) => {
        if (evt && evt.username === 'priv_host' && evt.enabled) sawAutoPlayNotice = true;
    });
    hostSocket.on('gameState', (gs) => { latestState = gs; });

    hostSocket.emit('fillBots', roomId);

    // Do NOT manually pass or play — let timeout auto-play take over and drive ticks automatically!
    const autoDeadline = Date.now() + 8000;
    while (Date.now() < autoDeadline) {
        if (sawPassedCardsReceived && sawTrickResolved && latestState?.tricksPlayed >= 2) break;
        await wait(30);
    }

    check(sawPassedCardsReceived, '传牌完成后服务端推送 passedCardsReceived（用于 NEW 标记）');
    check(sawTrickResolved, '每墩结束推送 trickResolved（用于收墩飞牌与吃分飘字）');
    check(sawAutoPlayNotice || latestState?.players?.some(p => p && p.username === 'priv_host' && p.isAutoPlay), '真人超时后自动切换 AI 托管代打');

    // Resume manual control
    hostSocket.emit('toggleAutoPlay', false);
    await wait(80);
    const resumedMe = latestState?.players?.find(p => p && p.username === 'priv_host');
    check(resumedMe && resumedMe.isAutoPlay === false, '手动取消托管恢复控制成功');

    // Pause game: timers and AI must freeze, and playCard must be rejected while paused
    const pauseEvtP = waitForEvent(hostSocket, 'pauseChanged');
    hostSocket.emit('togglePause');
    const pauseEvt = await pauseEvtP;
    check(pauseEvt && pauseEvt.paused === true && pauseEvt.by === 'priv_host', '对局中暂停游戏成功并广播 pauseChanged');

    await wait(40);
    const pausedTrickCount = latestState?.tricksPlayed ?? 0;
    const pausedTrickLen = latestState?.currentTrick?.length ?? 0;
    check(latestState?.paused === true, '暂停状态已同步至 gameState');

    const pausedPlayErrP = waitForEvent(hostSocket, 'error');
    hostSocket.emit('playCard', { suit: 'C', rank: '2' });
    const pausedPlayErr = await pausedPlayErrP;
    check(pausedPlayErr.includes('Game is paused'), '暂停期间出牌被服务端拒绝');

    // Wait longer than turnTimeoutMs (250ms) and verify nothing advances while paused
    await wait(380);
    check(
        latestState?.paused === true &&
        (latestState?.tricksPlayed ?? 0) === pausedTrickCount &&
        (latestState?.currentTrick?.length ?? 0) === pausedTrickLen,
        '暂停期间回合倒计时与 AI 出牌完全冻结'
    );

    // Resume game and verify play continues smoothly
    const resumeEvtP = waitForEvent(hostSocket, 'pauseChanged');
    hostSocket.emit('togglePause');
    const resumeEvt = await resumeEvtP;
    check(resumeEvt && resumeEvt.paused === false, '恢复游戏成功并解除暂停状态');

    const progressDeadline = Date.now() + 2000;
    let progressed = false;
    while (Date.now() < progressDeadline) {
        if (
            latestState?.paused === false &&
            ((latestState?.tricksPlayed ?? 0) > pausedTrickCount || (latestState?.currentTrick?.length ?? 0) !== pausedTrickLen)
        ) {
            progressed = true;
            break;
        }
        await wait(25);
    }
    check(progressed, '恢复游戏后计时器与对局流程正常继续');

    // Test Phase 1 social features: throwItem prop + sendDanmaku top chat
    const mySeatIdx = latestState?.players?.findIndex(p => p && p.username === 'priv_host') ?? 0;
    const targetBotSeat = (mySeatIdx + 1) % 4;
    const thrownP = waitForEvent(hostSocket, 'itemThrown');
    hostSocket.emit('throwItem', { targetSeat: targetBotSeat, item: 'tomato' });
    const thrownEvt = await thrownP;
    check(
        thrownEvt && thrownEvt.fromSeat === mySeatIdx && thrownEvt.targetSeat === targetBotSeat && thrownEvt.item === 'tomato',
        '点击头像扔互动道具 (throwItem) 正常校验并广播'
    );

    const danmakuP = waitForEvent(hostSocket, 'danmaku');
    hostSocket.emit('sendDanmaku', '  精准喂猪！  ');
    const danmakuEvt = await danmakuP;
    check(
        danmakuEvt && danmakuEvt.sender === 'priv_host' && danmakuEvt.text === '精准喂猪！' && danmakuEvt.isSpectator === false,
        '顶部轻弹幕 (sendDanmaku) 正常清洗并广播'
    );

    hostSocket.emit('leaveRoom', roomId);
    await wait(100);
    hostSocket.disconnect();
    guestSocket.disconnect();
}

async function testPhase2EloRivalryReviewAndReadyNext() {
    log('\n=== 测试7: Phase 2 ELO 天梯、恩怨录 API、AI 评棋、战报摘要与一键准备下一局 ===', 'blue');

    // Verify /api/leaderboard returns ELO & tier, and /api/rivalries returns structured lists
    const lbResp = await fetch(`${serverUrl}/api/leaderboard?sort=elo`);
    const lbData = await lbResp.json();
    check(
        lbResp.status === 200 &&
        Array.isArray(lbData.leaderboard) &&
        lbData.leaderboard.length > 0 &&
        typeof lbData.leaderboard[0].elo === 'number' &&
        Boolean(lbData.leaderboard[0].tier?.id),
        '排行榜 /api/leaderboard 返回 ELO 天梯分、段位与外观数据'
    );

    const rivResp = await fetch(`${serverUrl}/api/rivalries`);
    const rivData = await rivResp.json();
    check(
        rivResp.status === 200 &&
        Array.isArray(rivData.nemeses) &&
        Array.isArray(rivData.feeders) &&
        Array.isArray(rivData.moonBlockers) &&
        Array.isArray(rivData.moonShooters),
        '恩怨录接口 /api/rivalries 正常返回宿敌/喂猪/断月/射月榜'
    );

    // Verify 4-human match from test 4 updated ELO away from 1200, while solo-vs-AI user stayed at 1200
    const matchProfiles = await Promise.all(
        ['p1_match', 'p2_match', 'p3_match', 'p4_match'].map(u => fetch(`${serverUrl}/api/profile/${u}`).then(r => r.json()))
    );
    const p1Data = matchProfiles[0];
    const anyEloMoved = matchProfiles.some(d => typeof d?.user?.elo === 'number' && d.user.elo !== 1200);
    const soloResp = await fetch(`${serverUrl}/api/profile/solo_human_vs_ai`);
    const soloData = await soloResp.json();
    check(
        anyEloMoved &&
        Boolean(p1Data?.user?.cosmetics?.cardBack),
        '4真人对局正常更新 ELO 天梯分并解锁外观字段'
    );
    check(
        soloResp.status === 200 && soloData.user.elo === 1200,
        '单人打 AI 对局严格不计入 ELO（防刷分机制生效）'
    );

    // Verify rivalry_stats populated from 4-human match
    const rivCountRow = await appInstance.db.get('SELECT COUNT(*) AS cnt FROM rivalry_stats');
    check((rivCountRow?.cnt || 0) >= 6, '真人局结束后 rivalry_stats 恩怨关系入库');

    // Run a 2-human + 2-AI quick match to test roundReview, matchSummary, and readyNextGame instant restart
    const { token: tA } = await registerAndLogin('p2_alpha', 'password123');
    const { token: tB } = await registerAndLogin('p2_beta', 'password123');
    const sockA = await createTestClient(tA);
    const sockB = await createTestClient(tB);

    let sawRoundReview = false;
    let sawMatchSummary = null;
    let latestState = null;
    const hands = { p2_alpha: [], p2_beta: [] };
    const seatByUser = {};

    sockA.on('yourHand', h => { hands.p2_alpha = h; });
    sockB.on('yourHand', h => { hands.p2_beta = h; });
    sockA.on('roundReview', rev => { if (rev && rev.round >= 1) sawRoundReview = true; });
    sockA.on('matchSummary', sum => { sawMatchSummary = sum; });
    sockA.on('gameState', gs => {
        latestState = gs;
        gs.players.forEach(p => { if (p) seatByUser[p.username] = p.id; });
    });

    const createdP = waitForEvent(sockA, 'roomCreated');
    sockA.emit('createRoom', { name: 'Phase2 Arena', targetScore: 50 });
    const roomId = await createdP;

    const jA = waitForEvent(sockA, 'roomState');
    sockA.emit('joinRoom', roomId);
    await jA;

    const jB = waitForEvent(sockB, 'roomState');
    sockB.emit('joinRoom', roomId);
    await jB;

    sockA.emit('fillBots', roomId);

    const passDeadline = Date.now() + 5000;
    while (Date.now() < passDeadline) {
        if (latestState?.gamePhase === 'passing' && hands.p2_alpha.length === 13 && hands.p2_beta.length === 13) break;
        await wait(25);
    }
    sockA.emit('passCards', hands.p2_alpha.slice(0, 3));
    sockB.emit('passCards', hands.p2_beta.slice(0, 3));

    const playDeadline = Date.now() + 5000;
    while (Date.now() < playDeadline) {
        if (latestState?.gamePhase === 'playing') break;
        await wait(25);
    }

    // Push scores to 42 so round 1 ends the 50-pt match
    const liveRoom = appInstance.rooms[roomId];
    liveRoom.players.forEach(p => { p.score = 42; });

    sockA.on('shootTheMoonOption', () => sockA.emit('chooseMoonOption', 'add'));
    sockB.on('shootTheMoonOption', () => sockB.emit('chooseMoonOption', 'add'));

    const finishDeadline = Date.now() + 15000;
    while (!sawMatchSummary && Date.now() < finishDeadline) {
        if (latestState?.gamePhase === 'playing' && latestState.currentTrick.length < 4) {
            for (const [uname, sock] of [['p2_alpha', sockA], ['p2_beta', sockB]]) {
                if (latestState.currentTurn === seatByUser[uname] && hands[uname].length > 0) {
                    const card = hands[uname].find(c => validatePlayCard({
                        hand: hands[uname],
                        card: c,
                        currentTrick: latestState.currentTrick,
                        heartsBroken: latestState.heartsBroken,
                        tricksPlayed: latestState.tricksPlayed
                    }).ok);
                    if (card) {
                        const prevLen = hands[uname].length;
                        sock.emit('playCard', card);
                        const wEnd = Date.now() + 400;
                        while (hands[uname].length === prevLen && Date.now() < wEnd) await wait(15);
                    }
                }
            }
        }
        await wait(20);
    }

    check(sawRoundReview, '回合结束服务端生成并广播 AI 毒舌评棋 (roundReview)');
    check(
        Boolean(sawMatchSummary) &&
        sawMatchSummary.eloApplied === true &&
        Array.isArray(sawMatchSummary.results) &&
        sawMatchSummary.results.every(r => Boolean(r.title?.zh)),
        '结算推送 matchSummary（含称号、名场面与 2+真人 ELO 变化）'
    );

    // Test readyNextGame instant restart (should fire gameStarting far sooner than 5000ms gameOverRestartDelayMs)
    const restartStart = Date.now();
    const startingP = waitForEvent(sockA, 'gameStarting', 2500);
    const readyUpdateP = waitForEvent(sockA, 'readyNextUpdate', 2000);
    sockA.emit('readyNextGame');
    const readyUpd = await readyUpdateP;
    check(readyUpd && readyUpd.humanReady === 1 && readyUpd.totalHumans === 2, '单人点击准备下一局广播 readyNextUpdate (1/2)');
    sockB.emit('readyNextGame');
    await startingP;
    const elapsedMs = Date.now() - restartStart;
    check(elapsedMs < 1800, `全员点击准备后跳过 5s 冷却瞬间开下一局 (${elapsedMs}ms)`);

    sockA.emit('leaveRoom', roomId);
    sockB.emit('leaveRoom', roomId);
    await wait(100);
    sockA.disconnect();
    sockB.disconnect();
}

async function testPhase3VariantsAndTeamMode() {
    log('\n=== 测试8: Phase 3 混沌事件、明牌加倍、秘密悬赏、满百减半与 2v2 组队换座 ===', 'blue');

    const { token: tok1 } = await registerAndLogin('p3_host', 'password123');
    const { token: tok2 } = await registerAndLogin('p3_mate', 'password123');
    const s1 = await createTestClient(tok1);
    const s2 = await createTestClient(tok2);

    let latestState = null;
    let sawChaos = null;
    let sawBountyOptions = null;
    let sawBountyChosen = null;
    let sawDoublePrompt = null;
    let sawScoreReset = null;
    let sawBountyResults = null;
    const hands = { p3_host: [], p3_mate: [] };
    const seats = {};

    s1.on('chaosEvent', e => { sawChaos = e; });
    s1.on('bountyOptions', b => { sawBountyOptions = b; });
    s1.on('bountyChosen', b => { sawBountyChosen = b; });
    s1.on('bountyResults', r => { sawBountyResults = r; });
    s1.on('doublePrompt', d => { sawDoublePrompt = d; });
    s2.on('doublePrompt', d => { if (!sawDoublePrompt) sawDoublePrompt = d; });
    s1.on('scoreReset', r => { sawScoreReset = r; });
    s1.on('yourHand', h => { hands.p3_host = h; });
    s2.on('yourHand', h => { hands.p3_mate = h; });
    s1.on('gameState', gs => {
        latestState = gs;
        gs.players.forEach(p => { if (p) seats[p.username] = p.id; });
    });

    const createdP = waitForEvent(s1, 'roomCreated');
    s1.emit('createRoom', {
        name: 'Phase3 Party Table',
        targetScore: 50,
        jackOfDiamonds: true,
        exactReset: true,
        allowDouble: true,
        secretBounty: true,
        chaosMode: true,
        teamMode: true
    });
    const roomId = await createdP;

    const r1P = waitForEvent(s1, 'roomState');
    s1.emit('joinRoom', roomId);
    const r1State = await r1P;
    check(
        r1State.rules.exactReset &&
        r1State.rules.allowDouble &&
        r1State.rules.secretBounty &&
        r1State.rules.chaosMode &&
        r1State.rules.teamMode,
        'Phase 3 五项进阶规则选项完整保存并同步'
    );

    const r2P = waitForEvent(s2, 'roomState');
    s2.emit('joinRoom', roomId);
    await r2P;
    await wait(50);

    // Test waiting-room swapSeat so p3_host & p3_mate sit on seats 0 and 2 (Blue Team!)
    const beforeSwap = appInstance.rooms[roomId].getRoomState();
    const s1Idx = beforeSwap.players.findIndex(p => p && p.username === 'p3_host');
    if (s1Idx !== 0) {
        s1.emit('swapSeat', 0);
        const dl = Date.now() + 2000;
        while (appInstance.rooms[roomId].players[0]?.username !== 'p3_host' && Date.now() < dl) {
            await wait(15);
        }
    }
    const curState = appInstance.rooms[roomId].getRoomState();
    const s2Idx = curState.players.findIndex(p => p && p.username === 'p3_mate');
    if (s2Idx !== 2) {
        s2.emit('swapSeat', 2);
        const dl2 = Date.now() + 2000;
        while (appInstance.rooms[roomId].players[2]?.username !== 'p3_mate' && Date.now() < dl2) {
            await wait(15);
        }
    }
    const afterSwap = appInstance.rooms[roomId].getRoomState();
    check(
        afterSwap.players[0]?.username === 'p3_host' && afterSwap.players[2]?.username === 'p3_mate',
        '2v2 等待室自由换座 (swapSeat) 组蓝队成功'
    );

    // Force blindPass chaos event on round 1 so pass skips automatically into doubling + bounty!
    appInstance.rooms[roomId]._forcedChaosEventId = 'blindPass';
    s1.emit('fillBots', roomId);

    // Wait for chaosEvent + bountyOptions + play start
    const readyDeadline = Date.now() + 6000;
    while (Date.now() < readyDeadline) {
        if (sawChaos && sawBountyOptions && latestState?.gamePhase === 'doubling') {
            if (sawDoublePrompt) {
                s1.emit('declareDouble', { card: sawDoublePrompt.card, double: true });
                s2.emit('declareDouble', { card: sawDoublePrompt.card, double: true });
            }
        }
        if (sawChaos && sawBountyOptions && latestState?.gamePhase === 'playing') break;
        await wait(25);
    }

    check(sawChaos && sawChaos.id === 'blindPass', '混沌模式自动抽取并广播 blindPass 事件跳过手动传牌');
    check(sawBountyOptions && sawBountyOptions.choices.length === 2, '秘密悬赏向真人推送 2 选 1 回合任务');

    // Pick first bounty option
    s1.emit('chooseBounty', sawBountyOptions.choices[0].id);
    await wait(60);
    check(Boolean(sawBountyChosen && sawBountyChosen.id === sawBountyOptions.choices[0].id), '选择秘密悬赏成功并回执确认');
    check(Boolean(latestState?.teamScores && Array.isArray(latestState.teamScores.totals)), '2v2 模式实时推送两队合计得分 (teamScores)');

    // Let auto-play finish the round cleanly and verify bountyResults
    s1.emit('toggleAutoPlay', true);
    s2.emit('toggleAutoPlay', true);

    const roundEndDeadline = Date.now() + 12000;
    while (!sawBountyResults && Date.now() < roundEndDeadline) {
        await wait(30);
    }
    check(Boolean(sawBountyResults && sawBountyResults.results.length === 4), '回合结束自动结算秘密悬赏并广播 bountyResults');

    // Verify exactReset logic in a dedicated solo room where score hits targetScore (50) exactly
    if (appInstance.rooms[roomId]) {
        s1.emit('leaveRoom', roomId);
        s2.emit('leaveRoom', roomId);
        await wait(80);
    }

    const createdExactP = waitForEvent(s1, 'roomCreated');
    s1.emit('createRoom', { name: 'Exact50 Arena', targetScore: 50, exactReset: true });
    const exactRoomId = await createdExactP;
    const jExactP = waitForEvent(s1, 'roomState');
    s1.emit('joinRoom', exactRoomId);
    await jExactP;

    let resetEvt = null;
    s1.once('scoreReset', e => { resetEvt = e; });
    const exactRoom = appInstance.rooms[exactRoomId];
    exactRoom.addBot();
    exactRoom.addBot();
    exactRoom.addBot();
    exactRoom.status = 'playing';
    exactRoom.gamePhase = 'playing';

    const humanSeat = exactRoom.findSeatIndexByUsername('p3_host');
    exactRoom.players.forEach((p, idx) => {
        p.score = idx === humanSeat ? 50 : 0; // Human lands on EXACT 50 after taking 0 pts on trick 13
        p.roundScore = 0;
        p.penaltyPoints = 0;
        p.hand = [{ suit: 'C', rank: idx === humanSeat ? 'A' : String(idx + 3), value: idx === humanSeat ? 12 : idx + 1 }];
    });
    exactRoom.tricksPlayed = 12;
    exactRoom.currentTrick = [];
    exactRoom.currentTurn = humanSeat;

    // Human plays last card directly; 3 bots automatically follow and trigger endRound -> exactReset!
    s1.emit('playCard', { suit: 'C', rank: 'A', value: 12 });
    const resetDeadline = Date.now() + 4000;
    while (!resetEvt && Date.now() < resetDeadline) {
        await wait(25);
    }
    check(Boolean(resetEvt && resetEvt.newScore === 25), '满百减半 (exactReset) 刚好命中封顶分 50 时触发回血减半至 25 分');

    s1.emit('leaveRoom', exactRoomId);
    await wait(80);
    s1.disconnect();
    s2.disconnect();
}

async function testPolishCacheBustWardrobeRulesAndSync() {
    log('\n=== 测试9: 静态资源自动清缓存、互动衣柜 API、等待室热改规则与切回前台同步 ===', 'blue');

    // 1. Automatic cache busting on GET / and version in /api/health
    const healthResp = await fetch(`${serverUrl}/api/health`);
    const healthData = await healthResp.json();
    check(
        healthResp.status === 200 && typeof healthData.version === 'string' && healthData.version.length >= 6,
        `/api/health 返回资源指纹版本号 (${healthData.version})`
    );

    const indexResp = await fetch(`${serverUrl}/`);
    const indexHtml = await indexResp.text();
    const cacheHeader = indexResp.headers.get('cache-control') || '';
    check(
        indexResp.status === 200 &&
        cacheHeader.includes('no-cache') &&
        indexHtml.includes(`style.css?v=${healthData.version}`) &&
        indexHtml.includes(`wardrobe.js?v=${healthData.version}`) &&
        indexHtml.includes(`script.js?v=${healthData.version}`),
        '首页 HTML 返回 no-cache 响应头并自动注入 ?v= 资源版本参数'
    );

    // 2. Interactive cosmetics wardrobe API (unlock validation + persistence)
    const { token: wToken } = await registerAndLogin('wardrobe_tester', 'password123');
    // Grant enough wins in DB to unlock crimson_royal & emerald (not starlight_gold)
    await appInstance.db.run('UPDATE users SET wins = 6 WHERE username = ?', ['wardrobe_tester']);

    const lockedResp = await fetch(`${serverUrl}/api/updateCosmetics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${wToken}` },
        body: JSON.stringify({ cardBack: 'starlight_gold' })
    });
    check(lockedResp.status === 403, '衣柜接口拒绝装备尚未解锁的稀有皮肤 (403)');

    const equipResp = await fetch(`${serverUrl}/api/updateCosmetics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${wToken}` },
        body: JSON.stringify({ cardBack: 'classic', avatarFrame: 'emerald' })
    });
    const equipData = await equipResp.json();
    check(
        equipResp.status === 200 &&
        equipData.success === true &&
        equipData.cosmetics?.cardBack === 'classic' &&
        equipData.cosmetics?.avatarFrame === 'emerald',
        '衣柜接口允许在已解锁皮肤之间自由切换佩戴'
    );

    const profResp = await fetch(`${serverUrl}/api/profile/wardrobe_tester`);
    const profData = await profResp.json();
    check(
        profResp.status === 200 &&
        profData.user?.cosmetics?.cardBack === 'classic' &&
        profData.user?.cosmetics?.avatarFrame === 'emerald' &&
        Array.isArray(profData.user?.cosmetics?.unlockedCardBacks) &&
        profData.user.cosmetics.unlockedCardBacks.includes('crimson_royal'),
        '个人资料持久化返回已装备外观与完整已解锁列表'
    );

    // 3. Waiting-room updateRules (host succeeds, non-host rejected) + syncRoomState
    const { token: gToken } = await registerAndLogin('rules_guest', 'password123');
    const hostSock = await createTestClient(wToken);
    const guestSock = await createTestClient(gToken);

    const createdP = waitForEvent(hostSock, 'roomCreated');
    hostSock.emit('createRoom', { name: 'Live Rules Table', targetScore: 100 });
    const roomId = await createdP;

    const jHostP = waitForEvent(hostSock, 'roomState');
    hostSock.emit('joinRoom', roomId);
    await jHostP;

    const jGuestP = waitForEvent(guestSock, 'roomState');
    guestSock.emit('joinRoom', roomId);
    await jGuestP;

    // Non-host updateRules must fail
    const nonHostErrP = waitForEvent(guestSock, 'error');
    guestSock.emit('updateRules', { roomId, rules: { targetScore: 50, teamMode: true } });
    const nonHostErr = await nonHostErrP;
    check(nonHostErr.includes('Only host'), '非房主尝试等待室改规则被服务端拒绝');

    // Host updateRules must succeed & broadcast rulesUpdated
    const rulesUpdP = waitForEvent(guestSock, 'rulesUpdated');
    hostSock.emit('updateRules', {
        roomId,
        rules: { targetScore: 50, teamMode: true, chaosMode: true, exactReset: true }
    });
    const rulesUpd = await rulesUpdP;
    check(
        rulesUpd &&
        rulesUpd.by === 'wardrobe_tester' &&
        rulesUpd.rules.targetScore === 50 &&
        rulesUpd.rules.teamMode === true &&
        rulesUpd.rules.chaosMode === true,
        '房主等待室热改规则成功并实时广播 rulesUpdated'
    );

    // Fill bots to start game, then verify syncRoomState pushes roomState + gameState + yourHand
    let startedState = null;
    hostSock.on('gameState', gs => { startedState = gs; });
    hostSock.emit('fillBots', roomId);
    const startDeadline = Date.now() + 5000;
    while (!startedState && Date.now() < startDeadline) {
        await wait(25);
    }

    const syncRoomP = waitForEvent(hostSock, 'roomState');
    const syncGameP = waitForEvent(hostSock, 'gameState');
    const syncHandP = waitForEvent(hostSock, 'yourHand');
    hostSock.emit('syncRoomState', roomId);
    const [syncedRoom, syncedGame, syncedHand] = await Promise.all([syncRoomP, syncGameP, syncHandP]);
    check(
        Boolean(syncedRoom?.id === roomId && syncedGame?.gamePhase && Array.isArray(syncedHand) && syncedHand.length > 0),
        '切回前台触发 syncRoomState 立即补推完整 roomState、gameState 与手牌'
    );

    hostSock.emit('leaveRoom', roomId);
    guestSock.emit('leaveRoom', roomId);
    await wait(80);
    hostSock.disconnect();
    guestSock.disconnect();
}

async function testPartyFlagsSeriesSpectatorPwaAndRadar() {
    log('\n=== 测试10: 赛前立Flag、BO3杯赛总冠军、PWA、观战猜♠Q、周/月榜与牌风雷达、1轮闪电战 ===', 'blue');

    // 1. PWA Manifest, Service Worker, Icons & HTML meta
    const [manifestRes, swRes, icon192Res, indexRes] = await Promise.all([
        fetch(`${serverUrl}/manifest.json`),
        fetch(`${serverUrl}/sw.js`),
        fetch(`${serverUrl}/icons/icon-192.png`),
        fetch(`${serverUrl}/`)
    ]);
    const manifestJson = await manifestRes.json();
    const indexHtml = await indexRes.text();
    check(
        manifestRes.status === 200 &&
        manifestJson.display === 'standalone' &&
        Array.isArray(manifestJson.icons) &&
        manifestJson.icons.length >= 2,
        'PWA manifest.json 返回 standalone 配置与多尺寸图标'
    );
    check(
        swRes.status === 200 &&
        (swRes.headers.get('cache-control') || '').includes('no-cache') &&
        icon192Res.status === 200 &&
        indexHtml.includes('rel="manifest"'),
        'PWA sw.js (no-cache)、icon-192.png 与首页 manifest 标签均就绪'
    );

    // 2. Period Leaderboard (week / month) & 5-Axis Playstyle Radar in Profile
    const [weekRes, monthRes, radarProfRes] = await Promise.all([
        fetch(`${serverUrl}/api/leaderboard?sort=elo&period=week`),
        fetch(`${serverUrl}/api/leaderboard?sort=elo&period=month`),
        fetch(`${serverUrl}/api/profile/p1_match`)
    ]);
    const weekData = await weekRes.json();
    const monthData = await monthRes.json();
    const radarProfData = await radarProfRes.json();
    check(
        weekRes.status === 200 &&
        weekData.period === 'week' &&
        Array.isArray(weekData.leaderboard) &&
        weekData.leaderboard.length > 0 &&
        monthRes.status === 200 &&
        monthData.period === 'month',
        '排行榜支持按本周 (week) / 本月 (month) 实时聚合战绩'
    );
    check(
        radarProfRes.status === 200 &&
        Boolean(radarProfData.user?.playstyle?.axes) &&
        typeof radarProfData.user.playstyle.axes.safety === 'number' &&
        typeof radarProfData.user.playstyle.axes.snipe === 'number' &&
        Boolean(radarProfData.user?.playstyle?.persona?.zh),
        '个人资料接口返回五维牌风雷达图数值与专属人设标签'
    );

    // 3. 1-Round Blitz + BO3 Series + Pre-Round Flag + Spectator ♠Q Betting end-to-end
    const { token: hostTok } = await registerAndLogin('cup_host', 'password123');
    const { token: specTok } = await registerAndLogin('cup_spectator', 'password123');
    const hostSock = await createTestClient(hostTok);
    const specSock = await createTestClient(specTok);

    const createdP = waitForEvent(hostSock, 'roomCreated');
    hostSock.emit('createRoom', {
        name: 'Nightly BO3 Blitz Cup',
        targetScore: 1,
        seriesLength: 3
    });
    const roomId = await createdP;

    const jHostP = waitForEvent(hostSock, 'roomState');
    hostSock.emit('joinRoom', roomId);
    const joinedState = await jHostP;
    check(
        joinedState.rules.targetScore === 1 && joinedState.rules.seriesLength === 3,
        '房间正确创建为 ⚡ 1轮闪电战 + BO3 锦标赛模式'
    );

    let latestState = null;
    let sawFlagDeclared = null;
    let sawFlagResults = null;
    let sawSpecGuessAck = null;
    let sawSpecGuessResolved = null;
    const summaries = [];

    hostSock.on('gameState', gs => { latestState = gs; });
    hostSock.on('flagDeclared', e => { sawFlagDeclared = e; });
    hostSock.on('flagResults', r => { sawFlagResults = r; });
    specSock.on('spectatorGuessAck', a => { sawSpecGuessAck = a; });
    specSock.on('spectatorGuessResolved', r => { sawSpecGuessResolved = r; });
    hostSock.on('matchSummary', s => { summaries.push(s); });

    // Fill 3 AI bots -> game 1/3 auto-starts!
    hostSock.emit('fillBots', roomId);
    const playWaitStart = Date.now() + 5000;
    while ((!latestState || latestState.gamePhase === 'waiting') && Date.now() < playWaitStart) {
        await wait(25);
    }

    // Spectator joins active game and places ♠Q bet!
    const specJoinP = waitForEvent(specSock, 'gameState');
    specSock.emit('joinRoom', roomId);
    await specJoinP;

    specSock.emit('spectatorGuessQs', { roomId, targetSeat: 0 });
    const ackDeadline = Date.now() + 2000;
    while (!sawSpecGuessAck && Date.now() < ackDeadline) await wait(20);
    check(Boolean(sawSpecGuessAck && sawSpecGuessAck.targetSeat === 0), '观战玩家成功下注竞猜本轮谁吃 ♠Q');

    // Wait for passing -> playing phase, then host declares Flag + enables auto-play to zip through Game 1/3!
    const playPhaseDeadline = Date.now() + 5000;
    while (latestState?.gamePhase !== 'playing' && Date.now() < playPhaseDeadline) {
        if (latestState?.gamePhase === 'passing') {
            hostSock.emit('toggleAutoPlay', true);
        }
        await wait(25);
    }
    hostSock.emit('declareFlag', 'dodgeQs');
    hostSock.emit('toggleAutoPlay', true);

    const g1Deadline = Date.now() + 10000;
    while (summaries.length < 1 && Date.now() < g1Deadline) {
        await wait(30);
    }

    check(Boolean(sawFlagDeclared && sawFlagDeclared.flagId === 'dodgeQs'), '赛前立 Flag (declareFlag) 成功广播');
    check(Boolean(sawFlagResults && sawFlagResults.results.length === 1), '回合结束自动判定神预言/光速打脸 (flagResults)');
    check(Boolean(sawSpecGuessResolved && typeof sawSpecGuessResolved.victimSeat === 'number'), '♠Q 落袋时实时结算观战竞猜 (spectatorGuessResolved)');
    check(
        summaries.length >= 1 &&
        summaries[0].series &&
        summaries[0].series.gamesCompleted === 1 &&
        summaries[0].series.length === 3 &&
        summaries[0].series.isComplete === false,
        '⚡ 1轮闪电战打完 1 轮即结算，BO3 杯赛进度推进至 1/3'
    );

    // Finish Games 2/3 and 3/3 via readyNextGame + auto-play to verify Nightly Cup Champion!
    for (let g = 2; g <= 3; g++) {
        hostSock.emit('readyNextGame');
        const nextDeadline = Date.now() + 10000;
        let autoSent = false;
        while (summaries.length < g && Date.now() < nextDeadline) {
            if (!autoSent && latestState && (latestState.gamePhase === 'passing' || latestState.gamePhase === 'playing')) {
                hostSock.emit('toggleAutoPlay', true);
                autoSent = true;
            }
            await wait(30);
        }
    }

    const finale = summaries[2];
    check(
        Boolean(finale?.series) &&
        finale.series.gamesCompleted === 3 &&
        finale.series.isComplete === true &&
        Boolean(finale.series.champion?.username) &&
        Boolean(finale.series.awards),
        'BO3 锦标赛打满 3 局自动诞生今晚聚会总冠军与系列赛荣誉奖项'
    );

    hostSock.emit('leaveRoom', roomId);
    specSock.emit('leaveRoom', roomId);
    await wait(80);
    hostSock.disconnect();
    specSock.disconnect();
}

// ============================================================================
// 测试 11: 7款玩法牌友俱乐部 (拱猪/估墩/黑桃王/锄大地/斗地主3P/吹牛牌 + 规则百科)
// ============================================================================
async function testMultiGameParlorAllSixModes() {
    log('\n[测试 11] 多玩法牌友俱乐部 (6款新玩法完整端到端 + 规则百科)...', 'yellow');

    // 1. Verify rulesGuide.js, multiGame.js, and index.html cache-busting tags
    const [rulesRes, multiRes, htmlRes] = await Promise.all([
        fetch(`${serverUrl}/rulesGuide.js`),
        fetch(`${serverUrl}/multiGame.js`),
        fetch(`${serverUrl}/`)
    ]);
    const html = await htmlRes.text();
    check(
        rulesRes.status === 200 &&
        multiRes.status === 200 &&
        html.includes('rulesGuide.js?v=') &&
        html.includes('multiGame.js?v='),
        'rulesGuide.js 与 multiGame.js 均成功提供服务并自动挂载 ?v= 防缓存指纹'
    );

    const { token } = await registerAndLogin('parlor_host', 'password123');
    const sock = await createTestClient(token);

    const modes = [
        { gameType: 'gongzhu', targetScore: 1, expectedSeats: 4, label: '🐷 拱猪 (Gong Zhu)' },
        { gameType: 'ohhell', targetScore: 3, expectedSeats: 4, label: '🎯 估墩 (Oh Hell)' },
        { gameType: 'spades', targetScore: 1, expectedSeats: 4, label: '♠ 黑桃王 2v2 (Spades)' },
        { gameType: 'bigtwo', targetScore: 1, expectedSeats: 4, label: '🃏 锄大地 (Big Two)' },
        { gameType: 'doudizhu', targetScore: 1, expectedSeats: 3, label: '👑 斗地主 3人局 (Dou Dizhu)' },
        { gameType: 'cheat', targetScore: 1, expectedSeats: 4, label: '🤥 吹牛牌 (Cheat)' }
    ];

    for (const m of modes) {
        let latestState = null;
        let sawSummary = null;
        let sawGameOver = null;
        let sawHint = null;
        let sawHandLen = 0;

        const onState = gs => { latestState = gs; };
        const onSummary = s => { sawSummary = s; };
        const onOver = r => { sawGameOver = r; };
        const onHint = h => { sawHint = h; };
        const onHand = hand => { if (Array.isArray(hand) && hand.length > sawHandLen) sawHandLen = hand.length; };

        sock.on('gameState', onState);
        sock.on('matchSummary', onSummary);
        sock.on('gameOver', onOver);
        sock.on('modeHint', onHint);
        sock.on('yourHand', onHand);

        const createdP = waitForEvent(sock, 'roomCreated');
        sock.emit('createRoom', {
            name: `Test ${m.gameType}`,
            gameType: m.gameType,
            targetScore: m.targetScore,
            isPrivate: true
        });
        const roomId = await createdP;

        const joinP = waitForEvent(sock, 'roomState');
        sock.emit('joinRoom', roomId);
        const roomState = await joinP;
        check(
            roomState.gameType === m.gameType && roomState.maxPlayers === m.expectedSeats,
            `${m.label} 房间创建成功（gameType=${m.gameType}, ${m.expectedSeats}人座）`
        );

        sock.emit('fillBots', roomId);

        // Wait for game to begin
        const startDeadline = Date.now() + 5000;
        while ((!latestState || latestState.gamePhase === 'waiting') && Date.now() < startDeadline) {
            await wait(25);
        }

        // For Dou Dizhu: verify 3P 17-card deal, Pause/Resume, and Hint action!
        if (m.gameType === 'doudizhu') {
            check(sawHandLen >= 17, '斗地主正确分发 54 张牌（每人至少 17 张手牌，地主 20 张）');
            const pauseP = waitForEvent(sock, 'pauseChanged');
            sock.emit('togglePause');
            const pausedEvt = await pauseP;
            const resumeP = waitForEvent(sock, 'pauseChanged');
            sock.emit('togglePause');
            const resumedEvt = await resumeP;
            check(pausedEvt.paused === true && resumedEvt.paused === false, '多玩法房间支持局中暂停与继续 (togglePause)');
            sock.emit('gameAction', { action: 'hint' });
            const hintWait = Date.now() + 1500;
            while (!sawHint && Date.now() < hintWait) await wait(20);
            check(Boolean(sawHint && sawHint.gameType === 'doudizhu'), '斗地主支持智能提示 (gameAction: hint -> modeHint)');
        }

        // Enable auto-play so the match completes rapidly via real game engine + AI
        sock.emit('toggleAutoPlay', true);
        const finishDeadline = Date.now() + 18000;
        while ((!sawSummary || !sawGameOver) && Date.now() < finishDeadline) {
            if (latestState && !latestState.players?.find(p => p?.username === 'parlor_host')?.isAutoPlay && latestState.gamePhase !== 'finished') {
                sock.emit('toggleAutoPlay', true);
            }
            await wait(30);
        }

        check(
            Boolean(sawGameOver && sawGameOver.length === m.expectedSeats && sawSummary && sawSummary.gameType === m.gameType),
            `${m.label} 全流程顺利完赛并广播 gameOver & matchSummary`
        );

        sock.off('gameState', onState);
        sock.off('matchSummary', onSummary);
        sock.off('gameOver', onOver);
        sock.off('modeHint', onHint);
        sock.off('yourHand', onHand);

        sock.emit('leaveRoom', roomId);
        await wait(60);
    }

    sock.disconnect();
}

async function runAllTests() {
    log('========================================', 'cyan');
    log('   红心大战自动化集成测试', 'cyan');
    log('========================================', 'cyan');

    appInstance = createApp({
        dbPath: ':memory:',
        port: 0,
        trickDelayMs: 30,
        nextRoundDelayMs: 50,
        autoStartCountdownSec: 0.2,
        gameOverRestartDelayMs: 5000,
        botThinkDelayMs: 20,
        turnTimeoutMs: 250,
        passTimeoutMs: 250,
        moonTimeoutMs: 250,
        doubleTimeoutMs: 250,
        authRateLimitMax: 0,
        maxConnectionsPerIp: 0
    });

    const address = await appInstance.listen(0, '127.0.0.1');
    serverUrl = `http://127.0.0.1:${address.port}`;

    try {
        await testInputValidationAndAuth();
        await testRoomLifecycleAndConcurrency();
        await testAvatarSecurityAndValidation();
        await testFullFourPlayerMatchAndReconnect();
        await testAiBotsGuestLeaderboardAndEmotes();
        await testPrivatePasswordKickAndAutoPlay();
        await testPhase2EloRivalryReviewAndReadyNext();
        await testPhase3VariantsAndTeamMode();
        await testPolishCacheBustWardrobeRulesAndSync();
        await testPartyFlagsSeriesSpectatorPwaAndRadar();
        await testMultiGameParlorAllSixModes();
    } catch (error) {
        failedTests++;
        log(`\n测试执行出错: ${error.stack || error.message}`, 'red');
    } finally {
        await appInstance.close();
    }

    log('\n========================================', 'cyan');
    log('   测试结果汇总', 'cyan');
    log('========================================', 'cyan');
    log(`总测试数: ${totalTests}`, 'blue');
    log(`通过: ${passedTests}`, 'green');
    log(`失败: ${failedTests}`, 'red');

    const passRate = totalTests > 0 ? ((passedTests / totalTests) * 100).toFixed(2) : '0.00';
    log(`通过率: ${passRate}%`, failedTests === 0 ? 'green' : 'red');

    process.exit(failedTests > 0 ? 1 : 0);
}

setTimeout(() => {
    log('\n测试超时！', 'red');
    process.exit(1);
}, TEST_TIMEOUT_MS).unref();

runAllTests().catch(error => {
    log(`\n致命错误: ${error.stack || error.message}`, 'red');
    process.exit(1);
});
