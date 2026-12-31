(function () {
    const GAME_ORDER = ['hearts', 'gongzhu', 'ohhell', 'spades', 'bigtwo', 'doudizhu', 'cheat'];

    const RULES_DATA = {
        hearts: {
            id: 'hearts',
            icon: '♥',
            nameZh: '红心大战',
            nameEn: 'Hearts',
            tagsZh: ['4人', '52张', '低分胜', '经典旗舰'],
            tagsEn: ['4P', '52 Cards', 'Lowest Score Wins', 'Flagship'],
            summaryZh: '最经典的朋友互坑卡牌！尽量避开所有红心与黑桃Q，或在绝境中吞下全部罚分完成惊天「射月」！',
            summaryEn: 'The classic trick-taking battle of betrayal! Dodge Hearts and the Queen of Spades — or swallow every penalty card to Shoot the Moon!',
            stepsZh: [
                '每人发 13 张牌。前 3 轮按「左 → 右 → 对面」顺序暗传 3 张牌，第 4 轮不传牌。',
                '持有 ♣2 的玩家首出；其余玩家必须跟出首出花色（无该花色可垫任意牌，俗称「垫黑桃Q」）。',
                '首墩不能出红心或 ♠Q；在有人垫出红心「破红心」前，不能直接领出红心。',
                '每轮同花色最大点赢得该墩并收走墩内罚分；任意玩家达到目标分（如 100 分）结束，总分最低者夺冠！'
            ],
            stepsEn: [
                'Each player receives 13 cards. Pass 3 cards Left → Right → Across on rounds 1–3; hold on round 4.',
                'Holder of ♣2 leads first. Players must follow the lead suit if able; if void, discard any card!',
                'No penalty cards on Trick 1, and Hearts cannot be led until Hearts have been broken.',
                'Highest card of the lead suit takes the trick. When anyone reaches the target score (e.g. 100), lowest total wins!'
            ],
            scoringZh: [
                ['♥ 每张红心', '+1 罚分'],
                ['♠Q 黑桃皇后', '+13 罚分（高危炸弹！）'],
                ['♦J 方块J（可选）', '-10 奖励分（减分神器）'],
                ['🌙 射月 (全收26分)', '自己 -26 分，或其余三人各 +26 分'],
                ['⚡ 进阶玩法', '支持 2v2 组队、精准半血、暗赏任务、明牌翻倍、混沌事件、赛前立 Flag、BO3/BO5 夜宵杯']
            ],
            scoringEn: [
                ['Each Heart ♥', '+1 penalty point'],
                ['Queen of Spades ♠Q', '+13 penalty points'],
                ['Jack of Diamonds ♦J (Opt.)', '-10 bonus points'],
                ['🌙 Shoot the Moon', '-26 to yourself, OR +26 to every opponent'],
                ['⚡ Party Variants', '2v2 Teams, Exact Reset, Secret Bounties, Open Doubling, Chaos Events, Pre-round Flags & BO3/BO5 Cup']
            ],
            tipsZh: [
                '传牌时尽量做空一门短花色（如方块或梅花），方便早早脱手高危牌。',
                '留一张低黑桃护身，防止别人领出黑桃时被迫接住 ♠Q！',
                '如果某位玩家连拿多张红心且手握高牌，警惕他在「射月」，记得留一张红心断月！'
            ],
            tipsEn: [
                'Try voiding a short suit during passing so you can dump dangerous cards early.',
                'Keep low Spades as guards if you hold A♠/K♠/Q♠.',
                'Watch out when one player hoards all penalty cards — block their Moon attempt with a single Heart!'
            ]
        },
        gongzhu: {
            id: 'gongzhu',
            icon: '🐷',
            nameZh: '拱猪',
            nameEn: 'Gong Zhu (Chase the Pig)',
            tagsZh: ['4人', '52张', '高分胜', '国粹社交'],
            tagsEn: ['4P', '52 Cards', 'Highest Score Wins', 'Classic Party'],
            summaryZh: '中国最欢乐的四人墩牌！不仅要躲「黑桃猪 ♠Q」，还要抢「方块羊 ♦J」、小心「梅花变压器 ♣10」，开局更能「卖牌亮牌」让分值翻倍！',
            summaryEn: 'The beloved Chinese trick-taking classic! Dodge the Pig (♠Q), hunt the Sheep (♦J), watch out for the Transformer (♣10), and Sell/Expose cards to double stakes!',
            stepsZh: [
                '每人发 13 张牌。开局进入「卖牌阶段」：手握 ♠Q / ♦J / ♣10 / ♥A 的玩家可选择亮出卖牌，令对应分值翻倍！',
                '首局由 ♣2 持有者领出，之后每局由上一局吃到「猪 ♠Q」的玩家领出。',
                '必须跟出首出花色；无该花色可自由垫牌（卖羊、送猪、喂红心的绝佳时机）。',
                '13 墩打完按收到的分牌结算正负分，打完设定局数后总分最高者获胜！'
            ],
            stepsEn: [
                '13 cards each. In the Selling Phase, holders of ♠Q, ♦J, ♣10, or ♥A may expose them to double their stakes!',
                '♣2 leads Round 1; in subsequent rounds, whoever caught the Pig (♠Q) last round leads.',
                'Must follow lead suit; otherwise discard freely to dump the Pig or feed Hearts.',
                'After 13 tricks, score special cards & Hearts. Highest total score after target rounds wins!'
            ],
            scoringZh: [
                ['🐷 ♠Q（猪）', '-100 分（若卖牌则 -200 分）'],
                ['🐑 ♦J（羊）', '+100 分（若卖牌则 +200 分）'],
                ['⚡ ♣10（变压器）', '本局收到的其它得分 ×2（卖牌 ×4）；若只收 ♣10 则 +50（卖牌 +100）'],
                ['♥ 红心全套（共 -200）', '♥A(-50) ♥K(-40) ♥Q(-30) ♥J(-20) ♥10~5(-10) ♥4~2(0)；卖 ♥A 则红心全部翻倍'],
                ['🔥 全红 / 满贯', '独吞全部 13 张红心反得 +200（卖 ♥A 则 +400）；集齐猪+羊+变压器+全红 = 满贯 +1000！']
            ],
            scoringEn: [
                ['🐷 ♠Q (Pig)', '-100 pts (-200 if exposed)'],
                ['🐑 ♦J (Sheep)', '+100 pts (+200 if exposed)'],
                ['⚡ ♣10 (Transformer)', 'Doubles your other round points (×4 if exposed); +50 solo (+100 exposed)'],
                ['♥ Hearts (-200 total)', 'A(-50) K(-40) Q(-30) J(-20) 10–5(-10) 4–2(0); doubled if ♥A exposed'],
                ['🔥 All Hearts / Grand Slam', 'All 13 Hearts flip to +200 (+400 exposed); Pig+Sheep+Transformer+All Hearts = +1000!']
            ],
            tipsZh: [
                '手握方块大牌（♦A/♦K）护航时，放心「卖羊 ♦J」，稳赚 +200 分！',
                '拿到 ♣10 时千万别同时吃猪，否则 -100 直接变 -200（卖牌甚至 -400）！',
                '只有 4 张以上低黑桃或能快速清空黑桃时再卖 ♠Q，否则容易「自杀」。'
            ],
            tipsEn: [
                'Expose ♦J when holding high Diamonds (♦A/K) or voiding a suit to safely win +200!',
                'Avoid catching the Pig while holding ♣10 — negative scores double painfully too!',
                'Only sell ♠Q if you have enough Spade guards to force someone else to take it.'
            ]
        },
        ohhell: {
            id: 'ohhell',
            icon: '🎯',
            nameZh: '估墩（Oh Hell）',
            nameEn: 'Oh Hell (Exact Bid)',
            tagsZh: ['4人', '阶梯发牌', '高分胜', '博弈烧脑'],
            tagsEn: ['4P', 'Variable Hands', 'Highest Score Wins', 'Tactical'],
            summaryZh: '风靡欧美的神级预言纸牌！发牌张数逐轮升降，翻开「将牌」后精准预测自己能赢几墩——赢多一墩和赢少一墩都会直接扣分！',
            summaryEn: 'The ultimate precision-bidding game! Hand sizes rise and fall each round with a flipped Trump suit. Hit your exact bid to score big — overtricks hurt just as much as undertricks!',
            stepsZh: [
                '每局按阶梯发牌（如 5 局赛为 1→3→5→3→1 张），再从牌堆翻开 1 张作为本局「将牌花色（王牌）」。',
                '依次喊出本局预测能赢的墩数（0 ~ 手牌数）。',
                '⚠️ 钩子规则（Hook Rule）：最后一位叫牌者所叫墩数，不能使四人总叫墩恰好等于本局总墩数——保证每局必然有人翻车！',
                '出牌需跟首出花色；无该花色时，出「将牌」可毙掉所有非将牌。打完立即核对预测并计分！'
            ],
            stepsEn: [
                'Hands follow a ladder (e.g. 1→3→5→3→1 cards). One card is flipped to set the Trump suit.',
                'Players bid the exact number of tricks they expect to win (0 to hand size).',
                '⚠️ Hook Rule: The final bidder cannot choose a bid that makes total bids equal total tricks — someone MUST fail!',
                'Follow lead suit if able; Trump cards beat non-trumps. Score accuracy at the end of every round.'
            ],
            scoringZh: [
                ['🎯 精准命中（赢墩 = 叫墩）', '+10 + 3 × 叫墩数（例：叫 0 赢 0 得 +10；叫 3 赢 3 得 +19）'],
                ['💥 预言失手（赢多或赢少）', '-3 × |实际赢墩 - 叫墩|（哪怕多赢 1 墩也倒扣 -3 分！）']
            ],
            scoringEn: [
                ['🎯 Exact Hit (Won = Bid)', '+10 + 3 × Bid (e.g. Bid 0 = +10, Bid 3 = +19)'],
                ['💥 Missed (Over or Under)', '-3 × |Won - Bid| (even 1 extra trick loses -3 pts!)']
            ],
            tipsZh: [
                '叫 0 墩在手牌偏小且无高将牌时非常香，稳拿 +10 分！',
                '拿到目标墩数后，赶紧甩掉手里的大牌和将牌，防止被动「吃多一墩」爆掉！',
                '留意对手的「已赢/叫墩」进度，故意塞给他一墩让他翻车超有快感！'
            ],
            tipsEn: [
                'Bidding 0 is a strong safe play (+10 pts) when holding low cards and weak trumps.',
                'Once you hit your bid, shed high cards immediately before you get forced to win an extra trick!',
                'Watch opponents\' Won/Bid badges — feeding a trick to someone already at their bid ruins their score!'
            ]
        },
        spades: {
            id: 'spades',
            icon: '♠',
            nameZh: '黑桃王 2v2',
            nameEn: 'Spades 2v2',
            tagsZh: ['4人 2v2', '52张', '高分胜', '搭档默契'],
            tagsEn: ['4P 2v2 Teams', '52 Cards', 'Highest Score Wins', 'Teamwork'],
            summaryZh: '对家（座位 1&3 vs 座位 2&4）并肩作战！黑桃永远是最大将牌，和搭档合计达标叫墩拿高分，更可孤注一掷喊「Nil 零墩 ±100」绝地翻盘！',
            summaryEn: 'Fixed 2v2 partnership play (Seats 1&3 vs 2&4)! Spades are always Trump. Make your combined team contract, risk a ±100 Nil bid, and avoid piling up 10 Sandbags!',
            stepsZh: [
                '四人自动分为蓝队（对家）与金队（对家），每人发 13 张牌。',
                '依次叫墩：喊 1~13 墩，或勇敢喊「Nil（0 墩）」，表示本局一墩不赢。',
                '出牌需跟花色；黑桃为永恒将牌，但未「破黑桃」前不能直接领出黑桃（除非只剩黑桃）。',
                '13 墩打完按全队达标情况 + Nil 成败 + 沙袋罚分结算，先达目标分（如 200 分）的队伍夺冠！'
            ],
            stepsEn: [
                'Opposite seats team up (Blue vs Gold). 13 cards are dealt to each player.',
                'Bid 1–13 tricks, or call Nil (0 tricks) for a massive ±100 personal side bet.',
                'Follow suit; Spades always trump non-Spades, but cannot be led until broken.',
                'Score team contracts, Nil bonuses/penalties, and sandbags. First team to target score wins!'
            ],
            scoringZh: [
                ['✅ 队伍达标（实赢 ≥ 队叫）', '+10 × 队叫墩 + 每超 1 墩加 1 分（同时计 1 个沙袋）'],
                ['❌ 队伍翻车（实赢 < 队叫）', '-10 × 队叫墩'],
                ['🎯 个人 Nil（叫 0 墩）', '成功赢 0 墩 +100 分；哪怕赢 1 墩立刻 -100 分！'],
                ['🎒 沙袋惩罚（Sandbags）', '队伍累计满 10 个超额沙袋，直接重罚 -100 分并清零重计！']
            ],
            scoringEn: [
                ['✅ Contract Made (Won ≥ Bid)', '+10 × Team Bid + 1 pt per overtrick (each adds 1 Bag)'],
                ['❌ Set (Won < Bid)', '-10 × Team Bid'],
                ['🎯 Nil Bid (0 Tricks)', '+100 if you take 0 tricks; -100 if you take even 1!'],
                ['🎒 Sandbag Penalty', 'Every 10 cumulative overtricks (Bags) triggers a -100 penalty!']
            ],
            tipsZh: [
                '搭档喊 Nil 时，尽量用大牌盖住他，帮他安全躲过每一墩！',
                '叫墩别太保守——故意少叫虽然容易达标，但攒满 10 个沙袋会瞬间被扣 -100 分！',
                '记住黑桃总数只有 13 张，清光对手黑桃后你的长花色就无人能挡。'
            ],
            tipsEn: [
                'When your partner calls Nil, cover their high cards so they never get stuck winning a trick!',
                'Do not underbid too greedily — accumulating 10 Sandbags costs a brutal -100 points!',
                'Count the 13 Spades carefully; once opponents are out of Spades, your side-suit Aces rule.'
            ]
        },
        bigtwo: {
            id: 'bigtwo',
            icon: '🃏',
            nameZh: '锄大地（大老二）',
            nameEn: 'Big Two (Cho Dai Di)',
            tagsZh: ['4人', '52张', '高分胜', '粤港经典'],
            tagsEn: ['4P', '52 Cards', 'Highest Score Wins', 'Poker Shedding'],
            summaryZh: '粤港台与东南亚最火爆的走牌神作！2 最大、3 最小，手握 5 张德州牌型（顺子/同花/葫芦/铁支/同花顺）压制全场，谁先出完手牌谁就赢走全桌罚分！',
            summaryEn: 'Asia\'s iconic poker-climbing game! 2 is highest, 3 is lowest. Unleash Singles, Pairs, Triples, and 5-card poker combos to empty your hand first!',
            stepsZh: [
                '每人发 13 张牌，持有 ♦3（方块 3）的玩家首出，且第一手牌必须包含 ♦3。',
                '上家出牌后，下家必须出「同张数且更大」的牌型压制，或选择「不出（Pass）」。',
                '若其余 3 家全部不出，最后出牌者获得自由出牌权，可领出任意合法牌型！',
                '任意玩家手牌清零即结束本局，其余玩家按剩余手牌数阶梯扣分，赢家全额收下！'
            ],
            stepsEn: [
                '13 cards each. Holder of ♦3 leads first, and the opening play MUST include ♦3.',
                'Beat the previous play with a higher combo of the same card count (1, 2, 3, or 5), or Pass.',
                'When all 3 opponents pass, the last player gets a free lead with any valid combo.',
                'First player to shed all cards wins the round and collects everyone else\'s remaining-card penalties!'
            ],
            scoringZh: [
                ['📈 点数大小', '2 > A > K > Q > J > 10 > 9 > 8 > 7 > 6 > 5 > 4 > 3'],
                ['♠ 花色大小（同点比花色）', '♠ 黑桃 > ♥ 红心 > ♣ 梅花 > ♦ 方块（♠2 为全场最大单张！）'],
                ['🎴 五张牌型层级', '顺子 < 同花 < 葫芦（3+2）< 铁支（4+1）< 同花顺（高阶可压低阶）'],
                ['💥 剩牌惩罚倍率', '剩 1~7 张 ×1；剩 8~9 张 ×2；剩 10~12 张 ×3；剩 13 张（一牌未出）×4！']
            ],
            scoringEn: [
                ['📈 Rank Order', '2 > A > K > Q > J > 10 > 9 > 8 > 7 > 6 > 5 > 4 > 3'],
                ['♠ Suit Tie-Breaker', '♠ > ♥ > ♣ > ♦ (♠2 is the strongest single card!)'],
                ['🎴 5-Card Hierarchy', 'Straight < Flush < Full House < Four+1 < Straight Flush'],
                ['💥 Remaining Card Penalty', '1–7 cards ×1 | 8–9 cards ×2 | 10–12 cards ×3 | 13 cards (unplayed) ×4!']
            ],
            tipsZh: [
                '尽量把零散小牌拼进 5 张牌型（顺子/同花/葫芦）一次性甩出，大幅提速！',
                '对方只剩 1~2 张牌时，宁可拆 2 顶住也别让对方轻松过关，防止自己剩 8 张以上被翻倍！',
                '不知道怎么压？直接点操作栏的「💡 提示」自动高亮最优压牌！'
            ],
            tipsEn: [
                'Bundle low junk cards into 5-card Straights, Flushes, or Full Houses to shed fast!',
                'When an opponent is down to 1–2 cards, block aggressively so you do not get caught with 8+ cards!',
                'Stuck on a 5-card combo? Tap 💡 Hint to auto-select a legal beating hand!'
            ]
        },
        doudizhu: {
            id: 'doudizhu',
            icon: '👑',
            nameZh: '斗地主',
            nameEn: 'Dou Dizhu (Fight the Landlord)',
            tagsZh: ['3人', '54张含大小王', '1v2对抗', '国民牌王'],
            tagsEn: ['3P', '54 Cards w/ Jokers', '1v2 Battle', 'Iconic'],
            summaryZh: '三人国民卡牌之王！叫分抢地主拿 3 张底牌，1v2 极限对抗——炸弹翻倍、王炸清场、春天/反春天直接爽翻全场！',
            summaryEn: 'The legendary 3-player 1v2 card battle! Bid for the 3 bottom cards to become Landlord, then unleash Bombs, Rockets (both Jokers), Airplanes, and Spring multipliers!',
            stepsZh: [
                '使用 54 张完整扑克（含小王、大王）：3 人各发 17 张，留 3 张底牌盖在桌中。',
                '叫地主阶段：依次叫「不叫 / 1分 / 2分 / 3分」（叫 3 分立即成为地主），地主收下 3 张底牌共 20 张并率先出牌。',
                '出牌需用同牌型且更大的牌压制；「炸弹（四条）」可压任意普通牌型，「🚀 王炸（大小王）」天下无敌！',
                '地主先出完则地主独赢 2 份；任意一名农民先出完则两位农民共同胜利！'
            ],
            stepsEn: [
                '54-card deck (with Black & Red Jokers): 17 cards each plus 3 hidden bottom cards.',
                'Bid Pass / 1 / 2 / 3 pts. Highest bidder (or instant 3) becomes Landlord, takes the 3 bottom cards (20 total), and leads first.',
                'Beat the previous play with a higher same-type combo, or crush anything with a 💣 Bomb (4-of-a-kind) or unbeatable 🚀 Rocket (both Jokers)!',
                'Landlord wins if they empty first; both Peasants win together if either Peasant empties first!'
            ],
            scoringZh: [
                ['📈 点数大小', '大王 > 小王 > 2 > A > K > Q > J > 10 > 9 > 8 > 7 > 6 > 5 > 4 > 3'],
                ['🎴 全牌型支持', '单/对/三/三带一/三带二/顺子(≥5)/连对(≥3对)/飞机(及带翅)/四带二'],
                ['💣 炸弹 & 🚀 王炸', '每次打出炸弹或王炸，本局总倍数立即 ×2！'],
                ['🌸 春天 / 反春天', '农民全程 0 出牌（春天）或地主仅出 1 手（反春天），倍数再 ×2！'],
                ['💰 胜负结算', '基础分 = 叫分 × 倍数 × 10；地主 ±2 倍基础分，农民各 ±1 倍基础分']
            ],
            scoringEn: [
                ['📈 Rank Order', 'Red Joker > Black Joker > 2 > A > K > ... > 3'],
                ['🎴 Full Combos', 'Single, Pair, Triple (+1/+2), Straight (5+), Double Straight (3+), Airplane (+wings), Four+2'],
                ['💣 Bomb & 🚀 Rocket', 'Every Bomb (4-of-a-kind) or Rocket (both Jokers) doubles the round multiplier (×2)!'],
                ['🌸 Spring / Anti-Spring', 'Peasants play 0 times OR Landlord plays ≤1 time → another ×2 multiplier!'],
                ['💰 Payout', 'Unit = Bid × Multiplier × 10; Landlord ±2×Unit, each Peasant ±1×Unit']
            ],
            tipsZh: [
                '当农民时要看准队友手牌数：队友牌少时别乱压队友的牌，帮他顶住地主！',
                '地主拿到 20 张牌先手优势极大，合理拆顺子和三带一，尽量少留孤张小单牌。',
                '点选多张手牌时操作栏会实时显示当前牌型，按「💡 提示」可一键挑出合法压牌！'
            ],
            tipsEn: [
                'As a Peasant, never block your teammate when they are close to winning — team up against the Landlord!',
                'As Landlord, organize Straights and Triple+wings early so you are not stranded with tiny singles.',
                'The action bar previews your selected combo live; tap 💡 Hint for an instant valid play!'
            ]
        },
        cheat: {
            id: 'cheat',
            icon: '🤥',
            nameZh: '吹牛牌（骗子酒馆）',
            nameEn: 'Cheat / Liar\'s Deck',
            tagsZh: ['4人', '32张 7~A', '心理博弈', '聚会爆笑'],
            tagsEn: ['4P', '32 Cards (7–A)', 'Bluffing', 'Hilarious Party'],
            summaryZh: '灵感源自「骗子酒馆」的爆笑心理战！全程暗牌出牌，你可以说真话也可以脸不红心不跳地撒谎——随时点击「🔍 掀牌质疑」，看谁最先被抓包吃掉整堆牌！',
            summaryEn: 'Hilarious Liar\'s Bar-style psychological warfare! Play 1–4 cards face-down and declare a rank — tell the truth or bluff shamelessly. Call 🔍 Challenge anytime to expose liars!',
            stepsZh: [
                '使用精简 32 张牌（7、8、9、10、J、Q、K、A 各 4 张），每人 8 张，节奏极快！',
                '首家盖牌打出 1~4 张并声明一个点数（如「我出 2 张 K」）。',
                '后家可选择：① 继续盖牌跟出 1~4 张声称同点数；②「跳过」；③ 随时点击「🔍 掀牌质疑」翻开上家刚打出的牌！',
                '当有人出光手牌时，其余玩家有最后一次质疑机会；若无人拆穿（或质疑反杀失败），清空手牌者大获全胜！'
            ],
            stepsEn: [
                'Fast 32-card deck (7 through A, 4 of each), 8 cards per player!',
                'Lead 1–4 cards face-down and declare a rank (e.g., "Two Kings").',
                'Next players may: ① Add 1–4 face-down cards claiming the same rank, ② Pass, or ③ hit 🔍 Challenge to flip the last play!',
                'Empty your hand and survive the final challenge window to win the round!'
            ],
            scoringZh: [
                ['🕵️ 质疑成功（抓到吹牛！）', '上家打出的牌中只要有 1 张不符声明点数 → 出牌者吞下中央全部牌堆！质疑者获新先手'],
                ['🤡 质疑失败（人家说真话！）', '上家打出的牌全部货真价实 → 质疑者自己吞下中央全部牌堆！上家获新先手'],
                ['🏆 获胜结算', '清空手牌获胜，其余玩家每剩 1 张手牌扣 5 分，全部计入赢家得分！']
            ],
            scoringEn: [
                ['🕵️ Caught Bluffing!', 'Even 1 mismatched card means the liar picks up the ENTIRE center pile! Challenger leads next.'],
                ['🤡 False Accusation!', 'All cards matched the claim — the challenger eats the ENTIRE pile! Accused leads next.'],
                ['🏆 Round Payout', 'Winner collects +5 pts for every remaining card in opponents\' hands!']
            ],
            tipsZh: [
                '记牌是神技：每种点数总共只有 4 张！若你手里有 2 张 A，上家却喊出 3 张 A，那他 100% 在吹牛，果断掀牌！',
                '前两手可以故意出真牌「立人设」，引诱对手质疑你翻车，直接把整堆牌塞给他！',
                '手里只剩最后 1 张时，如果和桌面点数不同，大胆演一波说不定能骗过全桌！'
            ],
            tipsEn: [
                'Count to 4! Only 4 copies of each rank exist — if you hold 2 Aces and someone claims 3 Aces, Challenge immediately!',
                'Play truthfully early to bait suspicious friends into falsely challenging you and eating the pile!',
                'Down to your last card? Sometimes a bold bluff sneaks past a timid table!'
            ]
        }
    };

    let currentGame = 'hearts';

    function getLang() {
        return window.HeartsI18n && typeof window.HeartsI18n.getLang === 'function'
            ? window.HeartsI18n.getLang()
            : 'zh';
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function render(gameType) {
        if (gameType && RULES_DATA[gameType]) {
            currentGame = gameType;
        }
        const modal = document.getElementById('rules-guide-modal');
        if (!modal) return;

        const lang = getLang();
        const isZh = lang !== 'en';
        const data = RULES_DATA[currentGame] || RULES_DATA.hearts;

        const titleEl = document.getElementById('rules-guide-title');
        if (titleEl) {
            titleEl.textContent = isZh ? '📖 牌友俱乐部 · 7款玩法规则百科' : '📖 Card Parlor · 7-Game Rules Guide';
        }

        const tabsEl = document.getElementById('rules-guide-tabs');
        if (tabsEl) {
            tabsEl.innerHTML = GAME_ORDER.map(id => {
                const g = RULES_DATA[id];
                const active = id === currentGame ? ' active' : '';
                const label = isZh ? g.nameZh : g.nameEn;
                return `<button type="button" class="rules-tab-btn${active}" data-game="${id}">
                    <span class="rules-tab-icon">${g.icon}</span>
                    <span>${escapeHtml(label)}</span>
                </button>`;
            }).join('');
            tabsEl.querySelectorAll('.rules-tab-btn').forEach(btn => {
                btn.addEventListener('click', () => render(btn.dataset.game));
            });
        }

        const bodyEl = document.getElementById('rules-guide-body');
        if (bodyEl) {
            const tags = isZh ? data.tagsZh : data.tagsEn;
            const steps = isZh ? data.stepsZh : data.stepsEn;
            const scoring = isZh ? data.scoringZh : data.scoringEn;
            const tips = isZh ? data.tipsZh : data.tipsEn;

            bodyEl.innerHTML = `
                <div class="rules-hero">
                    <div class="rules-hero-title">
                        <span class="rules-hero-icon">${data.icon}</span>
                        <h3>${escapeHtml(isZh ? data.nameZh : data.nameEn)}</h3>
                    </div>
                    <div class="rules-tags">
                        ${tags.map(t => `<span class="rules-tag">${escapeHtml(t)}</span>`).join('')}
                    </div>
                    <p class="rules-summary">${escapeHtml(isZh ? data.summaryZh : data.summaryEn)}</p>
                </div>

                <div class="rules-section">
                    <h4>${isZh ? '🎯 怎么玩（1分钟上手）' : '🎯 How to Play'}</h4>
                    <ol class="rules-steps">
                        ${steps.map(s => `<li>${escapeHtml(s)}</li>`).join('')}
                    </ol>
                </div>

                <div class="rules-section">
                    <h4>${isZh ? '📊 牌型与计分规则' : '📊 Scoring & Combos'}</h4>
                    <div class="rules-score-grid">
                        ${scoring.map(([k, v]) => `
                            <div class="rules-score-row">
                                <span class="rules-score-key">${escapeHtml(k)}</span>
                                <span class="rules-score-val">${escapeHtml(v)}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <div class="rules-section rules-tips-box">
                    <h4>${isZh ? '💡 牌桌进阶秘籍' : '💡 Pro Tips'}</h4>
                    <ul class="rules-tips">
                        ${tips.map(t => `<li>${escapeHtml(t)}</li>`).join('')}
                    </ul>
                </div>
            `;
        }

        const playBtn = document.getElementById('rules-guide-play-btn');
        if (playBtn) {
            const lobbyVisible = document.getElementById('lobby-screen')
                && !document.getElementById('lobby-screen').classList.contains('hidden');
            playBtn.classList.toggle('hidden', !lobbyVisible);
            playBtn.textContent = isZh
                ? `🎴 选「${data.nameZh}」建房`
                : `🎴 Select ${data.nameEn} in Lobby`;
            playBtn.onclick = () => {
                if (window.HeartsMultiGame && typeof window.HeartsMultiGame.selectLobbyGameMode === 'function') {
                    window.HeartsMultiGame.selectLobbyGameMode(currentGame);
                }
                close();
            };
        }
    }

    function open(gameType) {
        const modal = document.getElementById('rules-guide-modal');
        if (!modal) return;
        const target = gameType && RULES_DATA[gameType]
            ? gameType
            : (window.HeartsMultiGame && window.HeartsMultiGame.getActiveOrSelectedGame
                ? window.HeartsMultiGame.getActiveOrSelectedGame()
                : currentGame);
        render(target);
        modal.classList.remove('hidden');
    }

    function close() {
        const modal = document.getElementById('rules-guide-modal');
        if (modal) modal.classList.add('hidden');
    }

    document.addEventListener('DOMContentLoaded', () => {
        const closeBtn = document.getElementById('close-rules-guide-btn');
        if (closeBtn) closeBtn.addEventListener('click', close);
        const modal = document.getElementById('rules-guide-modal');
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) close();
            });
        }
    });

    window.HeartsRulesGuide = {
        open,
        close,
        render,
        RULES_DATA
    };
})();
