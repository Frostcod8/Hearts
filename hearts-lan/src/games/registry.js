const GAME_CATALOG = {
    hearts: {
        id: 'hearts',
        seatCount: 4,
        icon: '♥',
        nameZh: '红心大战',
        nameEn: 'Hearts',
        shortZh: '红心',
        shortEn: 'Hearts',
        higherScoreWins: false,
        supportsTeamSwap: true,
        defaultTarget: 100
    },
    gongzhu: {
        id: 'gongzhu',
        seatCount: 4,
        icon: '🐷',
        nameZh: '拱猪',
        nameEn: 'Gong Zhu',
        shortZh: '拱猪',
        shortEn: 'Gong Zhu',
        higherScoreWins: true,
        supportsTeamSwap: false,
        defaultTarget: 3 // rounds (1, 3, 5)
    },
    ohhell: {
        id: 'ohhell',
        seatCount: 4,
        icon: '🎯',
        nameZh: '估墩',
        nameEn: 'Oh Hell',
        shortZh: '估墩',
        shortEn: 'Oh Hell',
        higherScoreWins: true,
        supportsTeamSwap: false,
        defaultTarget: 5 // rounds (3, 5, 9)
    },
    spades: {
        id: 'spades',
        seatCount: 4,
        icon: '♠',
        nameZh: '黑桃王',
        nameEn: 'Spades 2v2',
        shortZh: '黑桃王',
        shortEn: 'Spades',
        higherScoreWins: true,
        supportsTeamSwap: true,
        defaultTarget: 200 // points (1, 100, 200, 300)
    },
    bigtwo: {
        id: 'bigtwo',
        seatCount: 4,
        icon: '🃏',
        nameZh: '锄大地',
        nameEn: 'Big Two',
        shortZh: '锄大地',
        shortEn: 'Big Two',
        higherScoreWins: true,
        supportsTeamSwap: false,
        defaultTarget: 3 // rounds (1, 3, 5)
    },
    doudizhu: {
        id: 'doudizhu',
        seatCount: 3,
        icon: '👑',
        nameZh: '斗地主',
        nameEn: 'Dou Dizhu',
        shortZh: '斗地主',
        shortEn: 'Dou Dizhu',
        higherScoreWins: true,
        supportsTeamSwap: false,
        defaultTarget: 3 // rounds (1, 3, 5)
    },
    cheat: {
        id: 'cheat',
        seatCount: 4,
        icon: '🤥',
        nameZh: '吹牛牌',
        nameEn: 'Cheat / Liar',
        shortZh: '吹牛牌',
        shortEn: 'Cheat',
        higherScoreWins: true,
        supportsTeamSwap: false,
        defaultTarget: 1 // rounds (1, 3)
    }
};

const VALID_GAME_TYPES = Object.keys(GAME_CATALOG);

function normalizeGameType(value) {
    if (typeof value === 'string' && GAME_CATALOG[value]) {
        return value;
    }
    return 'hearts';
}

function getGameMeta(gameType) {
    return GAME_CATALOG[normalizeGameType(gameType)];
}

module.exports = {
    GAME_CATALOG,
    VALID_GAME_TYPES,
    normalizeGameType,
    getGameMeta
};
