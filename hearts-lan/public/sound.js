(function () {
    let audioCtx = null;
    let muted = localStorage.getItem('hearts_muted') === '1';

    function getContext() {
        if (muted) return null;
        if (!audioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            audioCtx = new Ctx();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    }

    function playTone(freq, duration, type = 'sine', volume = 0.08, delay = 0) {
        const ctx = getContext();
        if (!ctx) return;
        const start = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.02);
    }

    window.HeartsSound = {
        isMuted() {
            return muted;
        },
        toggleMute() {
            muted = !muted;
            localStorage.setItem('hearts_muted', muted ? '1' : '0');
            return muted;
        },
        playSelect() {
            playTone(540, 0.06, 'triangle', 0.05);
        },
        playCard() {
            playTone(320, 0.07, 'triangle', 0.08);
            playTone(480, 0.05, 'sine', 0.04, 0.02);
        },
        playPass() {
            playTone(440, 0.09, 'sine', 0.06, 0);
            playTone(554, 0.09, 'sine', 0.06, 0.07);
            playTone(659, 0.12, 'sine', 0.06, 0.14);
        },
        playYourTurn() {
            playTone(660, 0.08, 'sine', 0.05, 0);
            playTone(880, 0.1, 'sine', 0.05, 0.07);
        },
        playHeartsBroken() {
            playTone(392, 0.16, 'sawtooth', 0.05, 0);
            playTone(311, 0.22, 'sawtooth', 0.05, 0.12);
        },
        playQueenSpades() {
            playTone(220, 0.18, 'sawtooth', 0.07, 0);
            playTone(185, 0.28, 'sawtooth', 0.07, 0.14);
        },
        playShootMoon() {
            [523, 659, 784, 1046].forEach((f, i) => {
                playTone(f, 0.18, 'triangle', 0.08, i * 0.1);
            });
        },
        playGameOver() {
            [523, 659, 784].forEach((f, i) => {
                playTone(f, 0.25, 'sine', 0.07, i * 0.09);
            });
        }
    };
})();
