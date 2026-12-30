(function () {
    const CARD_BACK_CATALOG = [
        { id: 'classic', zh: '经典皇家蓝', en: 'Royal Blue', reqZh: '默认解锁', reqEn: 'Default' },
        { id: 'crimson_royal', zh: '绯红礼赞', en: 'Crimson Royal', reqZh: '5胜解锁', reqEn: '5 Wins' },
        { id: 'amethyst_queen', zh: '紫晶黑桃Q', en: 'Amethyst Queen', reqZh: '15胜 / 喂10猪', reqEn: '15W / 10 Q♠' },
        { id: 'starlight_gold', zh: '星辉鎏金', en: 'Starlight Gold', reqZh: '5射月 / 1450分', reqEn: '5 Moons / 1450' }
    ];

    const AVATAR_FRAME_CATALOG = [
        { id: 'default', zh: '默认框', en: 'Default', reqZh: '默认解锁', reqEn: 'Default' },
        { id: 'emerald', zh: '翡翠环', en: 'Emerald', reqZh: '3胜解锁', reqEn: '3 Wins' },
        { id: 'gold', zh: '荣耀金框', en: 'Gold Frame', reqZh: '10胜 / 1350分', reqEn: '10W / 1350' },
        { id: 'grandmaster', zh: '宗师流光', en: 'Grandmaster', reqZh: '1500分 / 10射月', reqEn: '1500 / 10 Moons' }
    ];

    function t(key, vars) {
        return window.HeartsI18n ? window.HeartsI18n.t(key, vars) : key;
    }

    async function equipCosmetic({ token, cardBack, avatarFrame, onUpdated, showToast }) {
        if (!token) return;
        try {
            const res = await fetch('/api/updateCosmetics', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ cardBack, avatarFrame })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                if (typeof showToast === 'function') showToast(t('wardrobeSavedToast'), 'success');
                if (typeof onUpdated === 'function') onUpdated(data.cosmetics);
            } else if (typeof showToast === 'function') {
                showToast(data.error || 'Failed to update style', 'warning');
            }
        } catch (err) {
            if (typeof showToast === 'function') showToast(t('networkError'), 'error');
        }
    }

    function renderProfileWardrobeAndRivalries({ container, user, token, onUpdated, showToast }) {
        if (!container) return;
        container.innerHTML = '';
        if (!user) {
            container.classList.add('hidden');
            return;
        }

        const isZh = window.HeartsI18n && window.HeartsI18n.getLang() === 'zh';
        const cosmetics = user.cosmetics || {
            cardBack: 'classic',
            avatarFrame: 'default',
            unlockedCardBacks: ['classic'],
            unlockedAvatarFrames: ['default']
        };
        const unlockedBacks = new Set(cosmetics.unlockedCardBacks || ['classic']);
        const unlockedFrames = new Set(cosmetics.unlockedAvatarFrames || ['default']);

        // 1. Card Back Wardrobe
        const backCard = document.createElement('div');
        backCard.className = 'profile-cosmetics-card';
        const backTitle = document.createElement('div');
        backTitle.className = 'profile-sub-title';
        backTitle.textContent = `${t('profileCosmetics')} · ${t('cardBackLabel')}`;
        backCard.appendChild(backTitle);

        const backGrid = document.createElement('div');
        backGrid.className = 'wardrobe-grid';
        CARD_BACK_CATALOG.forEach(item => {
            const isUnlocked = unlockedBacks.has(item.id);
            const isEquipped = cosmetics.cardBack === item.id;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `wardrobe-item ${isEquipped ? 'equipped' : ''} ${isUnlocked ? '' : 'locked'}`;
            btn.disabled = !isUnlocked;

            if (window.HeartsCardArt) {
                const thumb = document.createElement('span');
                thumb.className = 'cosmetic-cardback-preview';
                thumb.innerHTML = window.HeartsCardArt.getCardBackSvg('cosmetic-cb-svg', item.id);
                btn.appendChild(thumb);
            }

            const meta = document.createElement('span');
            meta.className = 'wardrobe-item-meta';
            const nameEl = document.createElement('strong');
            nameEl.textContent = isZh ? item.zh : item.en;
            const subEl = document.createElement('small');
            subEl.textContent = isEquipped
                ? t('wardrobeEquipped')
                : (isUnlocked ? t('wardrobeClickEquip') : `🔒 ${isZh ? item.reqZh : item.reqEn}`);
            meta.appendChild(nameEl);
            meta.appendChild(subEl);
            btn.appendChild(meta);

            if (isUnlocked && !isEquipped) {
                btn.addEventListener('click', () => {
                    equipCosmetic({
                        token,
                        cardBack: item.id,
                        avatarFrame: cosmetics.avatarFrame,
                        onUpdated,
                        showToast
                    });
                });
            }
            backGrid.appendChild(btn);
        });
        backCard.appendChild(backGrid);
        container.appendChild(backCard);

        // 2. Avatar Frame Wardrobe
        const frameCard = document.createElement('div');
        frameCard.className = 'profile-cosmetics-card';
        const frameTitle = document.createElement('div');
        frameTitle.className = 'profile-sub-title';
        frameTitle.textContent = `${t('profileCosmetics')} · ${t('avatarFrameLabel')}`;
        frameCard.appendChild(frameTitle);

        const frameGrid = document.createElement('div');
        frameGrid.className = 'wardrobe-grid';
        AVATAR_FRAME_CATALOG.forEach(item => {
            const isUnlocked = unlockedFrames.has(item.id);
            const isEquipped = cosmetics.avatarFrame === item.id;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `wardrobe-item ${isEquipped ? 'equipped' : ''} ${isUnlocked ? '' : 'locked'}`;
            btn.disabled = !isUnlocked;

            const dot = document.createElement('span');
            dot.className = `frame-swatch frame-swatch-${item.id}`;
            btn.appendChild(dot);

            const meta = document.createElement('span');
            meta.className = 'wardrobe-item-meta';
            const nameEl = document.createElement('strong');
            nameEl.textContent = isZh ? item.zh : item.en;
            const subEl = document.createElement('small');
            subEl.textContent = isEquipped
                ? t('wardrobeEquipped')
                : (isUnlocked ? t('wardrobeClickEquip') : `🔒 ${isZh ? item.reqZh : item.reqEn}`);
            meta.appendChild(nameEl);
            meta.appendChild(subEl);
            btn.appendChild(meta);

            if (isUnlocked && !isEquipped) {
                btn.addEventListener('click', () => {
                    equipCosmetic({
                        token,
                        cardBack: cosmetics.cardBack,
                        avatarFrame: item.id,
                        onUpdated,
                        showToast
                    });
                });
            }
            frameGrid.appendChild(btn);
        });
        frameCard.appendChild(frameGrid);
        container.appendChild(frameCard);

        // 3. Personal Rivalry Summary
        const riv = user.rivalries;
        if (riv && ((riv.fedMostTo && riv.fedMostTo.length) || (riv.fedMostBy && riv.fedMostBy.length))) {
            const rivBlock = document.createElement('div');
            rivBlock.className = 'profile-rivalry-card';
            const rTitle = document.createElement('div');
            rTitle.className = 'profile-sub-title';
            rTitle.textContent = t('profileRivalries');
            rivBlock.appendChild(rTitle);

            if (riv.fedMostTo && riv.fedMostTo.length) {
                const top = riv.fedMostTo[0];
                const p = document.createElement('div');
                p.className = 'rivalry-line';
                p.textContent = `😈 ${t('fedToLabel')}: ${top.opponent} (♠Q×${top.qs_fed}, ♥×${top.hearts_fed})`;
                rivBlock.appendChild(p);
            }
            if (riv.fedMostBy && riv.fedMostBy.length) {
                const top = riv.fedMostBy[0];
                const p = document.createElement('div');
                p.className = 'rivalry-line';
                p.textContent = `🎯 ${t('fedByLabel')}: ${top.opponent} (♠Q×${top.qs_fed}, ♥×${top.hearts_fed})`;
                rivBlock.appendChild(p);
            }
            container.appendChild(rivBlock);
        }

        container.classList.remove('hidden');
    }

    window.HeartsWardrobe = {
        renderProfileWardrobeAndRivalries
    };
})();
