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
        const width = 750;
        const height = 960;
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
        ctx.font = '700 40px "Playfair Display", Georgia, serif';
        ctx.fillText(isZh ? '♠ 红心大战 · 战报 ♥' : '♠ HEARTS MATCH REPORT ♥', width / 2, 106);

        ctx.fillStyle = 'rgba(232, 245, 236, 0.78)';
        ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
        const nowStr = new Date().toLocaleString(isZh ? 'zh-CN' : 'en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        ctx.fillText(`${roomName || 'Hearts Room'}  ·  ${nowStr}`, width / 2, 146);

        // Divider line
        ctx.strokeStyle = 'rgba(244, 206, 106, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(80, 174);
        ctx.lineTo(width - 80, 174);
        ctx.stroke();

        // Player Result Cards
        const medals = ['🥇', '🥈', '🥉', '4th'];
        const list = Array.isArray(results) ? results.slice(0, 4) : [];
        let y = 202;

        list.forEach((p, idx) => {
            const cardH = 114;
            const cardX = 56;
            const cardW = width - 112;

            ctx.fillStyle = p.isWinner ? 'rgba(244, 206, 106, 0.16)' : 'rgba(255, 255, 255, 0.06)';
            roundRect(ctx, cardX, y, cardW, cardH, 16);
            ctx.fill();

            ctx.strokeStyle = p.isWinner ? 'rgba(244, 206, 106, 0.75)' : 'rgba(255, 255, 255, 0.14)';
            ctx.lineWidth = p.isWinner ? 2 : 1;
            ctx.stroke();

            // Rank badge
            ctx.textAlign = 'left';
            ctx.font = '700 32px sans-serif';
            ctx.fillStyle = p.isWinner ? '#ffd54f' : '#d8e6dd';
            ctx.fillText(medals[idx] || `#${p.rank}`, cardX + 22, y + 58);

            // Player name & ELO tier
            ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = '#ffffff';
            const displayName = String(p.name || 'Player').slice(0, 18);
            ctx.fillText(displayName, cardX + 92, y + 48);

            // Title badge
            const titleText = p.title
                ? `${p.title.icon || ''} ${isZh ? p.title.zh : p.title.en}`
                : '';
            if (titleText) {
                ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
                ctx.fillStyle = '#f8d97c';
                ctx.fillText(titleText, cardX + 92, y + 86);
            }

            // Right side: Score + ELO delta
            ctx.textAlign = 'right';
            ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = p.isWinner ? '#7ee0a8' : '#f4f7f5';
            ctx.fillText(`${p.score} ${isZh ? '分' : 'pts'}`, cardX + cardW - 24, y + 48);

            if (eloApplied && !p.isBot && typeof p.eloAfter === 'number') {
                const delta = Number(p.eloDelta) || 0;
                const deltaStr = delta > 0 ? `+${delta}` : `${delta}`;
                ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
                ctx.fillStyle = delta > 0 ? '#6ee7b7' : (delta < 0 ? '#fca5a5' : '#cbd5e1');
                const tierIcon = p.tier?.icon || '';
                ctx.fillText(`${tierIcon} ELO ${p.eloAfter} (${deltaStr})`, cardX + cardW - 24, y + 86);
            } else if (p.isBot) {
                ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
                ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
                ctx.fillText('AI BOT', cardX + cardW - 24, y + 84);
            }

            y += cardH + 16;
        });

        // Highlights Box
        const topHighlights = Array.isArray(highlights) ? highlights.slice(0, 2) : [];
        if (topHighlights.length > 0) {
            const boxX = 56;
            const boxY = y + 12;
            const boxW = width - 112;
            const boxH = 148;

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
            height - 54
        );

        return canvas;
    }

    function downloadShareCard(summary, lang) {
        const canvas = renderMatchShareCanvas({
            roomName: summary?.roomName,
            results: summary?.results,
            highlights: summary?.highlights,
            eloApplied: summary?.eloApplied,
            lang
        });
        const dataUrl = canvas.toDataURL('image/png');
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
        downloadShareCard
    };
})();
