(function () {
    function toSvgDataUri(svgInner, bgTop, bgBottom, ringColor = '#e2be64') {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
            <defs>
                <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="${bgTop}"/>
                    <stop offset="100%" stop-color="${bgBottom}"/>
                </linearGradient>
            </defs>
            <circle cx="50" cy="50" r="49" fill="url(#bg)"/>
            <circle cx="50" cy="50" r="46" fill="none" stroke="${ringColor}" stroke-opacity="0.45" stroke-width="2"/>
            ${svgInner}
        </svg>`;
        return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
    }

    const DEFAULT_AVATAR = toSvgDataUri(
        `<circle cx="50" cy="39" r="15" fill="#e5d5ad"/>
         <path d="M22 86 C25 65 36 58 50 58 C64 58 75 65 78 86 Z" fill="#c8b07b"/>
         <path d="M44 64 L50 72 L56 64" fill="none" stroke="#18472c" stroke-width="3" stroke-linecap="round"/>`,
        '#25593c',
        '#123321',
        '#e2be64'
    );

    const PRESETS = [
        {
            id: 'fox',
            label: 'Fox',
            uri: toSvgDataUri(
                `<path d="M21 88 C24 68 35 62 50 62 C65 62 76 68 79 88 Z" fill="#23314c"/>
                 <polygon points="43,66 50,74 57,66 50,62" fill="#d93829"/>
                 <polygon points="24,42 28,16 44,32" fill="#d96b27"/>
                 <polygon points="76,42 72,16 56,32" fill="#d96b27"/>
                 <polygon points="28,38 31,22 41,33" fill="#ffe2c4"/>
                 <polygon points="72,38 69,22 59,33" fill="#ffe2c4"/>
                 <path d="M24 46 C24 30 76 30 76 46 C76 61 61 69 50 69 C39 69 24 61 24 46 Z" fill="#e67e22"/>
                 <path d="M26 49 C33 50 40 57 50 69 C60 57 67 50 74 49 C72 62 60 69 50 69 C40 69 28 62 26 49 Z" fill="#fff7ec"/>
                 <circle cx="39" cy="48" r="3" fill="#1d222b"/>
                 <circle cx="61" cy="48" r="3" fill="#1d222b"/>
                 <circle cx="61" cy="48" r="7" fill="none" stroke="#f2cc68" stroke-width="2"/>
                 <polygon points="46,56 54,56 50,61" fill="#1d222b"/>`,
                '#3b2848',
                '#1d1326',
                '#f0c969'
            )
        },
        {
            id: 'cat',
            label: 'Dealer Cat',
            uri: toSvgDataUri(
                `<path d="M22 88 C25 68 36 62 50 62 C64 62 75 68 78 88 Z" fill="#1f2533"/>
                 <polygon points="42,66 50,74 58,66" fill="#fffdf8"/>
                 <path d="M44 71 L50 75 L56 71 L50 67 Z" fill="#d32f2f"/>
                 <polygon points="26,42 29,18 44,33" fill="#323b4c"/>
                 <polygon points="74,42 71,18 56,33" fill="#323b4c"/>
                 <polygon points="30,38 32,24 41,34" fill="#f5b7b1"/>
                 <polygon points="70,38 68,24 59,34" fill="#f5b7b1"/>
                 <ellipse cx="50" cy="49" rx="24" ry="20" fill="#394356"/>
                 <ellipse cx="50" cy="56" rx="13" ry="11" fill="#f8f6f1"/>
                 <circle cx="40" cy="46" r="3.4" fill="#f5c542"/>
                 <circle cx="60" cy="46" r="3.4" fill="#f5c542"/>
                 <circle cx="40" cy="46" r="1.5" fill="#14181f"/>
                 <circle cx="60" cy="46" r="1.5" fill="#14181f"/>
                 <polygon points="47,53 53,53 50,57" fill="#e57373"/>
                 <path d="M45 59 Q50 62 55 59" fill="none" stroke="#2c3442" stroke-width="1.6" stroke-linecap="round"/>`,
                '#1a4d36',
                '#0e2d1f',
                '#e6c163'
            )
        },
        {
            id: 'queen',
            label: 'Lady of Hearts',
            uri: toSvgDataUri(
                `<path d="M20 88 C22 67 34 60 50 60 C66 60 78 67 80 88 Z" fill="#9c1b2c"/>
                 <path d="M35 61 Q50 72 65 61" fill="none" stroke="#f7d98c" stroke-width="3"/>
                 <path d="M29 44 C26 57 27 67 34 71 L66 71 C73 67 74 57 71 44 C68 30 32 30 29 44 Z" fill="#3d1e1b"/>
                 <ellipse cx="50" cy="48" rx="15" ry="17" fill="#fce4d2"/>
                 <path d="M41 47 Q44 45 47 47 M53 47 Q56 45 59 47" fill="none" stroke="#2c1d1e" stroke-width="2" stroke-linecap="round"/>
                 <path d="M45 56 Q50 59.5 55 56" fill="none" stroke="#c82333" stroke-width="2.2" stroke-linecap="round"/>
                 <path d="M33 34 L31 20 L41 27 L50 15 L59 27 L69 20 L67 34 Z" fill="#f0c451" stroke="#996f14" stroke-width="1.2" stroke-linejoin="round"/>
                 <circle cx="50" cy="25" r="3" fill="#dc1e34"/>`,
                '#571928',
                '#2b0b13',
                '#f5ce6d'
            )
        },
        {
            id: 'knight',
            label: 'Royal Knight',
            uri: toSvgDataUri(
                `<path d="M20 88 C23 67 35 60 50 60 C65 60 77 67 80 88 Z" fill="#2d4c7c"/>
                 <path d="M32 62 L50 76 L68 62" fill="none" stroke="#e5c266" stroke-width="2.5"/>
                 <path d="M56 22 C69 12 79 20 71 33 C66 39 59 35 56 30 Z" fill="#d93232"/>
                 <path d="M31 46 C31 27 69 27 69 46 L67 61 C60 67 40 67 33 61 Z" fill="#c7d0db" stroke="#64748b" stroke-width="1.5"/>
                 <rect x="35" y="42" width="30" height="7" rx="3" fill="#1e293b"/>
                 <circle cx="44" cy="45.5" r="1.8" fill="#60a5fa"/>
                 <circle cx="56" cy="45.5" r="1.8" fill="#60a5fa"/>
                 <path d="M47 26 L53 26 L52 63 L48 63 Z" fill="#e5c266"/>`,
                '#1f3a60',
                '#10203a',
                '#93c5fd'
            )
        },
        {
            id: 'panda',
            label: 'Master Panda',
            uri: toSvgDataUri(
                `<path d="M22 88 C25 69 36 63 50 63 C64 63 75 69 78 88 Z" fill="#1f6d43"/>
                 <circle cx="31" cy="28" r="9" fill="#1d2229"/>
                 <circle cx="69" cy="28" r="9" fill="#1d2229"/>
                 <ellipse cx="50" cy="49" rx="24" ry="21" fill="#fcfbf8"/>
                 <ellipse cx="39" cy="47" rx="7" ry="8.5" transform="rotate(-14 39 47)" fill="#1d2229"/>
                 <ellipse cx="61" cy="47" rx="7" ry="8.5" transform="rotate(14 61 47)" fill="#1d2229"/>
                 <circle cx="40" cy="46" r="2.2" fill="#ffffff"/>
                 <circle cx="60" cy="46" r="2.2" fill="#ffffff"/>
                 <ellipse cx="50" cy="55" rx="4.5" ry="3" fill="#1d2229"/>
                 <path d="M45 60 Q50 63 55 60" fill="none" stroke="#1d2229" stroke-width="1.8" stroke-linecap="round"/>
                 <path d="M26 30 L74 30 L68 23 L32 23 Z" fill="#d9a538"/>`,
                '#1e5739',
                '#10311f',
                '#e6c366'
            )
        },
        {
            id: 'owl',
            label: 'Scholar Owl',
            uri: toSvgDataUri(
                `<path d="M23 88 C26 67 36 60 50 60 C64 60 74 67 77 88 Z" fill="#4c356b"/>
                 <polygon points="27,36 31,20 43,31" fill="#6b4e8c"/>
                 <polygon points="73,36 69,20 57,31" fill="#6b4e8c"/>
                 <ellipse cx="50" cy="49" rx="23" ry="20" fill="#7c5ca1"/>
                 <circle cx="40" cy="47" r="9" fill="#f7f2e4"/>
                 <circle cx="60" cy="47" r="9" fill="#f7f2e4"/>
                 <circle cx="40" cy="47" r="9" fill="none" stroke="#f0c451" stroke-width="2"/>
                 <circle cx="60" cy="47" r="9" fill="none" stroke="#f0c451" stroke-width="2"/>
                 <line x1="49" y1="47" x2="51" y2="47" stroke="#f0c451" stroke-width="2"/>
                 <circle cx="40" cy="47" r="3.4" fill="#1d1826"/>
                 <circle cx="60" cy="47" r="3.4" fill="#1d1826"/>
                 <polygon points="46,53 54,53 50,60" fill="#f39c12"/>`,
                '#2b1f44',
                '#160f26',
                '#d7b56d'
            )
        },
        {
            id: 'wizard',
            label: 'Starlight Mage',
            uri: toSvgDataUri(
                `<path d="M21 88 C24 68 36 62 50 62 C64 62 76 68 79 88 Z" fill="#1d3566"/>
                 <ellipse cx="50" cy="51" rx="14" ry="15" fill="#fae2ce"/>
                 <path d="M36 58 C39 74 61 74 64 58 C58 63 42 63 36 58 Z" fill="#e2e8f0"/>
                 <circle cx="44" cy="49" r="2" fill="#1e293b"/>
                 <circle cx="56" cy="49" r="2" fill="#1e293b"/>
                 <ellipse cx="50" cy="38" rx="28" ry="6" fill="#234280" stroke="#f0c451" stroke-width="1.3"/>
                 <path d="M32 37 L50 11 L68 37 Z" fill="#234280" stroke="#f0c451" stroke-width="1.3" stroke-linejoin="round"/>
                 <polygon points="50,20 52,25 57,25 53,28 54,33 50,30 46,33 47,28 43,25 48,25" fill="#fde047"/>`,
                '#192a54',
                '#0c1630',
                '#f0c451'
            )
        },
        {
            id: 'monarch',
            label: 'Club Crest',
            uri: toSvgDataUri(
                `<circle cx="50" cy="50" r="33" fill="none" stroke="#f0c451" stroke-width="1.6" stroke-dasharray="3 2.5"/>
                 <path d="M24 62 L21 35 L36 46 L50 24 L64 46 L79 35 L76 62 Z" fill="#f0c451" stroke="#8a6110" stroke-width="1.6" stroke-linejoin="round"/>
                 <rect x="24" y="61" width="52" height="9" rx="3" fill="#c82333" stroke="#f0c451" stroke-width="1.3"/>
                 <circle cx="50" cy="44" r="5" fill="#dc1e34" stroke="#fff3c4" stroke-width="1.2"/>
                 <circle cx="34" cy="51" r="3" fill="#38bdf8"/>
                 <circle cx="66" cy="51" r="3" fill="#38bdf8"/>`,
                '#2e2112',
                '#170f07',
                '#f5ce6d'
            )
        }
    ];

    window.HeartsAvatars = {
        DEFAULT_AVATAR,
        PRESETS
    };
})();
