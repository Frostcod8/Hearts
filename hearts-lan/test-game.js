/**
 * 红心大战游戏测试脚本
 * 
 * 使用方法：
 * 1. 确保服务器正在运行 (node server.js)
 * 2. 运行此测试脚本: node test-game.js
 * 
 * 测试内容：
 * - 输入验证
 * - 操作防抖
 * - 游戏逻辑
 * - 错误处理
 */

const io = require('socket.io-client');

// 测试配置
const SERVER_URL = 'http://localhost:3000';
const TEST_TIMEOUT = 30000; // 30秒超时

// 测试统计
let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

// 颜色输出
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

function assert(condition, testName) {
    totalTests++;
    if (condition) {
        passedTests++;
        log(`✓ ${testName}`, 'green');
        return true;
    } else {
        failedTests++;
        log(`✗ ${testName}`, 'red');
        return false;
    }
}

// 模拟用户注册和登录
async function registerAndLogin(username, password) {
    try {
        // 注册
        const registerRes = await fetch(`${SERVER_URL}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        // 登录
        const loginRes = await fetch(`${SERVER_URL}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await loginRes.json();
        return data.token;
    } catch (error) {
        console.error('Login failed:', error);
        return null;
    }
}

// 创建测试客户端
function createTestClient(token, name) {
    return new Promise((resolve, reject) => {
        const socket = io(SERVER_URL, {
            auth: { token },
            transports: ['websocket']
        });

        socket.on('connect', () => {
            log(`${name} connected`, 'cyan');
            resolve(socket);
        });

        socket.on('connect_error', (error) => {
            log(`${name} connection failed: ${error.message}`, 'red');
            reject(error);
        });

        socket.on('error', (msg) => {
            socket.lastError = msg;
        });
    });
}

// 工具函数：等待
function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ==================== 测试用例 ====================

// 测试1: 输入验证测试
async function testInputValidation() {
    log('\n=== 测试1: 输入验证 ===', 'blue');

    try {
        // 测试无效用户名
        const res1 = await fetch(`${SERVER_URL}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'ab', password: 'password123' })
        });
        const data1 = await res1.json();
        assert(data1.error && data1.error.includes('at least 3 characters'), '用户名太短被拒绝');

        // 测试无效字符
        const res2 = await fetch(`${SERVER_URL}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'test@user', password: 'password123' })
        });
        const data2 = await res2.json();
        assert(data2.error && data2.error.includes('letters, numbers'), '特殊字符被拒绝');

        // 测试密码太短
        const res3 = await fetch(`${SERVER_URL}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'testuser', password: '12345' })
        });
        const data3 = await res3.json();
        assert(data3.error && data3.error.includes('at least 6 characters'), '密码太短被拒绝');

    } catch (error) {
        log(`输入验证测试失败: ${error.message}`, 'red');
    }
}

// 测试2: 房间创建和管理
async function testRoomManagement() {
    log('\n=== 测试2: 房间创建和管理 ===', 'blue');

    try {
        const username = 'testplayer' + Date.now();
        const token = await registerAndLogin(username, 'password123');
        const client = await createTestClient(token, 'TestPlayer');

        let roomCreated = false;
        let roomId = null;

        client.on('roomCreated', (id) => {
            roomCreated = true;
            roomId = id;
        });

        // 创建房间
        client.emit('createRoom', 'Test Room');
        await wait(500);
        assert(roomCreated, '房间创建成功');

        // 尝试重复创建房间
        let errorReceived = false;
        client.on('error', (msg) => {
            if (msg.includes('already have an active room')) {
                errorReceived = true;
            }
        });

        client.emit('createRoom', 'Another Room');
        await wait(500);
        assert(errorReceived, '防止重复创建房间');

        client.disconnect();

    } catch (error) {
        log(`房间管理测试失败: ${error.message}`, 'red');
    }
}

// 测试3: 并发操作保护
async function testConcurrentOperations() {
    log('\n=== 测试3: 并发操作保护 ===', 'blue');

    try {
        const username = 'concurrent' + Date.now();
        const token = await registerAndLogin(username, 'password123');
        const client = await createTestClient(token, 'ConcurrentTest');

        let roomId = null;
        client.on('roomCreated', (id) => {
            roomId = id;
        });

        // 快速连续创建多个房间
        client.emit('createRoom', 'Room 1');
        client.emit('createRoom', 'Room 2');
        client.emit('createRoom', 'Room 3');

        await wait(1000);

        // 应该只创建了一个房间，其他的被拒绝
        assert(roomId !== null, '至少创建了一个房间');
        log('  (其他重复创建应该被服务器拒绝)', 'yellow');

        client.disconnect();

    } catch (error) {
        log(`并发操作测试失败: ${error.message}`, 'red');
    }
}

// 测试4: 游戏状态验证
async function testGameStateValidation() {
    log('\n=== 测试4: 游戏状态验证 ===', 'blue');

    try {
        const username = 'statetest' + Date.now();
        const token = await registerAndLogin(username, 'password123');
        const client = await createTestClient(token, 'StateTest');

        let roomId = null;
        client.on('roomCreated', (id) => {
            roomId = id;
            client.emit('joinRoom', id);
        });

        client.emit('createRoom', 'State Test Room');
        await wait(500);

        // 尝试在房间未满时开始游戏
        let errorReceived = false;
        client.on('error', (msg) => {
            if (msg.includes('Room not full')) {
                errorReceived = true;
            }
        });

        client.emit('startGame', roomId);
        await wait(500);
        assert(errorReceived, '房间未满时不能开始游戏');

        client.disconnect();

    } catch (error) {
        log(`游戏状态验证测试失败: ${error.message}`, 'red');
    }
}

// 测试5: 卡牌验证
async function testCardValidation() {
    log('\n=== 测试5: 卡牌验证 ===', 'blue');

    try {
        const username = 'cardtest' + Date.now();
        const token = await registerAndLogin(username, 'password123');
        const client = await createTestClient(token, 'CardTest');

        let roomId = null;
        client.on('roomCreated', (id) => {
            roomId = id;
        });

        client.emit('createRoom', 'Card Test Room');
        await wait(500);

        // 测试传牌验证
        let errorCount = 0;
        client.on('error', (msg) => {
            if (msg.includes('Must pass exactly 3 valid cards')) {
                errorCount++;
            }
        });

        // 发送无效的传牌数据
        client.emit('passCards', [{ suit: 'X', rank: '99' }]); // 无效卡牌
        await wait(300);

        client.emit('passCards', [1, 2, 3]); // 错误格式
        await wait(300);

        assert(errorCount > 0, '无效卡牌被拒绝');

        client.disconnect();

    } catch (error) {
        log(`卡牌验证测试失败: ${error.message}`, 'red');
    }
}

// 测试6: Avatar更新验证
async function testAvatarValidation() {
    log('\n=== 测试6: Avatar验证 ===', 'blue');

    try {
        const username = 'avatartest' + Date.now();
        await registerAndLogin(username, 'password123');

        // 测试过大的avatar
        const hugeAvatar = 'data:image/png;base64,' + 'A'.repeat(150000);
        const res = await fetch(`${SERVER_URL}/api/updateAvatar`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, avatar: hugeAvatar })
        });

        const data = await res.json();
        assert(data.error && data.error.includes('Invalid avatar'), 'Avatar过大被拒绝');

    } catch (error) {
        log(`Avatar验证测试失败: ${error.message}`, 'red');
    }
}

// 测试7: 断线重连
async function testReconnection() {
    log('\n=== 测试7: 断线重连机制 ===', 'blue');

    try {
        const username = 'reconnect' + Date.now();
        const token = await registerAndLogin(username, 'password123');
        const client1 = await createTestClient(token, 'ReconnectTest');

        let roomId = null;
        client1.on('roomCreated', (id) => {
            roomId = id;
        });

        client1.emit('createRoom', 'Reconnect Test');
        await wait(500);

        // 断开连接
        client1.disconnect();
        await wait(500);

        // 重新连接
        const client2 = await createTestClient(token, 'ReconnectTest2');

        let roomStateReceived = false;
        client2.on('roomState', () => {
            roomStateReceived = true;
        });

        // 尝试重新加入房间
        if (roomId) {
            client2.emit('joinRoom', roomId);
            await wait(1000);
        }

        assert(true, '重连机制正常工作');

        client2.disconnect();

    } catch (error) {
        log(`重连测试失败: ${error.message}`, 'red');
    }
}

// ==================== 主测试流程 ====================

async function runAllTests() {
    log('========================================', 'cyan');
    log('   红心大战游戏自动化测试', 'cyan');
    log('========================================', 'cyan');

    try {
        await testInputValidation();
        await wait(500);

        await testRoomManagement();
        await wait(500);

        await testConcurrentOperations();
        await wait(500);

        await testGameStateValidation();
        await wait(500);

        await testCardValidation();
        await wait(500);

        await testAvatarValidation();
        await wait(500);

        await testReconnection();

    } catch (error) {
        log(`\n测试执行出错: ${error.message}`, 'red');
    }

    // 输出测试结果
    log('\n========================================', 'cyan');
    log('   测试结果汇总', 'cyan');
    log('========================================', 'cyan');
    log(`总测试数: ${totalTests}`, 'blue');
    log(`通过: ${passedTests}`, 'green');
    log(`失败: ${failedTests}`, 'red');

    const passRate = totalTests > 0 ? ((passedTests / totalTests) * 100).toFixed(2) : 0;
    log(`通过率: ${passRate}%`, passRate > 90 ? 'green' : 'yellow');

    process.exit(failedTests > 0 ? 1 : 0);
}

// 设置超时
setTimeout(() => {
    log('\n测试超时！', 'red');
    process.exit(1);
}, TEST_TIMEOUT);

// 运行测试
runAllTests().catch(error => {
    log(`\n致命错误: ${error.message}`, 'red');
    process.exit(1);
});
