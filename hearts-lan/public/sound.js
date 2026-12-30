(function () {
    let audioCtx = null;
    let muted = localStorage.getItem('hearts_muted') === '1';
    let soundPack = localStorage.getItem('hearts_sound_pack') === 'arcade' ? 'arcade' : 'classic';
    let hapticsEnabled = localStorage.getItem('hearts_haptics') !== '0';

    const HAPTIC_PATTERNS = {
        select: [10],
        card: [14],
        turn: [22],
        qs: [45, 35, 95],
        prop: [28, 24, 28],
        moon: [40, 30, 40, 30, 110],
        flag: [18, 22, 30]
    };

    function vibrate(kind = 'select') {
        if (!hapticsEnabled) return;
        if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
        try {
            navigator.vibrate(HAPTIC_PATTERNS[kind] || HAPTIC_PATTERNS.select);
        } catch (err) {
            // Ignore browsers blocking vibration without recent gesture
        }
    }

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

    function playTone(freq, duration, type = 'sine', volume = 0.08, delay = 0, slideTo = null) {
        const ctx = getContext();
        if (!ctx) return;
        const start = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const effectiveType = soundPack === 'arcade' ? 'square' : type;
        const effectiveVol = soundPack === 'arcade' ? volume * 0.58 : volume;
        osc.type = effectiveType;
        osc.frequency.setValueAtTime(freq, start);
        if (slideTo) {
            osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
        }
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(effectiveVol, start + 0.012);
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
        isHapticsEnabled() {
            return hapticsEnabled;
        },
        toggleHaptics() {
            hapticsEnabled = !hapticsEnabled;
            localStorage.setItem('hearts_haptics', hapticsEnabled ? '1' : '0');
            if (hapticsEnabled) vibrate('turn');
            return hapticsEnabled;
        },
        vibrate,
        getPack() {
            return soundPack;
        },
        setPack(pack) {
            soundPack = pack === 'arcade' ? 'arcade' : 'classic';
            localStorage.setItem('hearts_sound_pack', soundPack);
            playTone(soundPack === 'arcade' ? 784 : 660, 0.07, 'triangle', 0.06, 0);
            playTone(soundPack === 'arcade' ? 1046 : 880, 0.09, 'sine', 0.06, 0.06);
            return soundPack;
        },
        playSelect() {
            vibrate('select');
            playTone(soundPack === 'arcade' ? 680 : 540, 0.055, 'triangle', 0.05);
        },
        playCard() {
            vibrate('card');
            if (soundPack === 'arcade') {
                playTone(420, 0.05, 'square', 0.06, 0, 620);
                return;
            }
            playTone(320, 0.07, 'triangle', 0.08);
            playTone(480, 0.05, 'sine', 0.04, 0.02);
        },
        playPass() {
            vibrate('card');
            const notes = soundPack === 'arcade' ? [523, 659, 784] : [440, 554, 659];
            notes.forEach((f, i) => playTone(f, 0.09, 'sine', 0.06, i * 0.065));
        },
        playYourTurn() {
            vibrate('turn');
            playTone(660, 0.08, 'sine', 0.05, 0);
            playTone(880, 0.1, 'sine', 0.05, 0.07);
        },
        playHeartsBroken() {
            vibrate('prop');
            playTone(392, 0.16, 'sawtooth', 0.05, 0);
            playTone(311, 0.22, 'sawtooth', 0.05, 0.12);
        },
        playQueenSpades() {
            vibrate('qs');
            playTone(220, 0.18, 'sawtooth', 0.07, 0);
            playTone(185, 0.28, 'sawtooth', 0.07, 0.14);
        },
        playShootMoon() {
            vibrate('moon');
            [523, 659, 784, 1046].forEach((f, i) => {
                playTone(f, 0.18, 'triangle', 0.08, i * 0.09);
            });
        },
        playGameOver() {
            [523, 659, 784].forEach((f, i) => {
                playTone(f, 0.25, 'sine', 0.07, i * 0.09);
            });
        },
        playThrowItem(item) {
            vibrate('prop');
            if (item === 'flower') {
                [587, 740, 880, 1175].forEach((f, i) => playTone(f, 0.09, 'sine', 0.05, i * 0.045));
            } else if (item === 'cheers') {
                playTone(988, 0.07, 'triangle', 0.06, 0);
                playTone(1318, 0.12, 'sine', 0.06, 0.06);
            } else if (item === 'bomb') {
                playTone(260, 0.16, 'sawtooth', 0.07, 0, 70);
                playTone(130, 0.24, 'sawtooth', 0.08, 0.1, 48);
            } else {
                // tomato splat
                playTone(420, 0.1, 'triangle', 0.06, 0, 160);
                playTone(190, 0.11, 'sawtooth', 0.05, 0.07, 95);
            }
        },
        playClimax() {
            vibrate('prop');
            playTone(146, 0.14, 'triangle', 0.09, 0, 110);
            playTone(146, 0.2, 'triangle', 0.09, 0.18, 98);
        },
        playMoonBlocked() {
            vibrate('flag');
            [440, 554, 659, 880].forEach((f, i) => playTone(f, 0.11, 'triangle', 0.06, i * 0.055));
        },
        playFlag(succeeded = true) {
            vibrate('flag');
            if (succeeded) {
                playTone(587, 0.09, 'triangle', 0.06, 0);
                playTone(880, 0.13, 'sine', 0.06, 0.08);
            } else {
                playTone(300, 0.11, 'sawtooth', 0.05, 0, 210);
                playTone(200, 0.16, 'sawtooth', 0.05, 0.1, 140);
            }
        }
    };
})();
