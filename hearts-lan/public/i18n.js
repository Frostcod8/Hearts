(function () {
    const DICT = {
        en: {
            appTitle: '♠ Hearts ♥',
            appSubtitle: 'Classic 4-Player Card Game · Smart AI & Multiplayer',
            tabLogin: 'Login',
            tabRegister: 'Register',
            usernamePlaceholder: 'Username (3-30 chars)',
            passwordPlaceholder: 'Password (6+ chars)',
            orDivider: 'or',
            quickGuest: '⚡ Quick Play as Guest',
            lobbyTitle: '♠ Hearts Lobby',
            profile: 'Profile',
            logout: 'Logout',
            availableRooms: 'Available Rooms',
            soloVsAi: '🤖 Solo vs AI',
            roomNamePlaceholder: 'Room Name',
            roomPassPlaceholder: 'Password (optional)',
            createRoom: 'Create Room',
            targetScoreLabel: 'Target',
            aiLevelLabel: 'AI',
            aiExpert: 'Expert',
            aiCasual: 'Casual',
            jackDiamondsLabel: '♦J (-10 pts)',
            privateRoomLabel: 'Private (invite only)',
            leaderboardTitle: '🏆 Leaderboard',
            noRooms: 'No public rooms yet. Create one below or click "Solo vs AI"!',
            noLeaderboard: 'No completed matches yet. Be the first champion!',
            join: 'Join',
            watch: 'Watch',
            leave: 'Leave',
            invite: 'Invite',
            scores: 'Scores',
            lastTrick: 'Last Trick',
            addAi: '+ Add AI',
            fillAi: '🤖 Fill with AI',
            removeAi: '- Remove AI',
            startNow: '▶ Start Now',
            close: 'Close',
            myProfile: 'My Profile',
            guestNote: 'You are playing as a guest. Register an account to save your stats, match history, and custom avatar.',
            avatarTitle: 'Avatar',
            saveAvatar: 'Save Avatar',
            matchHistoryTitle: 'Match History',
            noHistory: 'No matches played yet.',
            totalScores: 'Total Scores',
            roundScores: 'Round Scores',
            scoreboardHistory: 'Scoreboard & Round History',
            previousTrick: 'Previous Trick',
            gameOverTitle: '🏆 Game Over',
            moonTitle: '🌙 You Shot the Moon!',
            moonSubtitle: 'Choose your reward:',
            moonSub: 'Subtract 26 from my score',
            moonAdd: 'Add 26 to others\' scores',
            passPrompt: 'Room Password Required',
            enterPasswordPlaceholder: 'Enter room password',
            submitJoin: 'Join Room',
            passLeft: 'Pass: Left ←',
            passRight: 'Pass: Right →',
            passAcross: 'Pass: Across ↑',
            passHold: 'Hold (No Pass)',
            heartsBroken: '💔 Broken',
            yourTurn: '★ Your Turn!',
            selectThree: 'Select 3 cards to pass',
            waitingOthersPass: 'Waiting for others to pass...',
            playersPassing: 'Players are passing 3 cards...',
            turnOf: '{name}\'s turn',
            moonDecisionBanner: '🌙 Shoot the Moon decision...',
            nextRoundSoon: 'Next round starting soon...',
            passBtnText: 'Pass Selected ({count}/3)',
            autoPlayBanner: '🤖 Auto-Play ON — Tap to Resume',
            autoPlayBtn: '🤖 Auto',
            spectatingBadge: '👁 Spectating',
            switchView: '↻ Switch View',
            tapAgainPlay: 'Tap {card} again to play',
            newCardsToast: 'Received 3 new cards!',
            kickedToast: 'You were removed from {room}',
            inviteCopied: 'Invite link copied!',
            roundLabel: 'Round {n}',
            waitingCount: 'Waiting ({count}/4)',
            emptySeat: 'Empty',
            kickConfirm: 'Kick',
            networkError: 'Network error',
            pauseBtn: '⏸ Pause',
            resumeBtn: '▶ Resume',
            pausedBanner: '⏸ Paused',
            pausedTitle: 'Game Paused',
            pausedByText: 'Paused by {name}',
            resumeGameBtn: '▶ Resume Game',
            pausedToast: '⏸ {name} paused the game',
            resumedToast: '▶ {name} resumed the game',
            gamePausedHint: 'Game is paused'
        },
        zh: {
            appTitle: '♠ 红心大战 ♥',
            appSubtitle: '经典 4 人纸牌对战 · 智能 AI 补位 & 联机开黑',
            tabLogin: '登录',
            tabRegister: '注册',
            usernamePlaceholder: '用户名 (3-30位字母/数字/下划线)',
            passwordPlaceholder: '密码 (至少6位)',
            orDivider: '或',
            quickGuest: '⚡ 游客快速开始',
            lobbyTitle: '♠ 红心大战大厅',
            profile: '个人资料',
            logout: '退出',
            availableRooms: '公开房间',
            soloVsAi: '🤖 单人打 AI',
            roomNamePlaceholder: '房间名称',
            roomPassPlaceholder: '房间密码（选填）',
            createRoom: '创建房间',
            targetScoreLabel: '封顶分',
            aiLevelLabel: 'AI 难度',
            aiExpert: '高手',
            aiCasual: '休闲',
            jackDiamondsLabel: '♦J 减10分',
            privateRoomLabel: '私密房（仅链接可进）',
            leaderboardTitle: '🏆 排行榜',
            noRooms: '暂无公开房间，快来创建或点「单人打 AI」开一局！',
            noLeaderboard: '还没有完成的对局，快来拿下首冠！',
            join: '加入',
            watch: '观战',
            leave: '离开',
            invite: '邀请',
            scores: '记分板',
            lastTrick: '上一墩',
            addAi: '+ 添加 AI',
            fillAi: '🤖 一键补满 AI',
            removeAi: '- 移除 AI',
            startNow: '▶ 立即开始',
            close: '关闭',
            myProfile: '个人资料',
            guestNote: '当前为游客体验模式，注册正式账号可保存战绩、历史记录和自定义头像。',
            avatarTitle: '头像设置',
            saveAvatar: '保存头像',
            matchHistoryTitle: '历史战绩',
            noHistory: '暂无历史对局记录。',
            totalScores: '总分榜',
            roundScores: '本轮得分',
            scoreboardHistory: '记分板 & 回合明细',
            previousTrick: '上一墩回看',
            gameOverTitle: '🏆 对局结算',
            moonTitle: '🌙 你成功射月！',
            moonSubtitle: '请选择射月奖励：',
            moonSub: '自己减 26 分',
            moonAdd: '其他三家各加 26 分',
            passPrompt: '请输入房间密码',
            enterPasswordPlaceholder: '输入房间密码',
            submitJoin: '进入房间',
            passLeft: '传牌：向左 ←',
            passRight: '传牌：向右 →',
            passAcross: '传牌：对家 ↑',
            passHold: '本轮不传牌',
            heartsBroken: '💔 红桃已破',
            yourTurn: '★ 轮到你出牌！',
            selectThree: '请选择 3 张牌传出',
            waitingOthersPass: '等待其他玩家传牌...',
            playersPassing: '玩家正在选牌传牌...',
            turnOf: '等待 {name} 出牌',
            moonDecisionBanner: '🌙 正在选择射月奖励...',
            nextRoundSoon: '即将开始下一轮...',
            passBtnText: '确认传牌 ({count}/3)',
            autoPlayBanner: '🤖 托管中 — 点击取消托管',
            autoPlayBtn: '🤖 托管',
            spectatingBadge: '👁 观战模式',
            switchView: '↻ 切换视角',
            tapAgainPlay: '再次点击 {card} 确认打出',
            newCardsToast: '已收到 3 张新传来的牌！',
            kickedToast: '你已被房主移出 {room}',
            inviteCopied: '邀请链接已复制！',
            roundLabel: '第 {n} 轮',
            waitingCount: '等待中 ({count}/4)',
            emptySeat: '空位',
            kickConfirm: '移出',
            networkError: '网络错误，请稍后重试',
            pauseBtn: '⏸ 暂停',
            resumeBtn: '▶ 继续',
            pausedBanner: '⏸ 已暂停',
            pausedTitle: '游戏已暂停',
            pausedByText: '由 {name} 暂停',
            resumeGameBtn: '▶ 继续游戏',
            pausedToast: '⏸ {name} 暂停了游戏',
            resumedToast: '▶ {name} 恢复了游戏',
            gamePausedHint: '游戏已暂停'
        }
    };

    const saved = localStorage.getItem('hearts_lang');
    let currentLang = saved === 'zh' || saved === 'en'
        ? saved
        : ((navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en');

    function t(key, vars = {}) {
        const pack = DICT[currentLang] || DICT.en;
        let text = pack[key] !== undefined ? pack[key] : (DICT.en[key] || key);
        for (const [k, v] of Object.entries(vars)) {
            text = text.replace(`{${k}}`, String(v));
        }
        return text;
    }

    function applyToDom() {
        document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en';
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.dataset.i18n;
            if (key) el.textContent = t(key);
        });
        document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
            const key = el.dataset.i18nPlaceholder;
            if (key) el.placeholder = t(key);
        });
        document.querySelectorAll('.lang-toggle-btn').forEach(btn => {
            btn.textContent = currentLang === 'zh' ? 'EN' : '中文';
        });
    }

    function toggleLang() {
        currentLang = currentLang === 'zh' ? 'en' : 'zh';
        localStorage.setItem('hearts_lang', currentLang);
        applyToDom();
        return currentLang;
    }

    window.HeartsI18n = {
        t,
        applyToDom,
        toggleLang,
        getLang() {
            return currentLang;
        }
    };
})();
