(function () {
    function roundRect(ctx, x, y, w, h, r) {
        const radius = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + w, y, x + w, y + h, radius);
        ctx.arcTo(x + w, y + h, x, y + h, radius);
        ctx.arcTo(x, y + h, x, y, radius);
        ctx.arcTo(x, y, x + w, y, radius);
        ctx.closePath();
    }

    function wrapText(ctx, text, maxWidth) {
        const chars = Array.from(String(text || ''));
        const lines = [];
        let line = '';
        for (const ch of chars) {
            const next = line + ch;
            if (ctx.measureText(next).width > maxWidth && line.length > 0) {
                lines.push(line);
                line = ch;
            } else {
                line = next;
            }
        }
        if (line) lines.push(line);
        return lines;
    }

    function renderMatchShareCanvas({ roomName, results, highlights, eloApplied, lang }) {
        const isZh = lang === 'zh';
        const list = Array.isArray(results) ? results.slice(0, 4) : [];
        const isTeamMode = list.some(r => typeof r.teamId === 'number');

        const width = 750;
        const height = isTeamMode ? 1020 : 960;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        // Rich emerald-velvet gradient background
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, '#103b25');
        bg.addColorStop(0.55, '#0b291a');
        bg.addColorStop(1, '#061910');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        // Subtle gold double border
        ctx.strokeStyle = 'rgba(244, 206, 106, 0.55)';
        ctx.lineWidth = 3;
        roundRect(ctx, 24, 24, width - 48, height - 48, 22);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(244, 206, 106, 0.22)';
        ctx.lineWidth = 1.5;
        roundRect(ctx, 34, 34, width - 68, height - 68, 16);
        ctx.stroke();

        // Corner suits
        ctx.font = 'bold 26px serif';
        ctx.fillStyle = 'rgba(244, 206, 106, 0.35)';
        ctx.fillText('♠', 50, 72);
        ctx.fillText('♥', width - 74, 72);
        ctx.fillText('♣', 50, height - 52);
        ctx.fillText('♦', width - 74, height - 52);

        // Header crest & title
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f4ce6a';
        ctx.font = '700 38px "Playfair Display", Georgia, serif';
        const headerTitle = isTeamMode
            ? (isZh ? '♠ 红心大战 · 2v2 团队战报 ♥' : '♠ HEARTS · 2v2 TEAM REPORT ♥')
            : (isZh ? '♠ 红心大战 · 战报 ♥' : '♠ HEARTS MATCH REPORT ♥');
        ctx.fillText(headerTitle, width / 2, 104);

        ctx.fillStyle = 'rgba(232, 245, 236, 0.78)';
        ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
        const nowStr = new Date().toLocaleString(isZh ? 'zh-CN' : 'en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        ctx.fillText(`${roomName || 'Hearts Room'}  ·  ${nowStr}`, width / 2, 144);

        // Divider line
        ctx.strokeStyle = 'rgba(244, 206, 106, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(80, 170);
        ctx.lineTo(width - 80, 170);
        ctx.stroke();

        let y = 196;

        // 2v2 Team Matchup Banner
        if (isTeamMode) {
            const blueEntry = list.find(r => r.teamId === 0);
            const goldEntry = list.find(r => r.teamId === 1);
            const blueScore = blueEntry ? blueEntry.score : 0;
            const goldScore = goldEntry ? goldEntry.score : 0;
            const blueWon = blueScore <= goldScore;

            ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
            roundRect(ctx, 56, y, width - 112, 64, 14);
            ctx.fill();
            ctx.strokeStyle = 'rgba(96, 165, 250, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = '#fef3c7';
            const blueTag = isZh ? '🔵 蓝队' : '🔵 Blue';
            const goldTag = isZh ? '🟡 金队' : '🟡 Gold';
            const winCrown = blueWon
                ? `${blueTag} ${blueScore} 🏆   vs   ${goldTag} ${goldScore}`
                : `${blueTag} ${blueScore}   vs   🏆 ${goldTag} ${goldScore}`;
            ctx.fillText(winCrown, width / 2, y + 41);
            y += 82;
        }

        // Player Result Cards
        const medals = ['🥇', '🥈', '🥉', '4th'];

        list.forEach((p, idx) => {
            const cardH = 112;
            const cardX = 56;
            const cardW = width - 112;

            ctx.fillStyle = p.isWinner ? 'rgba(244, 206, 106, 0.16)' : 'rgba(255, 255, 255, 0.06)';
            roundRect(ctx, cardX, y, cardW, cardH, 16);
            ctx.fill();

            if (isTeamMode) {
                ctx.strokeStyle = p.teamId === 0 ? 'rgba(96, 165, 250, 0.8)' : 'rgba(251, 191, 36, 0.8)';
            } else {
                ctx.strokeStyle = p.isWinner ? 'rgba(244, 206, 106, 0.75)' : 'rgba(255, 255, 255, 0.14)';
            }
            ctx.lineWidth = p.isWinner ? 2 : 1.2;
            ctx.stroke();

            // Rank / Team badge
            ctx.textAlign = 'left';
            ctx.font = '700 30px sans-serif';
            ctx.fillStyle = p.isWinner ? '#ffd54f' : '#d8e6dd';
            const badgeText = isTeamMode
                ? (p.teamId === 0 ? '🔵' : '🟡')
                : (medals[idx] || `#${p.rank}`);
            ctx.fillText(badgeText, cardX + 22, y + 58);

            // Player name
            ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = '#ffffff';
            const displayName = String(p.name || 'Player').slice(0, 18);
            ctx.fillText(displayName, cardX + 86, y + 48);

            // Title badge
            const titleText = p.title
                ? `${p.title.icon || ''} ${isZh ? p.title.zh : p.title.en}`
                : '';
            if (titleText) {
                ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
                ctx.fillStyle = '#f8d97c';
                ctx.fillText(titleText, cardX + 86, y + 84);
            }

            // Right side: Score + ELO delta
            ctx.textAlign = 'right';
            ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = p.isWinner ? '#7ee0a8' : '#f4f7f5';
            const scoreLabel = isTeamMode && typeof p.individualScore === 'number'
                ? `${p.individualScore} (${isZh ? '队' : 'T'}:${p.score})`
                : `${p.score} ${isZh ? '分' : 'pts'}`;
            ctx.fillText(scoreLabel, cardX + cardW - 24, y + 48);

            if (eloApplied && !p.isBot && typeof p.eloAfter === 'number') {
                const delta = Number(p.eloDelta) || 0;
                const deltaStr = delta > 0 ? `+${delta}` : `${delta}`;
                ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
                ctx.fillStyle = delta > 0 ? '#6ee7b7' : (delta < 0 ? '#fca5a5' : '#cbd5e1');
                const tierIcon = p.tier?.icon || '';
                ctx.fillText(`${tierIcon} ELO ${p.eloAfter} (${deltaStr})`, cardX + cardW - 24, y + 84);
            } else if (p.isBot) {
                ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
                ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
                ctx.fillText('AI BOT', cardX + cardW - 24, y + 84);
            }

            y += cardH + 14;
        });

        // Highlights Box
        const topHighlights = Array.isArray(highlights) ? highlights.slice(0, 2) : [];
        if (topHighlights.length > 0) {
            const boxX = 56;
            const boxY = y + 10;
            const boxW = width - 112;
            const boxH = 144;

            ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
            roundRect(ctx, boxX, boxY, boxW, boxH, 14);
            ctx.fill();
            ctx.strokeStyle = 'rgba(244, 206, 106, 0.32)';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            ctx.textAlign = 'left';
            ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = '#f4ce6a';
            ctx.fillText(isZh ? '✨ 本局名场面' : '✨ Match Highlights', boxX + 22, boxY + 34);

            ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = '#e5f2ea';
            let hy = boxY + 66;
            topHighlights.forEach(item => {
                const text = isZh ? item.textZh : item.textEn;
                const lines = wrapText(ctx, `• ${text}`, boxW - 44).slice(0, 2);
                lines.forEach(line => {
                    ctx.fillText(line, boxX + 22, hy);
                    hy += 25;
                });
                hy += 4;
            });
        }

        // Footer
        ctx.textAlign = 'center';
        ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = 'rgba(232, 245, 236, 0.55)';
        ctx.fillText(
            isZh ? 'Hearts Online · 好友开黑红心大战' : 'Hearts Online · Multiplayer Card Table',
            width / 2,
            height - 52
        );

        return canvas;
    }

    function generateShareCardDataUrl(summary, lang) {
        const canvas = renderMatchShareCanvas({
            roomName: summary?.roomName,
            results: summary?.results,
            highlights: summary?.highlights,
            eloApplied: summary?.eloApplied,
            lang
        });
        return canvas.toDataURL('image/png');
    }

    function downloadShareCard(summary, lang, preRenderedDataUrl = null) {
        const dataUrl = preRenderedDataUrl || generateShareCardDataUrl(summary, lang);
        const link = document.createElement('a');
        const stamp = new Date().toISOString().slice(0, 10);
        link.download = `hearts-report-${stamp}.png`;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        link.remove();
        return dataUrl;
    }

    window.HeartsShareCard = {
        renderMatchShareCanvas,
        generateShareCardDataUrl,
        downloadShareCard
    };
})();
