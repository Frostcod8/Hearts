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

    function renderPlaystyleRadar(playstyle, isZh) {
        if (!playstyle || !playstyle.axes) return null;
        const card = document.createElement('div');
        card.className = 'playstyle-radar-card';

        const header = document.createElement('div');
        header.className = 'playstyle-radar-header';
        const titleEl = document.createElement('div');
        titleEl.className = 'profile-sub-title';
        titleEl.textContent = `📊 ${t('playstyleTitle')}`;
        header.appendChild(titleEl);

        if (playstyle.persona) {
            const personaPill = document.createElement('span');
            personaPill.className = 'playstyle-persona-pill';
            personaPill.textContent = `${playstyle.persona.icon || '♠'} ${isZh ? playstyle.persona.zh : playstyle.persona.en}`;
            header.appendChild(personaPill);
        }
        card.appendChild(header);

        const axesMeta = [
            { key: 'safety', label: t('axisSafety') },
            { key: 'snipe', label: t('axisSnipe') },
            { key: 'moon', label: t('axisMoon') },
            { key: 'guard', label: t('axisGuard') },
            { key: 'clutch', label: t('axisClutch') }
        ];

        const cx = 130;
        const cy = 114;
        const maxR = 72;
        const count = axesMeta.length;

        const polar = (idx, radius) => {
            const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
            return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
        };

        const rings = [0.25, 0.5, 0.75, 1].map(frac => {
            const pts = axesMeta.map((_, i) => polar(i, maxR * frac).map(n => n.toFixed(1)).join(',')).join(' ');
            return `<polygon points="${pts}" fill="none" stroke="rgba(244,206,106,${frac === 1 ? '0.32' : '0.14'})" stroke-width="${frac === 1 ? '1.2' : '0.9'}"/>`;
        }).join('');

        const spokes = axesMeta.map((_, i) => {
            const [x, y] = polar(i, maxR);
            return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.14)" stroke-width="0.9"/>`;
        }).join('');

        const dataPts = axesMeta.map((a, i) => {
            const v = Math.max(10, Math.min(100, Number(playstyle.axes[a.key]) || 50));
            return polar(i, (v / 100) * maxR);
        });
        const polyPoints = dataPts.map(pt => pt.map(n => n.toFixed(1)).join(',')).join(' ');
        const dots = dataPts.map(([x, y]) => (
            `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="#f4ce6a" stroke="#0c2618" stroke-width="1.2"/>`
        )).join('');

        const labels = axesMeta.map((a, i) => {
            const [x, y] = polar(i, maxR + 21);
            const v = Math.round(Number(playstyle.axes[a.key]) || 50);
            const anchor = x < cx - 12 ? 'end' : (x > cx + 12 ? 'start' : 'middle');
            return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="${anchor}" fill="#e2f3e8" font-size="10.5" font-weight="700">${a.label} ${v}</text>`;
        }).join('');

        const svgWrap = document.createElement('div');
        svgWrap.className = 'playstyle-radar-svg-wrap';
        svgWrap.innerHTML = `<svg viewBox="0 0 260 225" class="playstyle-radar-svg" aria-label="${t('playstyleTitle')}">
            <defs>
                <linearGradient id="radarFillGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#f4ce6a" stop-opacity="0.46"/>
                    <stop offset="100%" stop-color="#34d399" stop-opacity="0.34"/>
                </linearGradient>
            </defs>
            ${rings}
            ${spokes}
            <polygon points="${polyPoints}" fill="url(#radarFillGrad)" stroke="#f4ce6a" stroke-width="2" stroke-linejoin="round"/>
            ${dots}
            ${labels}
        </svg>`;
        card.appendChild(svgWrap);
        return card;
    }

    function renderProfileWardrobeAndRivalries({ container, user, token, onUpdated, showToast }) {
        if (!container) return;
        container.innerHTML = '';
        if (!user) {
            container.classList.add('hidden');
            return;
        }

        const isZh = window.HeartsI18n && window.HeartsI18n.getLang() === 'zh';

        // 0. 5-Axis Playstyle Radar Chart
        if (user.playstyle) {
            const radarCard = renderPlaystyleRadar(user.playstyle, isZh);
            if (radarCard) container.appendChild(radarCard);
        }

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
        renderProfileWardrobeAndRivalries,
        renderPlaystyleRadar
    };
})();
