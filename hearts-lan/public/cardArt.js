(function () {
    // Classic French-deck sculpted suit paths in a 24x24 viewBox
    const SUIT_PATHS = {
        S: 'M12 2.2C9.1 6.4 4.2 9.8 4.2 14.3c0 2.7 2 4.6 4.4 4.6 1.4 0 2.5-.6 3.1-1.5-.1 1.6-.7 3.1-2.1 4.4h4.8c-1.4-1.3-2-2.8-2.1-4.4.6.9 1.7 1.5 3.1 1.5 2.4 0 4.4-1.9 4.4-4.6 0-4.5-4.9-7.9-7.8-12.1z',
        H: 'M12 21.4C10.5 19.9 3.6 14.5 3.6 9.1c0-3 2.3-5.3 5-5.3 1.7 0 2.9.9 3.4 2.1.5-1.2 1.7-2.1 3.4-2.1 2.7 0 5 2.3 5 5.3 0 5.4-6.9 10.8-8.4 12.3z',
        D: 'M12 2.2C14.3 6.2 16.9 9.5 20.6 12c-3.7 2.5-6.3 5.8-8.6 9.8-2.3-4-4.9-7.3-8.6-9.8 3.7-2.5 6.3-5.8 8.6-9.8z',
        C: 'M12 3.1a3.65 3.65 0 0 0-3.65 3.65c0 1.25.63 2.35 1.58 3a3.7 3.7 0 0 0-5.43 3.27A3.7 3.7 0 0 0 8.2 16.7c1.25 0 2.36-.62 3.03-1.57-.12 1.9-.7 3.65-2.08 5.27h5.7c-1.38-1.62-1.96-3.37-2.08-5.27.67.95 1.78 1.57 3.03 1.57a3.7 3.7 0 0 0 3.7-3.68 3.7 3.7 0 0 0-5.43-3.27c.95-.65 1.58-1.75 1.58-3A3.65 3.65 0 0 0 12 3.1z',
        J: 'M12 2l2.6 6.2L21 9.1l-4.9 4.3 1.5 6.6L12 16.6 6.4 20l1.5-6.6L3 9.1l6.4-.9L12 2z'
    };

    const SUIT_COLORS = {
        S: { main: '#1a202c', accent: '#39465e', royalBg: '#eef1f6', trim: '#b89443' },
        C: { main: '#1a202c', accent: '#2f4538', royalBg: '#eef3f0', trim: '#b89443' },
        H: { main: '#c82333', accent: '#8e1522', royalBg: '#fdf2f3', trim: '#c79b3b' },
        D: { main: '#c82333', accent: '#b8421b', royalBg: '#fdf5ee', trim: '#c79b3b' },
        J: { main: '#c82333', accent: '#1e293b', royalBg: '#fff8e6', trim: '#d4a644' }
    };

    // Classic poker pip positions in 80x120 inner stage: [x, y, inverted]
    const PIP_LAYOUTS = {
        '2': [[40, 22, false], [40, 98, true]],
        '3': [[40, 20, false], [40, 60, false], [40, 100, true]],
        '4': [[23, 22, false], [57, 22, false], [23, 98, true], [57, 98, true]],
        '5': [[23, 22, false], [57, 22, false], [40, 60, false], [23, 98, true], [57, 98, true]],
        '6': [[23, 20, false], [57, 20, false], [23, 60, false], [57, 60, false], [23, 100, true], [57, 100, true]],
        '7': [[23, 20, false], [57, 20, false], [40, 40, false], [23, 60, false], [57, 60, false], [23, 100, true], [57, 100, true]],
        '8': [[23, 20, false], [57, 20, false], [40, 40, false], [23, 60, false], [57, 60, false], [40, 80, true], [23, 100, true], [57, 100, true]],
        '9': [[23, 18, false], [57, 18, false], [23, 46, false], [57, 46, false], [40, 60, false], [23, 74, true], [57, 74, true], [23, 102, true], [57, 102, true]],
        '10': [[23, 18, false], [57, 18, false], [40, 32, false], [23, 46, false], [57, 46, false], [23, 74, true], [57, 74, true], [40, 88, true], [23, 102, true], [57, 102, true]]
    };

    const artCache = new Map();

    function suitPipSvg(suit, className = 'corner-pip') {
        const d = SUIT_PATHS[suit] || '';
        return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="currentColor"/></svg>`;
    }

    function renderPipAt(suit, x, y, size, inverted, fill) {
        const d = SUIT_PATHS[suit] || '';
        const scale = (size / 24).toFixed(3);
        const rot = inverted ? ' rotate(180)' : '';
        return `<g transform="translate(${x} ${y})${rot} scale(${scale}) translate(-12 -12)"><path d="${d}" fill="${fill}"/></g>`;
    }

    function renderNumberCardArt(suit, rank) {
        const palette = SUIT_COLORS[suit] || SUIT_COLORS.S;
        const coords = PIP_LAYOUTS[rank] || [[40, 60, false]];
        const pipSize = coords.length >= 9 ? 17.5 : (coords.length >= 6 ? 19.5 : 22);
        const pipsMarkup = coords
            .map(([x, y, inv]) => renderPipAt(suit, x, y, pipSize, inv, palette.main))
            .join('');

        return `<svg class="card-face-svg pip-face-svg" viewBox="0 0 80 120" aria-hidden="true">
            <rect x="4" y="4" width="72" height="112" rx="5" fill="none" stroke="${palette.trim}" stroke-opacity="0.22" stroke-width="1"/>
            ${pipsMarkup}
        </svg>`;
    }

    function renderAceArt(suit) {
        const palette = SUIT_COLORS[suit] || SUIT_COLORS.S;
        const d = SUIT_PATHS[suit];

        if (suit === 'S') {
            // Iconic ornate Ace of Spades medallion
            return `<svg class="card-face-svg ace-face-svg" viewBox="0 0 80 120" aria-hidden="true">
                <rect x="4" y="4" width="72" height="112" rx="5" fill="none" stroke="#c7a048" stroke-opacity="0.48" stroke-width="1.2"/>
                <rect x="7" y="7" width="66" height="106" rx="3" fill="none" stroke="#1a202c" stroke-opacity="0.12" stroke-width="0.8"/>
                <circle cx="40" cy="60" r="29" fill="#faf7ee" stroke="#c7a048" stroke-width="1.4"/>
                <circle cx="40" cy="60" r="24.5" fill="none" stroke="#1a202c" stroke-opacity="0.22" stroke-width="0.9" stroke-dasharray="2.5 2"/>
                <path d="M40 24 L43 29 L40 31 L37 29 Z M40 96 L43 91 L40 89 L37 91 Z M10 60 L15 57 L17 60 L15 63 Z M70 60 L65 57 L63 60 L65 63 Z" fill="#c7a048"/>
                <g transform="translate(40 60) scale(1.95) translate(-12 -12)">
                    <path d="${d}" fill="#171d28"/>
                    <path d="M12 5.4c-1.8 2.8-4.7 5.2-4.7 8.1 0 1.4 1 2.4 2.3 2.4.9 0 1.7-.5 2.4-1.3.7.8 1.5 1.3 2.4 1.3 1.3 0 2.3-1 2.3-2.4 0-2.9-2.9-5.3-4.7-8.1z" fill="none" stroke="#e5c46b" stroke-width="0.85" stroke-opacity="0.85"/>
                </g>
            </svg>`;
        }

        return `<svg class="card-face-svg ace-face-svg" viewBox="0 0 80 120" aria-hidden="true">
            <rect x="4" y="4" width="72" height="112" rx="5" fill="none" stroke="${palette.trim}" stroke-opacity="0.38" stroke-width="1.1"/>
            <circle cx="40" cy="60" r="26" fill="${palette.royalBg}" stroke="${palette.trim}" stroke-width="1.2" stroke-opacity="0.72"/>
            <circle cx="40" cy="60" r="21.5" fill="none" stroke="${palette.main}" stroke-opacity="0.16" stroke-width="0.8"/>
            <circle cx="40" cy="31" r="1.7" fill="${palette.trim}"/>
            <circle cx="40" cy="89" r="1.7" fill="${palette.trim}"/>
            <g transform="translate(40 60) scale(1.8) translate(-12 -12)">
                <path d="${d}" fill="${palette.main}"/>
            </g>
        </svg>`;
    }

    let svgUid = 0;

    function nextUid(prefix) {
        svgUid += 1;
        return `${prefix}_${svgUid}`;
    }

    function renderQueenOfSpadesArt() {
        const sPath = SUIT_PATHS.S;
        const bgId = nextUid('qsBg');
        const goldId = nextUid('qsGold');
        return `<svg class="card-face-svg court-face-svg qs-royal-svg" viewBox="0 0 80 120" aria-hidden="true">
            <defs>
                <linearGradient id="${bgId}" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#2c1d4a"/>
                    <stop offset="55%" stop-color="#1b1433"/>
                    <stop offset="100%" stop-color="#120d24"/>
                </linearGradient>
                <linearGradient id="${goldId}" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#fff0b8"/>
                    <stop offset="45%" stop-color="#e3b64f"/>
                    <stop offset="100%" stop-color="#a8791d"/>
                </linearGradient>
            </defs>
            <rect x="3" y="3" width="74" height="114" rx="6" fill="url(#${bgId})" stroke="url(#${goldId})" stroke-width="2"/>
            <rect x="6.5" y="6.5" width="67" height="107" rx="3.5" fill="none" stroke="#e5c369" stroke-opacity="0.45" stroke-width="0.9"/>
            <!-- Starlight dust -->
            <circle cx="15" cy="18" r="1.2" fill="#fce8a6" opacity="0.8"/>
            <circle cx="65" cy="21" r="1.4" fill="#fce8a6" opacity="0.75"/>
            <circle cx="63" cy="98" r="1.2" fill="#d4b3ff" opacity="0.7"/>
            <circle cx="16" cy="95" r="1.1" fill="#d4b3ff" opacity="0.65"/>
            <!-- Royal Mantle / Shoulders -->
            <path d="M12 110 C13 84 23 73 40 73 C57 73 67 84 68 110 Z" fill="#3b2263" stroke="url(#${goldId})" stroke-width="1.5"/>
            <path d="M22 110 C24 91 31 82 40 82 C49 82 56 91 58 110 Z" fill="#21143a"/>
            <!-- High Lace Elizabethan Collar -->
            <path d="M22 76 Q14 58 26 52 L40 66 L54 52 Q66 58 58 76 Z" fill="#e9ddf7" fill-opacity="0.9" stroke="url(#${goldId})" stroke-width="1.1"/>
            <!-- Flowing Royal Hair -->
            <path d="M25 46 C22 57 23 68 29 73 L51 73 C57 68 58 57 55 46 C53 36 27 36 25 46 Z" fill="#171126"/>
            <!-- Sculpted Porcelain Face Silhouette -->
            <ellipse cx="40" cy="52" rx="11.5" ry="13.5" fill="#f7e3d4" stroke="#d5a67b" stroke-width="0.8"/>
            <!-- Subtle royal eyes & lips -->
            <path d="M34.5 51.5 Q36.5 50.2 38.2 51.5 M41.8 51.5 Q43.5 50.2 45.5 51.5" fill="none" stroke="#2c1d4a" stroke-width="1.3" stroke-linecap="round"/>
            <path d="M37.5 58.2 Q40 60 42.5 58.2" fill="none" stroke="#b91c3a" stroke-width="1.4" stroke-linecap="round"/>
            <!-- Imperial Crown / Tiara -->
            <path d="M26 42 L24 27 L33 34 L40 20 L47 34 L56 27 L54 42 Z" fill="url(#${goldId})" stroke="#7a5410" stroke-width="0.9" stroke-linejoin="round"/>
            <circle cx="40" cy="31" r="2.6" fill="#d91e48" stroke="#fff3c4" stroke-width="0.8"/>
            <circle cx="31" cy="36" r="1.6" fill="#a855f7"/>
            <circle cx="49" cy="36" r="1.6" fill="#a855f7"/>
            <!-- Ornate Chest Spade Crest -->
            <g transform="translate(40 96) scale(1.08) translate(-12 -12)">
                <path d="${sPath}" fill="url(#${goldId})" stroke="#120d24" stroke-width="0.9"/>
            </g>
            <!-- Crown Corner Badges -->
            <path d="M12 10 L14.5 13.5 L12 17 L9.5 13.5 Z M68 103 L70.5 106.5 L68 110 L65.5 106.5 Z" fill="#e3b64f"/>
        </svg>`;
    }

    function renderJackOfDiamondsBonusArt() {
        const dPath = SUIT_PATHS.D;
        const bgId = nextUid('jdBg');
        const emId = nextUid('jdEm');
        return `<svg class="card-face-svg court-face-svg jd-bonus-svg" viewBox="0 0 80 120" aria-hidden="true">
            <defs>
                <linearGradient id="${bgId}" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#fff8e1"/>
                    <stop offset="100%" stop-color="#f3dfaa"/>
                </linearGradient>
                <linearGradient id="${emId}" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#229954"/>
                    <stop offset="100%" stop-color="#115932"/>
                </linearGradient>
            </defs>
            <rect x="3" y="3" width="74" height="114" rx="6" fill="url(#${bgId})" stroke="#d4a029" stroke-width="2"/>
            <rect x="6.5" y="6.5" width="67" height="107" rx="3.5" fill="none" stroke="#1e7e46" stroke-opacity="0.35" stroke-width="0.9"/>
            <!-- Sunburst Aura -->
            <circle cx="40" cy="48" r="24" fill="#ffe082" opacity="0.45"/>
            <!-- Emerald Tunic & Gold Cape -->
            <path d="M13 110 C15 84 24 74 40 74 C56 74 65 84 67 110 Z" fill="url(#${emId})" stroke="#c79524" stroke-width="1.5"/>
            <path d="M30 76 L40 90 L50 76" fill="none" stroke="#ffe082" stroke-width="2.2" stroke-linecap="round"/>
            <!-- Cavalier Plumed Hat -->
            <path d="M47 28 C58 17 67 22 61 33 C57 38 51 35 47 32 Z" fill="#d93829"/>
            <path d="M23 41 C24 27 54 25 57 41 Z" fill="#186a3b" stroke="#d4a029" stroke-width="1.2"/>
            <rect x="21" y="39" width="38" height="4.5" rx="2.2" fill="#e2b43b"/>
            <!-- Portrait Face -->
            <ellipse cx="40" cy="54" rx="11" ry="12.5" fill="#fbe4d0" stroke="#c89468" stroke-width="0.8"/>
            <circle cx="36" cy="53" r="1.3" fill="#1d2b24"/>
            <circle cx="44" cy="53" r="1.3" fill="#1d2b24"/>
            <path d="M36.5 59.5 Q40 62 43.5 59.5" fill="none" stroke="#9e3b24" stroke-width="1.4" stroke-linecap="round"/>
            <!-- Gleaming Diamond Shield & -10 Tag -->
            <g transform="translate(40 94) scale(1.05) translate(-12 -12)">
                <path d="${dPath}" fill="#d32f2f" stroke="#fff8e1" stroke-width="1.4"/>
            </g>
            <rect x="46" y="10" width="24" height="13" rx="6.5" fill="#146c3a"/>
            <text x="58" y="19.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="#fff8d6" font-family="sans-serif">-10</text>
        </svg>`;
    }

    function renderCourtCardArt(suit, rank, options = {}) {
        if (suit === 'S' && rank === 'Q') {
            return renderQueenOfSpadesArt();
        }
        if (suit === 'D' && rank === 'J' && options.jackOfDiamonds) {
            return renderJackOfDiamondsBonusArt();
        }

        const isRed = suit === 'H' || suit === 'D';
        const palette = SUIT_COLORS[suit] || SUIT_COLORS.S;
        const robePrimary = isRed ? '#b82534' : '#243554';
        const robeSecondary = isRed ? '#7d1622' : '#162136';
        const gold = '#d4a644';
        const suitPath = SUIT_PATHS[suit];

        let headgear = '';
        let accentProp = '';
        let faceExtra = '';

        if (rank === 'K') {
            headgear = `
                <path d="M24 41 L22 25 L31 32 L40 19 L49 32 L58 25 L56 41 Z" fill="${gold}" stroke="#876114" stroke-width="1" stroke-linejoin="round"/>
                <rect x="24" y="38.5" width="32" height="4" rx="1.5" fill="${robePrimary}" stroke="#876114" stroke-width="0.7"/>
                <circle cx="40" cy="29" r="2.2" fill="${isRed ? '#ffd54f' : '#e53935'}"/>
            `;
            faceExtra = `
                <path d="M31 59 C33 67 47 67 49 59 C46 62.5 34 62.5 31 59 Z" fill="${isRed ? '#6b4226' : '#374151'}"/>
                <path d="M35 58 Q40 56.5 45 58" fill="none" stroke="${isRed ? '#5c361d' : '#26303d'}" stroke-width="1.8" stroke-linecap="round"/>
            `;
            accentProp = `
                <line x1="62" y1="26" x2="62" y2="78" stroke="${gold}" stroke-width="2.2" stroke-linecap="round"/>
                <circle cx="62" cy="24" r="3.4" fill="${gold}" stroke="${robePrimary}" stroke-width="1"/>
            `;
        } else if (rank === 'Q') {
            headgear = `
                <path d="M26 42 C24 54 25 65 30 70 L50 70 C55 65 56 54 54 42 C52 34 28 34 26 42 Z" fill="${isRed ? '#6e3b1e' : '#252a38'}"/>
                <path d="M27 40 L26 28 L34 34 L40 22 L46 34 L54 28 L53 40 Z" fill="${gold}" stroke="#8a6315" stroke-width="0.9" stroke-linejoin="round"/>
                <circle cx="40" cy="31" r="2.1" fill="${isRed ? '#ff6b6b' : '#60a5fa'}"/>
            `;
            faceExtra = `
                <path d="M37.5 58.2 Q40 60 42.5 58.2" fill="none" stroke="#c0263c" stroke-width="1.4" stroke-linecap="round"/>
            `;
            accentProp = `
                <circle cx="18" cy="64" r="4.6" fill="${isRed ? '#e11d48' : '#d4a644'}" stroke="#fff" stroke-width="1"/>
                <line x1="18" y1="68.5" x2="22" y2="82" stroke="#2d7a47" stroke-width="1.6"/>
            `;
        } else {
            // Jack
            headgear = `
                <path d="M48 27 C57 18 65 22 60 31 C56 35 51 33 48 30 Z" fill="${isRed ? '#e0a938' : '#c82333'}"/>
                <path d="M24 41 C26 28 52 26 56 41 Z" fill="${robePrimary}" stroke="${gold}" stroke-width="1.1"/>
                <rect x="22" y="39" width="36" height="4" rx="2" fill="${gold}"/>
            `;
            faceExtra = `
                <path d="M37 59 Q40 61 43 59" fill="none" stroke="#9e422c" stroke-width="1.4" stroke-linecap="round"/>
            `;
            accentProp = `
                <line x1="17" y1="24" x2="17" y2="82" stroke="#7d8a99" stroke-width="2" stroke-linecap="round"/>
                <path d="M17 24 L25 32 L17 38 Z" fill="${gold}" stroke="#6c5216" stroke-width="0.7"/>
            `;
        }

        return `<svg class="card-face-svg court-face-svg" viewBox="0 0 80 120" aria-hidden="true">
            <rect x="3.5" y="3.5" width="73" height="113" rx="5.5" fill="${palette.royalBg}" stroke="${gold}" stroke-width="1.6"/>
            <rect x="6.5" y="6.5" width="67" height="107" rx="3" fill="none" stroke="${gold}" stroke-opacity="0.4" stroke-width="0.8"/>
            ${accentProp}
            <!-- Royal Shoulders & Cloak -->
            <path d="M12 111 C14 84 23 73 40 73 C57 73 66 84 68 111 Z" fill="${robePrimary}" stroke="${gold}" stroke-width="1.3"/>
            <path d="M24 111 C26 91 32 82 40 82 C48 82 54 91 56 111 Z" fill="${robeSecondary}"/>
            <!-- Ermine Collar Trim -->
            <path d="M27 74 Q40 84 53 74" fill="none" stroke="#fffdf7" stroke-width="4" stroke-linecap="round"/>
            <path d="M27 74 Q40 84 53 74" fill="none" stroke="${gold}" stroke-width="1.2" stroke-linecap="round"/>
            ${headgear}
            <!-- Face -->
            <ellipse cx="40" cy="53" rx="11" ry="12.5" fill="#fae2ce" stroke="#cfa17b" stroke-width="0.8"/>
            <circle cx="36" cy="52" r="1.25" fill="#1f2937"/>
            <circle cx="44" cy="52" r="1.25" fill="#1f2937"/>
            ${faceExtra}
            <!-- Royal Chest Suit Crest -->
            <circle cx="40" cy="96" r="10.5" fill="#fffdf8" stroke="${gold}" stroke-width="1.1"/>
            <g transform="translate(40 96) scale(0.72) translate(-12 -12)">
                <path d="${suitPath}" fill="${palette.main}"/>
            </g>
        </svg>`;
    }

    function renderJokerArt(isRed) {
        const bgId = nextUid(isRed ? 'jkRedBg' : 'jkBlkBg');
        const goldId = nextUid(isRed ? 'jkRedTrim' : 'jkBlkTrim');
        const bgTop = isRed ? '#7f1224' : '#1b263b';
        const bgMid = isRed ? '#4b0915' : '#0f172a';
        const bgBot = isRed ? '#27050c' : '#070b14';
        const trim1 = isRed ? '#fff0b3' : '#e2e8f0';
        const trim2 = isRed ? '#e3b341' : '#94a3b8';
        const trim3 = isRed ? '#a87216' : '#475569';
        const hatLeft = isRed ? '#d92638' : '#334155';
        const hatMid = isRed ? '#f59e0b' : '#64748b';
        const hatRight = isRed ? '#b91c2e' : '#1e293b';
        const collar = isRed ? '#fef3c7' : '#e2e8f0';
        const crestColor = isRed ? '#ffd54f' : '#cbd5e1';
        const label = isRed ? '大王' : '小王';

        return `<svg class="card-face-svg court-face-svg joker-face-svg" viewBox="0 0 80 120" aria-hidden="true">
            <defs>
                <linearGradient id="${bgId}" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="${bgTop}"/>
                    <stop offset="55%" stop-color="${bgMid}"/>
                    <stop offset="100%" stop-color="${bgBot}"/>
                </linearGradient>
                <linearGradient id="${goldId}" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="${trim1}"/>
                    <stop offset="50%" stop-color="${trim2}"/>
                    <stop offset="100%" stop-color="${trim3}"/>
                </linearGradient>
            </defs>
            <rect x="3" y="3" width="74" height="114" rx="6" fill="url(#${bgId})" stroke="url(#${goldId})" stroke-width="2"/>
            <rect x="6.5" y="6.5" width="67" height="107" rx="3.5" fill="none" stroke="${trim2}" stroke-opacity="0.45" stroke-width="0.9"/>
            <!-- Starlight aura -->
            <circle cx="40" cy="48" r="23" fill="${crestColor}" opacity="0.14"/>
            <circle cx="16" cy="20" r="1.4" fill="${trim1}" opacity="0.85"/>
            <circle cx="64" cy="20" r="1.4" fill="${trim1}" opacity="0.85"/>
            <circle cx="17" cy="96" r="1.2" fill="${trim2}" opacity="0.7"/>
            <circle cx="63" cy="96" r="1.2" fill="${trim2}" opacity="0.7"/>
            <!-- Jester Tunic -->
            <path d="M13 108 C15 84 24 75 40 75 C56 75 65 84 67 108 Z" fill="${hatLeft}" stroke="url(#${goldId})" stroke-width="1.4"/>
            <path d="M24 77 L32 89 L40 79 L48 89 L56 77" fill="${collar}" stroke="url(#${goldId})" stroke-width="1.1" stroke-linejoin="round"/>
            <!-- Three-Peak Jester Hat with Bells -->
            <path d="M26 45 C18 32 13 24 19 19 C25 22 30 30 34 39 Z" fill="${hatLeft}" stroke="url(#${goldId})" stroke-width="1"/>
            <path d="M54 45 C62 32 67 24 61 19 C55 22 50 30 46 39 Z" fill="${hatRight}" stroke="url(#${goldId})" stroke-width="1"/>
            <path d="M32 41 C34 24 46 24 48 41 Z" fill="${hatMid}" stroke="url(#${goldId})" stroke-width="1"/>
            <circle cx="18" cy="19" r="3" fill="url(#${goldId})"/>
            <circle cx="40" cy="18" r="3.4" fill="url(#${goldId})"/>
            <circle cx="62" cy="19" r="3" fill="url(#${goldId})"/>
            <!-- Face & Mischievous Mask -->
            <ellipse cx="40" cy="54" rx="11.5" ry="13" fill="#fce8d5" stroke="${trim2}" stroke-width="0.9"/>
            <path d="M29 51 Q34.5 47.5 40 51.5 Q45.5 47.5 51 51 Q48 56.5 40 55 Q32 56.5 29 51 Z" fill="${isRed ? '#991b1b' : '#1e293b'}" fill-opacity="0.88"/>
            <circle cx="35.5" cy="52" r="1.4" fill="#fffdf7"/>
            <circle cx="44.5" cy="52" r="1.4" fill="#fffdf7"/>
            <path d="M35.5 60 Q40 64 44.5 60" fill="none" stroke="${isRed ? '#c81e32' : '#334155'}" stroke-width="1.6" stroke-linecap="round"/>
            <!-- Bottom Royal Label Ribbon -->
            <rect x="20" y="92" width="40" height="14" rx="7" fill="rgba(0,0,0,0.45)" stroke="url(#${goldId})" stroke-width="1"/>
            <text x="40" y="102" text-anchor="middle" font-size="9.5" font-weight="800" fill="${trim1}" font-family="sans-serif">${label}</text>
        </svg>`;
    }

    function getCardFaceSvg(card, options = {}) {
        if (card.suit === 'J') {
            return renderJokerArt(card.rank === 'R');
        }
        const isGradientSpecial = (card.suit === 'S' && card.rank === 'Q')
            || (card.suit === 'D' && card.rank === 'J' && options.jackOfDiamonds);
        if (isGradientSpecial) {
            return renderCourtCardArt(card.suit, card.rank, options);
        }

        const cacheKey = `${card.suit}-${card.rank}`;
        if (artCache.has(cacheKey)) {
            return artCache.get(cacheKey);
        }

        let svg = '';
        if (card.rank === 'A') {
            svg = renderAceArt(card.suit);
        } else if (card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') {
            svg = renderCourtCardArt(card.suit, card.rank, options);
        } else {
            svg = renderNumberCardArt(card.suit, card.rank);
        }

        artCache.set(cacheKey, svg);
        return svg;
    }

    const CARD_BACK_THEMES = {
        classic: {
            bg1: '#285194',
            bg2: '#12274d',
            border: '#c8b996',
            trim: '#e4c26b',
            centerFill: '#1a3769',
            centerGem: '#f0d383',
            stars: false
        },
        crimson_royal: {
            bg1: '#8e1b2d',
            bg2: '#420914',
            border: '#dfbe75',
            trim: '#f5d27b',
            centerFill: '#5d0f1d',
            centerGem: '#ffe082',
            stars: false
        },
        amethyst_queen: {
            bg1: '#5b2886',
            bg2: '#230d3d',
            border: '#d6b4f5',
            trim: '#f0c969',
            centerFill: '#341357',
            centerGem: '#f6d365',
            stars: true
        },
        starlight_gold: {
            bg1: '#1e293b',
            bg2: '#090d16',
            border: '#f4ce6a',
            trim: '#ffe082',
            centerFill: '#111827',
            centerGem: '#ffd54f',
            stars: true
        }
    };

    function getCardBackSvg(className = 'card-back-svg', styleId = 'classic') {
        const theme = CARD_BACK_THEMES[styleId] || CARD_BACK_THEMES.classic;
        const gradId = nextUid('cbGrad');
        const starNodes = theme.stars
            ? `<circle cx="11" cy="12" r="1.1" fill="${theme.trim}" opacity="0.9"/>
               <circle cx="29" cy="12" r="1.1" fill="${theme.trim}" opacity="0.9"/>
               <circle cx="11" cy="44" r="1.1" fill="${theme.trim}" opacity="0.9"/>
               <circle cx="29" cy="44" r="1.1" fill="${theme.trim}" opacity="0.9"/>`
            : '';
        return `<svg class="${className}" viewBox="0 0 40 56" aria-hidden="true">
            <defs>
                <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="${theme.bg1}"/>
                    <stop offset="100%" stop-color="${theme.bg2}"/>
                </linearGradient>
            </defs>
            <rect x="1" y="1" width="38" height="54" rx="4.5" fill="#faf7ef" stroke="${theme.border}" stroke-width="1"/>
            <rect x="3.5" y="3.5" width="33" height="49" rx="2.8" fill="url(#${gradId})"/>
            <rect x="6" y="6" width="28" height="44" rx="1.8" fill="none" stroke="${theme.trim}" stroke-width="0.9" stroke-opacity="0.85"/>
            <path d="M20 11 L30 28 L20 45 L10 28 Z" fill="none" stroke="${theme.trim}" stroke-width="0.9" stroke-opacity="0.78"/>
            ${starNodes}
            <circle cx="20" cy="28" r="5" fill="${theme.centerFill}" stroke="${theme.centerGem}" stroke-width="1"/>
            <path d="M20 24.5 L22.5 28 L20 31.5 L17.5 28 Z" fill="${theme.centerGem}"/>
        </svg>`;
    }

    function getBrokenHeartSvg() {
        return `<svg class="broken-heart-svg" viewBox="0 0 140 130" aria-hidden="true">
            <defs>
                <linearGradient id="rubyL" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#ff6b7a"/>
                    <stop offset="50%" stop-color="#dc1e34"/>
                    <stop offset="100%" stop-color="#8b0d1f"/>
                </linearGradient>
                <linearGradient id="rubyR" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#ff5266"/>
                    <stop offset="55%" stop-color="#c4142b"/>
                    <stop offset="100%" stop-color="#720817"/>
                </linearGradient>
            </defs>
            <!-- Left fractured half -->
            <g transform="translate(-4, 0) rotate(-6 55 65)">
                <path d="M66 36 C56 14 22 14 17 44 C12 72 44 96 66 116 L60 88 L70 72 L58 55 Z" fill="url(#rubyL)" stroke="#ffd6db" stroke-width="2" stroke-linejoin="round"/>
                <path d="M27 42 C30 29 44 26 52 34" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="3.5" stroke-linecap="round"/>
            </g>
            <!-- Right fractured half -->
            <g transform="translate(5, 1) rotate(7 85 65)">
                <path d="M74 36 C84 14 118 14 123 44 C128 72 96 96 74 116 L78 88 L68 72 L80 55 Z" fill="url(#rubyR)" stroke="#ffd6db" stroke-width="2" stroke-linejoin="round"/>
                <path d="M108 38 C113 47 110 58 103 66" fill="none" stroke="#ffb3be" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round"/>
            </g>
            <!-- Flying crystal shards -->
            <polygon points="70,18 75,26 67,29" fill="#ffe082"/>
            <polygon points="69,96 76,104 65,107" fill="#ff9aa6"/>
            <polygon points="88,16 95,21 89,25" fill="#ffccd2"/>
            <polygon points="48,18 54,23 47,26" fill="#ffccd2"/>
        </svg>`;
    }

    function getHeroCrestSvg() {
        const sPath = SUIT_PATHS.S;
        const hPath = SUIT_PATHS.H;
        return `<svg class="hero-crest-svg" viewBox="0 0 120 76" aria-hidden="true">
            <defs>
                <linearGradient id="crestGold" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#fce7a8"/>
                    <stop offset="50%" stop-color="#dfb24b"/>
                    <stop offset="100%" stop-color="#a87b1e"/>
                </linearGradient>
            </defs>
            <!-- Back Spade Card -->
            <g transform="translate(46 42) rotate(-14) translate(-22 -30)">
                <rect x="0" y="0" width="44" height="60" rx="6" fill="#23193e" stroke="url(#crestGold)" stroke-width="1.8"/>
                <g transform="translate(22 30) scale(1.1) translate(-12 -12)">
                    <path d="${sPath}" fill="url(#crestGold)"/>
                </g>
            </g>
            <!-- Front Heart Card -->
            <g transform="translate(72 38) rotate(11) translate(-22 -30)">
                <rect x="0" y="0" width="44" height="60" rx="6" fill="#fffdf8" stroke="url(#crestGold)" stroke-width="1.8"/>
                <g transform="translate(22 30) scale(1.15) translate(-12 -12)">
                    <path d="${hPath}" fill="#cf2132"/>
                </g>
            </g>
            <!-- Crown on top -->
            <path d="M51 15 L53 6 L57.5 11 L60 4 L62.5 11 L67 6 L69 15 Z" fill="url(#crestGold)" stroke="#6d4c0e" stroke-width="0.9" stroke-linejoin="round"/>
        </svg>`;
    }

    window.HeartsCardArt = {
        suitPipSvg,
        getCardFaceSvg,
        getCardBackSvg,
        getBrokenHeartSvg,
        getHeroCrestSvg
    };
})();
