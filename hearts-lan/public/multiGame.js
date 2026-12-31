(function () {
    const GAME_CATALOG = {
        hearts: {
            id: 'hearts',
            seatCount: 4,
            icon: '♥',
            nameZh: '红心大战',
            nameEn: 'Hearts',
            taglineZh: '4人经典互坑 · 避开红心与♠Q，或全收完成惊天射月',
            taglineEn: '4P Classic · Dodge Hearts & ♠Q, or Shoot the Moon!',
            targetLabelZh: '封顶分',
            targetLabelEn: 'Target',
            targets: [
                { value: 100, zh: '100 分 (经典)', en: '100 pts (Classic)' },
                { value: 50, zh: '50 分 (快速)', en: '50 pts (Fast)' },
                { value: 30, zh: '30 分 (极速)', en: '30 pts (Turbo)' },
                { value: 1, zh: '⚡ 1轮闪电战', en: '⚡ 1-Round Blitz' }
            ],
            defaultTarget: 100
        },
        gongzhu: {
            id: 'gongzhu',
            seatCount: 4,
            icon: '🐷',
            nameZh: '拱猪',
            nameEn: 'Gong Zhu',
            taglineZh: '4人国粹 · 躲♠Q猪、抢♦J羊、控♣10变压器，支持卖牌翻倍与满贯',
            taglineEn: '4P Classic · Dodge Pig ♠Q, grab Sheep ♦J, double via ♣10 & Sell cards!',
            targetLabelZh: '局数',
            targetLabelEn: 'Rounds',
            targets: [
                { value: 3, zh: '3 局 (经典)', en: '3 Rounds' },
                { value: 1, zh: '⚡ 1 局快玩', en: '⚡ 1 Round' },
                { value: 5, zh: '5 局耐玩', en: '5 Rounds' }
            ],
            defaultTarget: 3
        },
        ohhell: {
            id: 'ohhell',
            seatCount: 4,
            icon: '🎯',
            nameZh: '估墩',
            nameEn: 'Oh Hell',
            taglineZh: '4人神预言 · 翻将牌精准叫墩，钩子规则注定有人翻车',
            taglineEn: '4P Bidding · Flipped trump, exact-bid scoring & Hook Rule tension!',
            targetLabelZh: '阶梯赛制',
            targetLabelEn: 'Ladder',
            targets: [
                { value: 5, zh: '5 局 (1-3-5-3-1)', en: '5 Rounds (1-3-5-3-1)' },
                { value: 3, zh: '3 局 (3-5-3)', en: '3 Rounds (3-5-3)' },
                { value: 9, zh: '9 局完整阶梯', en: '9 Rounds Full Ladder' }
            ],
            defaultTarget: 5
        },
        spades: {
            id: 'spades',
            seatCount: 4,
            icon: '♠',
            nameZh: '黑桃王 2v2',
            nameEn: 'Spades 2v2',
            taglineZh: '4人对家组队 · 黑桃永恒将牌，Nil零墩±100 & 10沙袋重罚',
            taglineEn: '4P 2v2 Teams · Spades always trump, ±100 Nil & 10-bag penalty!',
            targetLabelZh: '目标分',
            targetLabelEn: 'Target',
            targets: [
                { value: 200, zh: '200 分 (经典)', en: '200 pts (Classic)' },
                { value: 100, zh: '100 分 (快速)', en: '100 pts (Fast)' },
                { value: 300, zh: '300 分 (长局)', en: '300 pts (Long)' },
                { value: 1, zh: '⚡ 1 局闪电战', en: '⚡ 1-Round Blitz' }
            ],
            defaultTarget: 200
        },
        bigtwo: {
            id: 'bigtwo',
            seatCount: 4,
            icon: '🃏',
            nameZh: '锄大地',
            nameEn: 'Big Two',
            taglineZh: '4人粤港走牌 · 2最大♦3首出，顺子/同花/葫芦/铁支/同花顺爽压全场',
            taglineEn: '4P Shedding · 2 is highest, ♦3 leads, 5-card Poker combos!',
            targetLabelZh: '局数',
            targetLabelEn: 'Rounds',
            targets: [
                { value: 3, zh: '3 局', en: '3 Rounds' },
                { value: 1, zh: '⚡ 1 局快玩', en: '⚡ 1 Round' },
                { value: 5, zh: '5 局', en: '5 Rounds' }
            ],
            defaultTarget: 3
        },
        doudizhu: {
            id: 'doudizhu',
            seatCount: 3,
            icon: '👑',
            nameZh: '斗地主',
            nameEn: 'Dou Dizhu',
            taglineZh: '3人54张含大小王 · 叫分抢地主、炸弹王炸翻倍、春天反春天',
            taglineEn: '3P 54 Cards · Bid Landlord, Bombs, Rockets & Spring multipliers!',
            targetLabelZh: '局数',
            targetLabelEn: 'Rounds',
            targets: [
                { value: 3, zh: '3 局', en: '3 Rounds' },
                { value: 1, zh: '⚡ 1 局快玩', en: '⚡ 1 Round' },
                { value: 5, zh: '5 局', en: '5 Rounds' }
            ],
            defaultTarget: 3
        },
        cheat: {
            id: 'cheat',
            seatCount: 4,
            icon: '🤥',
            nameZh: '吹牛牌',
            nameEn: 'Cheat / Liar',
            taglineZh: '4人32张心理战 · 盖牌出牌可真可假，随时「🔍掀牌质疑」抓骗子！',
            taglineEn: '4P 32-Card Bluffing · Play face-down, bluff boldly, 🔍 Challenge liars!',
            targetLabelZh: '局数',
            targetLabelEn: 'Rounds',
            targets: [
                { value: 1, zh: '⚡ 1 局快玩', en: '⚡ 1 Round' },
                { value: 3, zh: '3 局连战', en: '3 Rounds' }
            ],
            defaultTarget: 1
        }
    };

    const GAME_IDS = Object.keys(GAME_CATALOG);
    const CHEAT_RANKS = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    const SUIT_SYMBOLS = { S: '♠', H: '♥', C: '♣', D: '♦', J: '★' };
    const SELL_LABELS = {
        SQ: { zh: '🐷 ♠Q 猪 (×2)', en: '🐷 ♠Q Pig (×2)' },
        DJ: { zh: '🐑 ♦J 羊 (×2)', en: '🐑 ♦J Sheep (×2)' },
        C10: { zh: '⚡ ♣10 变压器 (×2)', en: '⚡ ♣10 ×2' },
        HA: { zh: '♥ ♥A 红心全翻倍', en: '♥ ♥A Hearts ×2' }
    };

    let selectedLobbyGame = 'hearts';
    let activeGameType = 'hearts';
    let pendingSellOptions = null;
    let selectedSellCodes = new Set();
    let selectedCheatRank = null;
    let lastRevealDismissTimer = null;

    // Shared runtime bridge populated by script.js
    let bridge = {
        socket: null,
        createCardElement: null,
        getSelectedCards: () => [],
        setSelectedCards: () => {},
        renderHand: () => {},
        showToast: () => {},
        triggerTableShake: () => {},
        getMyHand: () => [],
        getMyPlayerIndex: () => -1,
        getLatestGameState: () => null
    };

    function isZh() {
        return !window.HeartsI18n || window.HeartsI18n.getLang() !== 'en';
    }

    function getMeta(gameType) {
        return GAME_CATALOG[gameType] || GAME_CATALOG.hearts;
    }

    function getGameBadgeText(gameType) {
        const meta = getMeta(gameType);
        return `${meta.icon} ${isZh() ? meta.nameZh : meta.nameEn}`;
    }

    function isMultiSelectMode(gameType) {
        return gameType === 'bigtwo' || gameType === 'doudizhu' || gameType === 'cheat';
    }

    function getActiveOrSelectedGame() {
        const state = bridge.getLatestGameState();
        if (state && state.gameType) return state.gameType;
        return activeGameType || selectedLobbyGame || 'hearts';
    }

    function getSelectedGameType() {
        return selectedLobbyGame;
    }

    // --- Lobby Mode Selector ---
    function syncLobbyOptionsForGame(gameType) {
        const meta = getMeta(gameType);
        const zh = isZh();

        const selector = document.getElementById('game-mode-selector');
        if (selector) {
            selector.querySelectorAll('.game-mode-pill').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.game === meta.id);
                const labelEl = btn.querySelector('.mode-pill-label');
                if (labelEl) {
                    const g = getMeta(btn.dataset.game);
                    labelEl.textContent = zh ? g.nameZh : g.nameEn;
                }
            });
        }

        const taglineEl = document.getElementById('game-mode-tagline');
        if (taglineEl) {
            taglineEl.textContent = zh ? meta.taglineZh : meta.taglineEn;
        }

        const targetLabel = document.getElementById('rule-target-label');
        if (targetLabel) {
            targetLabel.textContent = zh ? meta.targetLabelZh : meta.targetLabelEn;
        }

        const targetSel = document.getElementById('rule-target-score');
        if (targetSel) {
            const prevVal = Number(targetSel.value);
            targetSel.innerHTML = meta.targets.map(opt =>
                `<option value="${opt.value}">${zh ? opt.zh : opt.en}</option>`
            ).join('');
            const hasPrev = meta.targets.some(o => o.value === prevVal);
            targetSel.value = String(hasPrev ? prevVal : meta.defaultTarget);
        }

        const isHearts = meta.id === 'hearts';
        const seriesWrap = document.getElementById('rule-series-wrap');
        const jackWrap = document.getElementById('rule-jack-wrap');
        const variantsAcc = document.getElementById('hearts-variants-accordion');
        if (seriesWrap) seriesWrap.classList.toggle('hidden', !isHearts);
        if (jackWrap) jackWrap.classList.toggle('hidden', !isHearts);
        if (variantsAcc) variantsAcc.classList.toggle('hidden', !isHearts);

        const quickAiBtn = document.getElementById('quick-ai-btn');
        if (quickAiBtn && !quickAiBtn.disabled) {
            quickAiBtn.textContent = zh
                ? `🤖 单人打 AI · ${meta.icon}${meta.nameZh}`
                : `🤖 Solo vs AI · ${meta.icon}${meta.nameEn}`;
        }
    }

    function selectLobbyGameMode(gameType) {
        if (!GAME_CATALOG[gameType]) return;
        selectedLobbyGame = gameType;
        syncLobbyOptionsForGame(gameType);
    }

    function initLobbySelector() {
        const selector = document.getElementById('game-mode-selector');
        if (!selector) return;
        selector.innerHTML = GAME_IDS.map(id => {
            const g = GAME_CATALOG[id];
            const active = id === selectedLobbyGame ? ' active' : '';
            const seatBadge = g.seatCount === 3 ? '3P' : '4P';
            return `<button type="button" class="game-mode-pill${active}" data-game="${id}">
                <span class="mode-pill-icon">${g.icon}</span>
                <span class="mode-pill-label">${isZh() ? g.nameZh : g.nameEn}</span>
                <span class="mode-pill-seats">${seatBadge}</span>
            </button>`;
        }).join('');

        selector.querySelectorAll('.game-mode-pill').forEach(btn => {
            btn.addEventListener('click', () => {
                selectLobbyGameMode(btn.dataset.game);
            });
        });

        const modeRuleBtn = document.getElementById('mode-quick-rules-btn');
        if (modeRuleBtn) {
            modeRuleBtn.addEventListener('click', () => {
                if (window.HeartsRulesGuide) window.HeartsRulesGuide.open(selectedLobbyGame);
            });
        }

        syncLobbyOptionsForGame(selectedLobbyGame);
    }

    // --- Single-Card Legality (Gong Zhu, Oh Hell, Spades) ---
    function evaluateSingleCardLegality(gameType, card, hand, state) {
        if (!state || !Array.isArray(hand)) return { ok: true };
        const trick = state.currentTrick || [];

        if (gameType === 'gongzhu' || gameType === 'ohhell') {
            if (trick.length > 0) {
                const leadSuit = trick[0].card.suit;
                if (card.suit !== leadSuit && hand.some(c => c.suit === leadSuit)) {
                    return { ok: false, error: isZh() ? `必须跟出首出花色 ${SUIT_SYMBOLS[leadSuit]}` : `Must follow suit ${SUIT_SYMBOLS[leadSuit]}` };
                }
            }
            return { ok: true };
        }

        if (gameType === 'spades') {
            if (trick.length > 0) {
                const leadSuit = trick[0].card.suit;
                if (card.suit !== leadSuit && hand.some(c => c.suit === leadSuit)) {
                    return { ok: false, error: isZh() ? `必须跟出首出花色 ${SUIT_SYMBOLS[leadSuit]}` : `Must follow suit ${SUIT_SYMBOLS[leadSuit]}` };
                }
            } else if (!state.modeState?.spadesBroken && card.suit === 'S') {
                if (hand.some(c => c.suit !== 'S')) {
                    return { ok: false, error: isZh() ? '黑桃尚未破开，不能直接领出黑桃' : 'Spades are not broken yet' };
                }
            }
            return { ok: true };
        }

        return { ok: true };
    }

    // --- Lightweight Client Combo Label Preview (Big Two & Dou Dizhu) ---
    function previewComboLabel(gameType, cards) {
        if (!Array.isArray(cards) || cards.length === 0) return '';
        const zh = isZh();
        const n = cards.length;
        const ranks = cards.map(c => c.suit === 'J' ? (c.rank === 'R' ? 'JR' : 'JB') : c.rank);
        const counts = new Map();
        ranks.forEach(r => counts.set(r, (counts.get(r) || 0) + 1));
        const freq = Array.from(counts.values()).sort((a, b) => b - a);

        if (gameType === 'doudizhu') {
            if (n === 2 && counts.has('JR') && counts.has('JB')) return zh ? '🚀 王炸 (×2)' : '🚀 Rocket (×2)';
            if (n === 1) return zh ? '单张' : 'Single';
            if (n === 2 && freq[0] === 2) return zh ? '对子' : 'Pair';
            if (n === 3 && freq[0] === 3) return zh ? '三张' : 'Triple';
            if (n === 4 && freq[0] === 4) return zh ? '💣 炸弹 (×2)' : '💣 Bomb (×2)';
            if (n === 4 && freq[0] === 3) return zh ? '三带一' : 'Triple+1';
            if (n === 5 && freq[0] === 3 && freq[1] === 2) return zh ? '三带二' : 'Triple+Pair';
            if (n >= 5 && freq[0] === 1 && !counts.has('2') && !counts.has('JB') && !counts.has('JR')) {
                return zh ? `顺子 (${n}张)` : `Straight (${n})`;
            }
            if (n >= 6 && n % 2 === 0 && freq.every(f => f === 2)) return zh ? `连对 (${n / 2}对)` : `Double Straight`;
            if (n >= 6 && freq.filter(f => f >= 3).length >= 2) return zh ? '✈️ 飞机' : '✈️ Airplane';
            if ((n === 6 || n === 8) && freq[0] === 4) return zh ? '四带二' : 'Four+2';
            return zh ? `已选 ${n} 张` : `${n} selected`;
        }

        if (gameType === 'bigtwo') {
            if (n === 1) return zh ? '单张' : 'Single';
            if (n === 2 && freq[0] === 2) return zh ? '对子' : 'Pair';
            if (n === 3 && freq[0] === 3) return zh ? '三条' : 'Triple';
            if (n === 5) {
                const sameSuit = cards.every(c => c.suit === cards[0].suit);
                if (freq[0] === 4) return zh ? '铁支 (四带一)' : 'Four+1';
                if (freq[0] === 3 && freq[1] === 2) return zh ? '葫芦 (3+2)' : 'Full House';
                if (sameSuit && freq[0] === 1) return zh ? '同花 / 同花顺' : 'Flush / Str. Flush';
                if (freq[0] === 1) return zh ? '顺子 (5张)' : 'Straight';
            }
            return zh ? `已选 ${n} 张` : `${n} selected`;
        }

        return zh ? `已选 ${n} 张` : `${n} selected`;
    }

    // --- Seat Extra Badges ---
    function getSeatExtraBadge(state, player) {
        if (!state || !player || !state.gameType || state.gameType === 'hearts') return null;
        const zh = isZh();
        const gt = state.gameType;

        if (gt === 'gongzhu') {
            if (Array.isArray(player.soldCards) && player.soldCards.length > 0) {
                const icons = player.soldCards.map(c => c === 'SQ' ? '🐷♠Q' : c === 'DJ' ? '🐑♦J' : c === 'C10' ? '⚡♣10' : '♥A').join(' ');
                return { text: `🔥 ${icons}`, cls: 'badge-warn' };
            }
            return null;
        }

        if (gt === 'ohhell') {
            const bidTxt = player.bid === null || player.bid === undefined ? '?' : String(player.bid);
            const won = player.tricksWon || 0;
            let cls = 'badge-info';
            if (player.bid !== null && player.bid !== undefined) {
                if (won === player.bid) cls = 'badge-ok';
                else if (won > player.bid) cls = 'badge-danger';
            }
            return { text: `🎯 ${won}/${bidTxt}`, cls };
        }

        if (gt === 'spades') {
            const bidTxt = player.bid === null || player.bid === undefined
                ? '?'
                : (player.bid === 0 ? 'Nil' : String(player.bid));
            const won = player.tricksWon || 0;
            const cls = player.bid === 0 && won > 0 ? 'badge-danger' : 'badge-info';
            return { text: `♠ ${won}/${bidTxt}`, cls };
        }

        if (gt === 'bigtwo') {
            if (player.passed) return { text: zh ? '不出' : 'Pass', cls: 'badge-muted' };
            return null;
        }

        if (gt === 'doudizhu') {
            const ms = state.modeState || {};
            if (state.gamePhase === 'bidding') {
                if (player.bid === null || player.bid === undefined) return null;
                return {
                    text: player.bid === 0 ? (zh ? '不叫' : 'Pass') : `${player.bid}${zh ? '分' : 'pt'}`,
                    cls: player.bid > 0 ? 'badge-warn' : 'badge-muted'
                };
            }
            const roleTxt = player.isLandlord ? (zh ? '👑 地主' : '👑 Landlord') : (zh ? '🌾 农民' : '🌾 Peasant');
            const suffix = player.passed ? (zh ? ' · 不出' : ' · Pass') : '';
            return { text: `${roleTxt}${suffix}`, cls: player.isLandlord ? 'badge-gold' : 'badge-info' };
        }

        if (gt === 'cheat') {
            if (state.modeState?.pendingWinSeat === player.id) {
                return { text: zh ? '🏁 清牌待审!' : '🏁 Empty! Challenge?', cls: 'badge-danger' };
            }
            if (player.passed) return { text: zh ? '跳过' : 'Pass', cls: 'badge-muted' };
            return null;
        }

        return null;
    }

    // --- Render Mode HUD, Center Table & Action Bar ---
    function renderHud(state) {
        const hudEl = document.getElementById('multi-mode-hud');
        if (!hudEl) return;

        if (!state || !state.gameType || state.gameType === 'hearts' || state.gamePhase === 'waiting') {
            hudEl.classList.add('hidden');
            hudEl.innerHTML = '';
            return;
        }

        const gt = state.gameType;
        const ms = state.modeState || {};
        const zh = isZh();
        const meta = getMeta(gt);
        const pills = [];

        const roundStr = gt === 'ohhell'
            ? `${zh ? '第' : 'R'}${state.roundNumber + 1}/${ms.totalRounds || state.rules?.targetScore || 5}`
            : (gt === 'spades'
                ? `${zh ? '目标' : 'Goal'} ${state.rules?.targetScore === 1 ? (zh ? '1局' : '1R') : state.rules?.targetScore}`
                : `${zh ? '第' : 'R'}${state.roundNumber + 1}/${state.rules?.targetScore || 3}${zh ? '局' : ''}`);

        pills.push({ text: `${meta.icon} ${zh ? meta.nameZh : meta.nameEn} · ${roundStr}`, cls: 'pill-mode' });

        if (gt === 'gongzhu' && Array.isArray(ms.exposedCards) && ms.exposedCards.length > 0) {
            const labels = ms.exposedCards.map(c => c === 'SQ' ? '🐷♠Q' : c === 'DJ' ? '🐑♦J' : c === 'C10' ? '⚡♣10' : '♥A').join(' ');
            pills.push({ text: `${zh ? '🔥 亮牌×2:' : '🔥 ×2:'} ${labels}`, cls: 'pill-hot' });
        }

        if (gt === 'ohhell') {
            const trumpSym = ms.trumpCard ? `${SUIT_SYMBOLS[ms.trumpCard.suit]}${ms.trumpCard.rank}` : (zh ? '无将' : 'NT');
            const isRedSuit = ms.trumpCard && (ms.trumpCard.suit === 'H' || ms.trumpCard.suit === 'D');
            pills.push({
                text: `${zh ? '将牌:' : 'Trump:'} ${trumpSym} · ${ms.handSize || 0}${zh ? '张局' : 'c'}`,
                cls: isRedSuit ? 'pill-red' : 'pill-accent'
            });
        }

        if (gt === 'spades') {
            const ts = ms.teamScores || [0, 0];
            const tb = ms.teamBags || [0, 0];
            pills.push({
                text: `🔵 ${ts[0]} (${tb[0]}${zh ? '袋' : 'b'}) : 🟡 ${ts[1]} (${tb[1]}${zh ? '袋' : 'b'})`,
                cls: 'pill-accent'
            });
            if (ms.spadesBroken) {
                pills.push({ text: zh ? '♠ 黑桃已破' : '♠ Spades Broken', cls: 'pill-hot' });
            }
        }

        if (gt === 'bigtwo' && ms.mustIncludeD3) {
            pills.push({ text: zh ? '♦3 首出局' : '♦3 Must Lead', cls: 'pill-hot' });
        }

        if (gt === 'doudizhu') {
            pills.push({
                text: `${zh ? '底分' : 'Base'} ${ms.baseBid || 1} · ×${ms.multiplier || 1}${zh ? '倍' : ''}`,
                cls: (ms.multiplier || 1) >= 4 ? 'pill-hot' : 'pill-accent'
            });
            if (Array.isArray(ms.bottomCards) && ms.bottomCards.length === 3) {
                const bTxt = ms.bottomCards.map(c =>
                    c.suit === 'J' ? (c.rank === 'R' ? '大王' : '小王') : `${SUIT_SYMBOLS[c.suit]}${c.rank}`
                ).join(' ');
                pills.push({ text: `${zh ? '底牌:' : 'Bottom:'} ${bTxt}`, cls: 'pill-gold' });
            } else {
                pills.push({ text: zh ? '🂠 底牌 ×3' : '🂠 3 Bottom Cards', cls: 'pill-muted' });
            }
        }

        if (gt === 'cheat') {
            pills.push({
                text: `${zh ? '中央牌堆:' : 'Pile:'} ${ms.pileCount || 0}${zh ? '张' : ''}`,
                cls: (ms.pileCount || 0) >= 6 ? 'pill-hot' : 'pill-accent'
            });
            if (ms.activeClaimRank) {
                pills.push({
                    text: `${zh ? '当前声明点数:' : 'Claimed Rank:'} 「${ms.activeClaimRank}」`,
                    cls: 'pill-gold'
                });
            }
        }

        hudEl.innerHTML = pills.map(p => `<span class="multi-hud-pill ${p.cls}">${p.text}</span>`).join('');
        hudEl.classList.remove('hidden');
    }

    function renderCenterTable(state) {
        const centerEl = document.getElementById('multi-table-center');
        const trickAreaEl = document.getElementById('trick-area');
        if (!centerEl) return;

        const gt = state?.gameType || 'hearts';
        const isMultiCardCenter = gt === 'bigtwo' || gt === 'doudizhu' || gt === 'cheat';

        if (!state || !isMultiCardCenter || state.gamePhase === 'waiting') {
            centerEl.classList.add('hidden');
            centerEl.innerHTML = '';
            if (trickAreaEl) trickAreaEl.classList.remove('hidden');
            return;
        }

        // Hide 4-card trick area and render bespoke shedding/bluffing center stage
        if (trickAreaEl) trickAreaEl.classList.add('hidden');
        centerEl.classList.remove('hidden');
        centerEl.innerHTML = '';

        const ms = state.modeState || {};
        const zh = isZh();

        if (gt === 'bigtwo' || gt === 'doudizhu') {
            if (gt === 'doudizhu' && state.gamePhase === 'bidding') {
                const wrap = document.createElement('div');
                wrap.className = 'multi-center-callout';
                wrap.innerHTML = `<div class="center-callout-title">👑 ${zh ? '叫地主阶段' : 'Landlord Bidding'}</div>
                    <div class="center-callout-sub">${zh ? `当前最高叫分：${ms.highestBid || 0} 分` : `Highest Bid: ${ms.highestBid || 0}`}</div>`;
                centerEl.appendChild(wrap);
                return;
            }

            if (ms.lastPlay && Array.isArray(ms.lastPlay.cards) && ms.lastPlay.cards.length > 0) {
                const header = document.createElement('div');
                header.className = 'multi-center-header';
                const comboTxt = previewComboLabel(gt, ms.lastPlay.cards);
                header.textContent = `${ms.lastPlay.playerName} · ${comboTxt}`;
                centerEl.appendChild(header);

                const row = document.createElement('div');
                row.className = 'multi-played-cards-row';
                ms.lastPlay.cards.forEach(c => {
                    if (bridge.createCardElement) {
                        const cardEl = bridge.createCardElement(c);
                        cardEl.classList.add('multi-center-card');
                        row.appendChild(cardEl);
                    }
                });
                centerEl.appendChild(row);
            } else {
                const empty = document.createElement('div');
                empty.className = 'multi-center-callout';
                if (gt === 'bigtwo' && ms.mustIncludeD3) {
                    empty.innerHTML = `<div class="center-callout-title">🃏 ${zh ? '开局首出' : 'Opening Lead'}</div>
                        <div class="center-callout-sub">${zh ? '持有 ♦3 的玩家首出（必须包含 ♦3）' : 'Holder of ♦3 leads (must include ♦3)'}</div>`;
                } else {
                    empty.innerHTML = `<div class="center-callout-title">✨ ${zh ? '自由领出' : 'Free Lead'}</div>
                        <div class="center-callout-sub">${zh ? '可打出任意合法牌型' : 'Lead any valid combo'}</div>`;
                }
                centerEl.appendChild(empty);
            }
            return;
        }

        if (gt === 'cheat') {
            const box = document.createElement('div');
            box.className = 'cheat-center-box';

            // Show latest challenge flip-reveal banner if present
            if (ms.lastReveal && !ms.lastPlay) {
                const rev = ms.lastReveal;
                const revWrap = document.createElement('div');
                revWrap.className = `cheat-reveal-banner ${rev.isBluff ? 'bluff-caught' : 'truth-proven'}`;
                const headline = rev.isBluff
                    ? (zh ? `🕵️ 抓到吹牛！${rev.actorName} 收走 ${rev.pileSize} 张牌！` : `🕵️ CAUGHT BLUFFING! ${rev.actorName} takes ${rev.pileSize} cards!`)
                    : (zh ? `🤡 没撒谎！${rev.challengerName} 质疑失败收走 ${rev.pileSize} 张！` : `🤡 TRUTHFUL! ${rev.challengerName} eats ${rev.pileSize} cards!`);
                revWrap.innerHTML = `<div class="cheat-reveal-title">${headline}</div>
                    <div class="cheat-reveal-sub">${zh ? `声明点数：${rev.claimRank} · 实际翻开：` : `Claimed ${rev.claimRank} · Revealed:`}</div>`;

                const revCards = document.createElement('div');
                revCards.className = 'multi-played-cards-row compact';
                (rev.revealedCards || []).forEach(c => {
                    if (bridge.createCardElement) {
                        const cardEl = bridge.createCardElement(c);
                        cardEl.classList.add('multi-center-card', 'reveal-mini');
                        if (c.rank !== rev.claimRank) cardEl.classList.add('bluff-card-mark');
                        revCards.appendChild(cardEl);
                    }
                });
                revWrap.appendChild(revCards);
                box.appendChild(revWrap);
            }

            if (ms.lastPlay) {
                const pileRow = document.createElement('div');
                pileRow.className = 'cheat-pile-display';
                const stackCount = Math.min(4, Math.max(1, ms.lastPlay.count));
                let backsHtml = '';
                for (let i = 0; i < stackCount; i++) {
                    const backSvg = window.HeartsCardArt
                        ? window.HeartsCardArt.getCardBackSvg('cheat-back-svg', 'crimson_royal')
                        : '🂠';
                    backsHtml += `<span class="cheat-back-card" style="--idx:${i}">${backSvg}</span>`;
                }
                pileRow.innerHTML = `<div class="cheat-back-stack">${backsHtml}</div>
                    <div class="cheat-claim-info">
                        <div class="cheat-claim-main">${ms.lastPlay.playerName} ${zh ? '盖牌出了' : 'played'} <strong>${ms.lastPlay.count}</strong> ${zh ? '张' : '×'} <span class="cheat-rank-pill">${ms.lastPlay.claimRank}</span></div>
                        <div class="cheat-pile-meta">${zh ? `桌面累计 ${ms.pileCount} 张暗牌` : `${ms.pileCount} face-down cards in pile`}</div>
                        ${ms.pendingWinSeat !== null
                            ? `<div class="cheat-final-alert">⚠️ ${zh ? '对方手牌已空！最后质疑机会！' : '0 cards left! Final challenge window!'}</div>`
                            : ''}
                    </div>`;
                box.appendChild(pileRow);
            } else if (!ms.lastReveal) {
                const leadPrompt = document.createElement('div');
                leadPrompt.className = 'multi-center-callout';
                leadPrompt.innerHTML = `<div class="center-callout-title">🤥 ${zh ? '新一轮盖牌领出' : 'New Bluff Round'}</div>
                    <div class="center-callout-sub">${zh ? '选择 1~4 张牌并声明点数（真话假话全凭演技！）' : 'Play 1–4 face-down cards and declare any rank (7–A)!'}</div>`;
                box.appendChild(leadPrompt);
            }

            centerEl.appendChild(box);
        }
    }

    function renderActionBar(state) {
        const barEl = document.getElementById('multi-action-bar');
        if (!barEl) return;

        const gt = state?.gameType || 'hearts';
        const mySeat = bridge.getMyPlayerIndex();
        const me = (state && mySeat !== -1) ? state.players?.[mySeat] : null;

        if (!state || gt === 'hearts' || state.gamePhase === 'waiting' || state.gamePhase === 'finished' || state.gamePhase === 'waiting_next_round' || !me || state.paused) {
            barEl.classList.add('hidden');
            barEl.innerHTML = '';
            return;
        }

        const zh = isZh();
        const ms = state.modeState || {};
        const isMyTurn = state.currentTurn === mySeat;
        const selected = bridge.getSelectedCards() || [];
        barEl.innerHTML = '';

        // 1. GONG ZHU Selling Phase
        if (gt === 'gongzhu') {
            if (state.gamePhase === 'selling' && !me.hasSold && Array.isArray(pendingSellOptions) && pendingSellOptions.length > 0) {
                const title = document.createElement('span');
                title.className = 'multi-bar-label';
                title.textContent = zh ? '🔥 卖牌亮牌 (翻倍)：' : '🔥 Sell / Expose (×2):';
                barEl.appendChild(title);

                pendingSellOptions.forEach(opt => {
                    const code = opt.code || opt;
                    const lbl = SELL_LABELS[code] ? (zh ? SELL_LABELS[code].zh : SELL_LABELS[code].en) : code;
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = `multi-pill-btn${selectedSellCodes.has(code) ? ' active' : ''}`;
                    btn.textContent = lbl;
                    btn.onclick = () => {
                        if (selectedSellCodes.has(code)) selectedSellCodes.delete(code);
                        else selectedSellCodes.add(code);
                        renderActionBar(state);
                    };
                    barEl.appendChild(btn);
                });

                const confirmBtn = document.createElement('button');
                confirmBtn.type = 'button';
                confirmBtn.className = 'multi-primary-btn';
                confirmBtn.textContent = selectedSellCodes.size > 0
                    ? (zh ? `🔥 亮出 ${selectedSellCodes.size} 张` : `🔥 Expose (${selectedSellCodes.size})`)
                    : (zh ? '不亮牌直接开打' : 'Skip Selling');
                confirmBtn.onclick = () => {
                    bridge.socket.emit('gameAction', { action: 'sell', cards: Array.from(selectedSellCodes) });
                    pendingSellOptions = null;
                    selectedSellCodes.clear();
                    barEl.classList.add('hidden');
                };
                barEl.appendChild(confirmBtn);
                barEl.classList.remove('hidden');
                return;
            }
            barEl.classList.add('hidden');
            return;
        }

        // 2. OH HELL Bidding Phase
        if (gt === 'ohhell') {
            if (state.gamePhase === 'bidding' && isMyTurn) {
                const handSize = ms.handSize || 1;
                const forbidden = ms.forbiddenBid;
                const title = document.createElement('span');
                title.className = 'multi-bar-label';
                title.textContent = zh
                    ? `🎯 预测赢几墩${forbidden !== null && forbidden !== undefined ? `（钩子禁叫 ${forbidden}）` : ''}：`
                    : `🎯 Bid Tricks${forbidden !== null && forbidden !== undefined ? ` (Hook ≠ ${forbidden})` : ''}:`;
                barEl.appendChild(title);

                for (let b = 0; b <= handSize; b++) {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    const isForb = forbidden !== null && forbidden !== undefined && b === forbidden;
                    btn.className = `multi-bid-btn${isForb ? ' forbidden' : ''}`;
                    btn.disabled = isForb;
                    btn.textContent = isForb ? `${b}✕` : String(b);
                    if (isForb) btn.title = zh ? '钩子规则：总叫墩不能等于总手牌数' : 'Hook Rule: total bids cannot equal tricks';
                    btn.onclick = () => bridge.socket.emit('gameAction', { action: 'bid', bid: b });
                    barEl.appendChild(btn);
                }
                barEl.classList.remove('hidden');
                return;
            }
            barEl.classList.add('hidden');
            return;
        }

        // 3. SPADES Bidding Phase
        if (gt === 'spades') {
            if (state.gamePhase === 'bidding' && isMyTurn) {
                const title = document.createElement('span');
                title.className = 'multi-bar-label';
                title.textContent = zh ? '♠ 叫墩 (0=Nil ±100)：' : '♠ Bid (0=Nil ±100):';
                barEl.appendChild(title);

                for (let b = 0; b <= 13; b++) {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = `multi-bid-btn${b === 0 ? ' bid-nil' : ''}`;
                    btn.textContent = b === 0 ? 'Nil' : String(b);
                    btn.onclick = () => bridge.socket.emit('gameAction', { action: 'bid', bid: b });
                    barEl.appendChild(btn);
                }
                barEl.classList.remove('hidden');
                return;
            }
            barEl.classList.add('hidden');
            return;
        }

        // 4. DOU DIZHU Bidding Phase
        if (gt === 'doudizhu' && state.gamePhase === 'bidding') {
            if (!isMyTurn) {
                barEl.classList.add('hidden');
                return;
            }
            const hi = ms.highestBid || 0;
            const title = document.createElement('span');
            title.className = 'multi-bar-label';
            title.textContent = zh ? '👑 叫地主：' : '👑 Bid Landlord:';
            barEl.appendChild(title);

            [0, 1, 2, 3].forEach(b => {
                const btn = document.createElement('button');
                btn.type = 'button';
                const disabled = b > 0 && b <= hi;
                btn.className = b === 0 ? 'multi-secondary-btn' : 'multi-primary-btn';
                btn.disabled = disabled;
                btn.textContent = b === 0 ? (zh ? '不叫' : 'Pass') : (zh ? `${b} 分` : `${b} pt`);
                btn.onclick = () => bridge.socket.emit('gameAction', { action: 'bid', bid: b });
                barEl.appendChild(btn);
            });
            barEl.classList.remove('hidden');
            return;
        }

        // 5. BIG TWO & DOU DIZHU Playing Phase
        if ((gt === 'bigtwo' || gt === 'doudizhu') && state.gamePhase === 'playing') {
            if (!isMyTurn) {
                barEl.classList.add('hidden');
                return;
            }

            if (selected.length > 0) {
                const badge = document.createElement('span');
                badge.className = 'multi-combo-preview';
                badge.textContent = previewComboLabel(gt, selected);
                barEl.appendChild(badge);
            }

            const playBtn = document.createElement('button');
            playBtn.type = 'button';
            playBtn.className = 'multi-primary-btn';
            playBtn.disabled = selected.length === 0;
            playBtn.textContent = zh ? `▶ 出牌 (${selected.length})` : `▶ Play (${selected.length})`;
            playBtn.onclick = () => {
                if (selected.length === 0) return;
                bridge.socket.emit('gameAction', { action: 'play', cards: selected });
                bridge.setSelectedCards([]);
            };
            barEl.appendChild(playBtn);

            if (ms.lastPlay) {
                const passBtn = document.createElement('button');
                passBtn.type = 'button';
                passBtn.className = 'multi-secondary-btn';
                passBtn.textContent = zh ? '不出' : 'Pass';
                passBtn.onclick = () => {
                    bridge.setSelectedCards([]);
                    bridge.socket.emit('gameAction', { action: 'pass' });
                };
                barEl.appendChild(passBtn);
            }

            const hintBtn = document.createElement('button');
            hintBtn.type = 'button';
            hintBtn.className = 'multi-hint-btn';
            hintBtn.textContent = zh ? '💡 提示' : '💡 Hint';
            hintBtn.onclick = () => bridge.socket.emit('gameAction', { action: 'hint' });
            barEl.appendChild(hintBtn);

            if (selected.length > 0) {
                const clearBtn = document.createElement('button');
                clearBtn.type = 'button';
                clearBtn.className = 'multi-ghost-btn';
                clearBtn.textContent = zh ? '重选' : 'Clear';
                clearBtn.onclick = () => {
                    bridge.setSelectedCards([]);
                    bridge.renderHand();
                    renderActionBar(state);
                };
                barEl.appendChild(clearBtn);
            }

            barEl.classList.remove('hidden');
            return;
        }

        // 6. CHEAT / LIAR'S DECK Playing Phase
        if (gt === 'cheat' && state.gamePhase === 'playing') {
            const canChallenge = Boolean(ms.lastPlay && ms.lastPlay.playerId !== mySeat);

            // Always show Challenge button when someone else just played!
            if (canChallenge) {
                const chalBtn = document.createElement('button');
                chalBtn.type = 'button';
                chalBtn.className = 'multi-danger-btn';
                chalBtn.textContent = zh
                    ? `🔍 掀牌质疑 ${ms.lastPlay.playerName}！`
                    : `🔍 Challenge ${ms.lastPlay.playerName}!`;
                chalBtn.onclick = () => {
                    bridge.setSelectedCards([]);
                    bridge.socket.emit('gameAction', { action: 'challenge' });
                };
                barEl.appendChild(chalBtn);
            }

            if (isMyTurn) {
                if (ms.pendingWinSeat !== null) {
                    const concedeBtn = document.createElement('button');
                    concedeBtn.type = 'button';
                    concedeBtn.className = 'multi-secondary-btn';
                    concedeBtn.textContent = zh ? '不质疑（跳过）' : 'Skip Challenge';
                    concedeBtn.onclick = () => bridge.socket.emit('gameAction', { action: 'pass' });
                    barEl.appendChild(concedeBtn);
                } else {
                    const activeRank = ms.activeClaimRank;
                    if (!activeRank) {
                        if (!selectedCheatRank || !CHEAT_RANKS.includes(selectedCheatRank)) {
                            selectedCheatRank = (selected[0] && CHEAT_RANKS.includes(selected[0].rank))
                                ? selected[0].rank
                                : (bridge.getMyHand()[0]?.rank || 'A');
                        }
                        const rLabel = document.createElement('span');
                        rLabel.className = 'multi-bar-label';
                        rLabel.textContent = zh ? '声明：' : 'Claim:';
                        barEl.appendChild(rLabel);

                        const rankGroup = document.createElement('div');
                        rankGroup.className = 'cheat-rank-picker';
                        CHEAT_RANKS.forEach(rk => {
                            const rb = document.createElement('button');
                            rb.type = 'button';
                            rb.className = `cheat-rank-btn${selectedCheatRank === rk ? ' active' : ''}`;
                            rb.textContent = rk;
                            rb.onclick = () => {
                                selectedCheatRank = rk;
                                renderActionBar(state);
                            };
                            rankGroup.appendChild(rb);
                        });
                        barEl.appendChild(rankGroup);
                    }

                    const claimRankToUse = activeRank || selectedCheatRank;
                    const playBtn = document.createElement('button');
                    playBtn.type = 'button';
                    playBtn.className = 'multi-primary-btn';
                    playBtn.disabled = selected.length < 1 || selected.length > 4 || !claimRankToUse;
                    playBtn.textContent = zh
                        ? `🃏 盖牌出 ${selected.length} 张「${claimRankToUse || '?'}」`
                        : `🃏 Play ${selected.length} as "${claimRankToUse || '?'}"`;
                    playBtn.onclick = () => {
                        if (selected.length < 1 || selected.length > 4) return;
                        bridge.socket.emit('gameAction', {
                            action: 'play',
                            cards: selected,
                            claimRank: claimRankToUse
                        });
                        bridge.setSelectedCards([]);
                    };
                    barEl.appendChild(playBtn);

                    if (ms.lastPlay) {
                        const passBtn = document.createElement('button');
                        passBtn.type = 'button';
                        passBtn.className = 'multi-secondary-btn';
                        passBtn.textContent = zh ? '跳过' : 'Pass';
                        passBtn.onclick = () => {
                            bridge.setSelectedCards([]);
                            bridge.socket.emit('gameAction', { action: 'pass' });
                        };
                        barEl.appendChild(passBtn);
                    }
                }
            }

            barEl.classList.toggle('hidden', barEl.children.length === 0);
            return;
        }

        barEl.classList.add('hidden');
    }

    function updateTurnBannerText(state, myPlayerIndex) {
        if (!state || !state.gameType || state.gameType === 'hearts') return null;
        const zh = isZh();
        const active = state.players?.[state.currentTurn];
        const isMe = myPlayerIndex !== -1 && state.currentTurn === myPlayerIndex;

        if (state.gamePhase === 'selling') {
            return {
                text: zh ? '🔥 卖牌亮牌阶段（可选翻倍）' : '🔥 Selling Phase (Expose to ×2)',
                isMyTurn: Boolean(myPlayerIndex !== -1 && !state.players?.[myPlayerIndex]?.hasSold)
            };
        }
        if (state.gamePhase === 'bidding') {
            if (isMe) {
                return {
                    text: state.gameType === 'doudizhu'
                        ? (zh ? '👑 轮到你叫地主！' : '👑 Your turn to Bid!')
                        : (zh ? '🎯 轮到你叫墩！' : '🎯 Your turn to Bid!'),
                    isMyTurn: true
                };
            }
            return {
                text: active ? (zh ? `等待 ${active.name} 叫牌...` : `${active.name} is bidding...`) : '...',
                isMyTurn: false
            };
        }
        if (state.gamePhase === 'playing') {
            if (isMe) {
                return {
                    text: state.gameType === 'cheat' && state.modeState?.pendingWinSeat !== null
                        ? (zh ? '⚠️ 对方已清牌！是否掀牌质疑？' : '⚠️ Opponent empty! Challenge or Skip?')
                        : (zh ? '★ 轮到你出牌！' : '★ Your Turn!'),
                    isMyTurn: true
                };
            }
            return {
                text: active ? (zh ? `等待 ${active.name} 出牌` : `${active.name}'s turn`) : '...',
                isMyTurn: false
            };
        }
        return null;
    }

    // --- Event Handlers ---
    function handleModePrompt(prompt) {
        if (!prompt) return;
        if (prompt.gameType === 'gongzhu' && prompt.type === 'sell') {
            pendingSellOptions = prompt.options || [];
            selectedSellCodes.clear();
            const state = bridge.getLatestGameState();
            if (state) renderActionBar(state);
        }
    }

    function handleModeEvent(ev) {
        if (!ev) return;
        const zh = isZh();

        if (ev.gameType === 'gongzhu') {
            if (ev.type === 'cardsSold') {
                const list = (ev.cards || []).map(c => c === 'SQ' ? '🐷♠Q' : c === 'DJ' ? '🐑♦J' : c === 'C10' ? '⚡♣10' : '♥A').join(' ');
                bridge.showToast(zh ? `🔥 ${ev.playerName} 亮牌翻倍：${list}！` : `🔥 ${ev.playerName} exposed ${list}!`, 'info');
            } else if (ev.type === 'grandSlam' || ev.type === 'allHearts') {
                bridge.triggerTableShake();
                bridge.showToast(
                    ev.type === 'grandSlam'
                        ? (zh ? `🏆 满贯传奇！${ev.playerName} 豪取 +${ev.score} 分！` : `🏆 GRAND SLAM! ${ev.playerName} scored +${ev.score}!`)
                        : (zh ? `🔥 全红反转！${ev.playerName} 独吞全部红心反得 +${ev.score} 分！` : `🔥 ALL HEARTS! ${ev.playerName} flipped +${ev.score}!`),
                    'success'
                );
            }
            return;
        }

        if (ev.gameType === 'doudizhu') {
            if (ev.type === 'landlordAssigned') {
                bridge.showToast(zh ? `👑 ${ev.landlordName} 成为地主（底分 ${ev.bid}）！` : `👑 ${ev.landlordName} is the Landlord (bid ${ev.bid})!`, 'info');
                if (window.HeartsSound) window.HeartsSound.playPass();
            } else if (ev.type === 'bomb' || ev.type === 'rocket') {
                bridge.triggerTableShake();
                bridge.showToast(
                    ev.type === 'rocket'
                        ? (zh ? `🚀 ${ev.playerName} 打出王炸！倍数翻至 ×${ev.multiplier}！` : `🚀 ${ev.playerName} dropped a ROCKET! ×${ev.multiplier}!`)
                        : (zh ? `💣 ${ev.playerName} 打出炸弹！倍数翻至 ×${ev.multiplier}！` : `💣 ${ev.playerName} dropped a BOMB! ×${ev.multiplier}!`),
                    'warning'
                );
                if (window.HeartsSound) window.HeartsSound.playQueenSpades();
            } else if (ev.type === 'roundWon') {
                const springTag = ev.spring ? (zh ? ' 🌸 春天翻倍！' : ' 🌸 SPRING ×2!') : '';
                bridge.showToast(
                    ev.landlordWon
                        ? (zh ? `👑 地主 ${ev.winnerName} 获胜！（×${ev.multiplier}倍）${springTag}` : `👑 Landlord ${ev.winnerName} wins! (×${ev.multiplier})${springTag}`)
                        : (zh ? `🌾 农民大胜！（×${ev.multiplier}倍）${springTag}` : `🌾 Peasants win! (×${ev.multiplier})${springTag}`),
                    'success'
                );
            }
            return;
        }

        if (ev.gameType === 'bigtwo' && ev.type === 'roundWon') {
            bridge.showToast(zh ? `🃏 ${ev.winnerName} 率先清牌获胜！` : `🃏 ${ev.winnerName} emptied their hand first!`, 'success');
            return;
        }

        if (ev.gameType === 'cheat') {
            if (ev.type === 'playedFaceDown') {
                if (window.HeartsSound) window.HeartsSound.playCard();
            } else if (ev.type === 'challengeResolved') {
                bridge.triggerTableShake();
                if (window.HeartsSound) {
                    if (ev.isBluff) window.HeartsSound.playQueenSpades();
                    else window.HeartsSound.playHeartsBroken();
                }
                bridge.showToast(
                    ev.isBluff
                        ? (zh ? `🕵️ ${ev.challengerName} 拆穿了 ${ev.actorName} 的谎言！` : `🕵️ ${ev.challengerName} caught ${ev.actorName} bluffing!`)
                        : (zh ? `🤡 ${ev.actorName} 说的是真话！${ev.challengerName} 吃下整堆！` : `🤡 ${ev.actorName} told the truth! ${ev.challengerName} takes the pile!`),
                    ev.isBluff ? 'success' : 'warning'
                );
            }
        }
    }

    function handleModeHint(hint) {
        if (!hint) return;
        const zh = isZh();
        if (hint.action === 'play' && Array.isArray(hint.cards) && hint.cards.length > 0) {
            bridge.setSelectedCards([...hint.cards]);
            bridge.renderHand();
            const state = bridge.getLatestGameState();
            if (state) renderActionBar(state);
            if (window.HeartsSound) window.HeartsSound.playSelect();
            bridge.showToast(zh ? `💡 已为你选出推荐牌型（${previewComboLabel(hint.gameType, hint.cards)}）` : `💡 Suggested play selected!`, 'info');
        } else {
            bridge.setSelectedCards([]);
            bridge.renderHand();
            const state = bridge.getLatestGameState();
            if (state) renderActionBar(state);
            bridge.showToast(zh ? '💡 暂无更大牌型，建议点「不出」' : '💡 No beating combo — tap Pass', 'info');
        }
    }

    function onGameState(state) {
        activeGameType = state?.gameType || 'hearts';
        if (activeGameType !== 'gongzhu' || state?.gamePhase !== 'selling') {
            pendingSellOptions = null;
            selectedSellCodes.clear();
        }
        renderHud(state);
        renderCenterTable(state);
        renderActionBar(state);
    }

    function onHandSelectionChanged(state) {
        if (state && state.gameType && state.gameType !== 'hearts') {
            // Auto-sync default cheat rank to first selected card when leading free
            if (state.gameType === 'cheat' && !state.modeState?.activeClaimRank) {
                const sel = bridge.getSelectedCards();
                if (sel.length === 1 && CHEAT_RANKS.includes(sel[0].rank)) {
                    selectedCheatRank = sel[0].rank;
                }
            }
            renderActionBar(state);
        }
    }

    function reset() {
        activeGameType = 'hearts';
        pendingSellOptions = null;
        selectedSellCodes.clear();
        selectedCheatRank = null;
        if (lastRevealDismissTimer) {
            clearTimeout(lastRevealDismissTimer);
            lastRevealDismissTimer = null;
        }
        const hudEl = document.getElementById('multi-mode-hud');
        if (hudEl) { hudEl.classList.add('hidden'); hudEl.innerHTML = ''; }
        const centerEl = document.getElementById('multi-table-center');
        if (centerEl) { centerEl.classList.add('hidden'); centerEl.innerHTML = ''; }
        const barEl = document.getElementById('multi-action-bar');
        if (barEl) { barEl.classList.add('hidden'); barEl.innerHTML = ''; }
        const trickEl = document.getElementById('trick-area');
        if (trickEl) trickEl.classList.remove('hidden');
    }

    function init(runtimeBridge) {
        bridge = { ...bridge, ...runtimeBridge };
        initLobbySelector();
    }

    window.HeartsMultiGame = {
        GAME_CATALOG,
        init,
        getMeta,
        getGameBadgeText,
        getSelectedGameType,
        getActiveOrSelectedGame,
        selectLobbyGameMode,
        syncLobbyOptionsForGame,
        isMultiSelectMode,
        evaluateSingleCardLegality,
        getSeatExtraBadge,
        updateTurnBannerText,
        onGameState,
        onHandSelectionChanged,
        handleModePrompt,
        handleModeEvent,
        handleModeHint,
        reset
    };
})();
