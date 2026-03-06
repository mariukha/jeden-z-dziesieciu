// Sound effects using real audio files from /sounds/
const cache = {};
let waitingAudio = null;
let lastPlayTime = {};

function play(name, vol = 0.5) {
    try {
        // Debounce: don't play same sound within 300ms
        const now = Date.now();
        if (lastPlayTime[name] && now - lastPlayTime[name] < 300) return;
        lastPlayTime[name] = now;

        if (!cache[name]) {
            cache[name] = new Audio(`/sounds/${name}.mp3`);
        }
        const audio = cache[name].cloneNode();
        audio.volume = vol;
        audio.play().catch(() => { });
    } catch { /* ignore */ }
}

// Letter revealed
export function soundLetterHit() {
    play('dobra_litera', 0.5);
}

// Letter not found
export function soundLetterMiss() {
    play('zla_litera', 0.5);
}

// Correct password
export function soundCorrectSolve() {
    play('dobre_slowo', 0.6);
}

// Wrong password
export function soundWrongSolve() {
    play('zle_slowo', 0.5);
}

// Bankrut / Stop
export function soundBankrut() {
    play('bankrut', 0.6);
}

// Winners
export function soundWinners() {
    play('zwyciezcy', 0.6);
}

// Buzzer press
export function soundBuzz() {
    play('przycisk', 0.6);
}

// Waiting for buzzer (looping)
export function startWaitingSound() {
    if (waitingAudio) return; // already playing
    try {
        waitingAudio = new Audio('/sounds/oczekiwanie_na_przycisk.mp3');
        waitingAudio.volume = 0.4;
        waitingAudio.loop = true;
        waitingAudio.play().catch(() => { });
    } catch { /* ignore */ }
}

export function stopWaitingSound() {
    if (waitingAudio) {
        try {
            waitingAudio.pause();
            waitingAudio.currentTime = 0;
        } catch { /* ignore */ }
        waitingAudio = null;
    }
}
