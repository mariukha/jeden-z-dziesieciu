import { useState, useEffect, useRef } from 'react';
import { useGame, ROUND_CONFIG, TEAM_COLORS } from '../context/GameContext';
import { soundLetterHit, soundLetterMiss, soundCorrectSolve, soundWrongSolve, soundBankrut, soundBuzz, startWaitingSound, stopWaitingSound } from '../utils/sounds';

const COLS = 14;
const ROWS = 6;

/**
 * Distribute words across rows (max COLS chars per row).
 * Returns an array of rows, where each row is an array of cell objects:
 *   { type: 'letter', char, revealed } | { type: 'empty' } | { type: 'gap' }
 */
function buildGrid(phrase, revealedSet) {
    const rawWords = phrase.split(' ');

    // Group short words (≤3 chars) with the following word so prefixes like
    // "dr", "mgr", "prof" stay on the same line as the next word
    const words = [];
    for (let i = 0; i < rawWords.length; i++) {
        if (rawWords[i].length <= 3 && i + 1 < rawWords.length) {
            words.push(rawWords[i] + ' ' + rawWords[i + 1]);
            i++; // skip next word since we merged it
        } else {
            words.push(rawWords[i]);
        }
    }

    // Split words into row groups that fit within COLS
    const rowGroups = [];
    let currentRow = [];
    let currentLen = 0;

    for (const word of words) {
        const needed = currentLen === 0 ? word.length : word.length + 1; // +1 for gap between words
        if (currentLen + needed > COLS && currentRow.length > 0) {
            rowGroups.push(currentRow);
            currentRow = [word];
            currentLen = word.length;
        } else {
            if (currentLen > 0) currentLen++; // gap
            currentRow.push(word);
            currentLen += word.length;
        }
    }
    if (currentRow.length > 0) rowGroups.push(currentRow);

    // Build the full grid (ROWS rows)
    const grid = [];

    // Center the content rows vertically
    const contentRows = rowGroups.length;
    const topPad = Math.floor((ROWS - contentRows) / 2);

    for (let r = 0; r < ROWS; r++) {
        const row = [];
        const groupIndex = r - topPad;

        if (groupIndex < 0 || groupIndex >= contentRows) {
            // Full empty row
            for (let c = 0; c < COLS; c++) row.push({ type: 'empty' });
        } else {
            // Build cell content for this row group
            const wordsInRow = rowGroups[groupIndex];
            const cells = [];
            for (let w = 0; w < wordsInRow.length; w++) {
                if (w > 0) cells.push({ type: 'gap' });
                for (const ch of wordsInRow[w]) {
                    if (ch === ' ') {
                        cells.push({ type: 'gap' });
                        continue;
                    }
                    const upper = ch.toUpperCase();
                    const isLetter = /[A-ZĄĆĘŁŃÓŚŹŻ]/.test(upper);
                    if (isLetter) {
                        cells.push({ type: 'letter', char: upper, revealed: revealedSet.has(upper) });
                    } else {
                        cells.push({ type: 'punct', char: ch });
                    }
                }
            }

            // Center horizontally with empty cells
            const padLeft = Math.floor((COLS - cells.length) / 2);
            const padRight = COLS - cells.length - padLeft;

            for (let i = 0; i < padLeft; i++) row.push({ type: 'empty' });
            row.push(...cells);
            for (let i = 0; i < padRight; i++) row.push({ type: 'empty' });
        }

        grid.push(row);
    }

    return grid;
}

export default function PuzzleDisplay() {
    const { state } = useGame();
    const { stage, phrase, category, revealedLetters, round, currentTeamIndex, roundActive, roundType, teams, accTimerActive, guessedLetters } = state;
    const cfg = ROUND_CONFIG[round] || {};
    const teamColor = TEAM_COLORS[currentTeamIndex] || '#888';
    const currentTeam = teams?.[currentTeamIndex];

    // Track previous state for sound triggers
    const prevRef = useRef({
        revealedCount: revealedLetters?.length || 0,
        guessedCount: guessedLetters?.length || 0,
        roundActive: roundActive,
        buzzedTeam: null,
        round: round,
        ready: false,
    });

    // Poll buzz API for frame glow + waiting sound
    const [buzzedTeam, setBuzzedTeam] = useState(null);
    const [buzzActive, setBuzzActive] = useState(false);
    useEffect(() => {
        if (roundType !== 'auto') { stopWaitingSound(); return; }
        const poll = async () => {
            try {
                const res = await fetch('/api/buzz');
                const data = await res.json();
                setBuzzedTeam(data.buzzedTeam);
                setBuzzActive(data.active || false);
            } catch { /* ignore */ }
        };
        poll();
        const id = setInterval(poll, 300);
        return () => { clearInterval(id); stopWaitingSound(); };
    }, [roundType, roundActive]);

    // Waiting sound: play while buzzer is active and nobody buzzed
    const prevBuzzRef = useRef(null);
    useEffect(() => {
        if (buzzActive && buzzedTeam === null) {
            startWaitingSound();
        } else {
            stopWaitingSound();
            // Play buzz press sound when someone just buzzed
            if (buzzedTeam !== null && prevBuzzRef.current === null) {
                try { soundBuzz(); } catch { }
            }
        }
        prevBuzzRef.current = buzzedTeam;
        return () => stopWaitingSound();
    }, [buzzActive, buzzedTeam]);

    // Sound: bankrut / stop / wrong solve (from explicit state event)
    const prevSoundSeq = useRef(state.soundSeq || 0);
    useEffect(() => {
        const seq = state.soundSeq || 0;
        const evt = state.lastSoundEvent;
        if (evt && seq !== prevSoundSeq.current) {
            try {
                if (evt === 'bankrut') soundBankrut();
                else if (evt === 'wrongSolve') soundWrongSolve();
            } catch { }
        }
        prevSoundSeq.current = seq;
    }, [state.soundSeq, state.lastSoundEvent]);

    // Sound: letter hit / miss
    useEffect(() => {
        const prev = prevRef.current;
        if (stage !== 'playing') return;
        const newRevealed = revealedLetters.length;
        const newGuessed = guessedLetters.length;

        // Skip initial sync, play on every subsequent guess
        if (!prev.ready) {
            prev.ready = true;
            prev.revealedCount = newRevealed;
            prev.guessedCount = newGuessed;
            return;
        }

        if (newGuessed > prev.guessedCount) {
            try {
                if (newRevealed > prev.revealedCount) {
                    soundLetterHit();
                } else {
                    soundLetterMiss();
                }
            } catch { }
        }
        prev.revealedCount = newRevealed;
        prev.guessedCount = newGuessed;
    }, [revealedLetters.length, guessedLetters.length, stage]);

    // Sound: solve (correct = roundActive went false with all revealed)
    useEffect(() => {
        const prev = prevRef.current;
        if (prev.roundActive && !roundActive && stage === 'playing' && phrase) {
            try {
                const allRevealed = new Set(phrase.replace(/[^A-ZĄĆĘŁŃÓŚŹŻ]/gi, '').toUpperCase().split(''));
                const revealed = new Set(revealedLetters);
                const solved = [...allRevealed].every(ch => revealed.has(ch));
                if (solved) soundCorrectSolve();
            } catch { }
        }
        prev.roundActive = roundActive;
    }, [roundActive, stage, phrase, revealedLetters]);

    // Reset counters on round change
    useEffect(() => {
        const prev = prevRef.current;
        if (round !== prev.round) {
            prev.revealedCount = 0;
            prev.guessedCount = 0;
            prev.round = round;
            prev.ready = false;
        }
    }, [round]);

    // Timer countdown for display (R3)
    const [displayTimer, setDisplayTimer] = useState(0);
    useEffect(() => {
        if (!accTimerActive) { setDisplayTimer(0); return; }
        setDisplayTimer(3);
        const id = setInterval(() => setDisplayTimer(p => Math.max(0, p - 1)), 1000);
        return () => clearInterval(id);
    }, [accTimerActive]);

    if (stage === 'setup') {
        return (
            <div className="pz-root">
                <div className="pz-center">
                    <h1 className="pz-logo">Koło Fortuny</h1>
                </div>
            </div>
        );
    }

    if (stage === 'results' || stage === 'superfinaleSetup') {
        return (
            <div className="pz-root">
                <div className="pz-center">
                    <h1 className="pz-logo">Koło Fortuny</h1>
                </div>
            </div>
        );
    }

    if (stage === 'roundSetup') {
        return (
            <div className="pz-root">
                <div className="pz-center">
                    <h2 className="pz-round-big">Runda {round}</h2>
                    <p className="pz-round-name">{cfg.label}</p>
                </div>
            </div>
        );
    }

    const revealedSet = new Set(revealedLetters);
    const grid = buildGrid(phrase, revealedSet);

    // Check if phrase is solved (all letters revealed, round not active)
    const isSolved = !roundActive && stage === 'playing' && phrase &&
        revealedLetters.length >= new Set(phrase.replace(/[^A-ZĄĆĘŁŃÓŚŹŻ]/g, '').split('')).size;

    // Frame style: auto rounds glow on buzz, standard/accelerated glow active team, persist on solve
    let frameStyle = {};
    if (roundType === 'auto') {
        if (buzzedTeam !== null && buzzedTeam !== undefined) {
            const bColor = TEAM_COLORS[buzzedTeam] || '#888';
            frameStyle = { borderColor: bColor, boxShadow: `0 0 80px ${bColor}55, 0 0 160px ${bColor}30, inset 0 0 40px ${bColor}15` };
        } else if (isSolved) {
            frameStyle = { borderColor: teamColor, boxShadow: `0 0 80px ${teamColor}55, 0 0 160px ${teamColor}30, inset 0 0 40px ${teamColor}15` };
        }
    } else if (roundActive || isSolved) {
        frameStyle = { borderColor: teamColor, boxShadow: `0 0 60px ${teamColor}44, 0 0 120px ${teamColor}22, inset 0 0 30px ${teamColor}10` };
    }


    return (
        <div className="pz-root">
            {/* Points pill at top */}
            {(roundType === 'standard' || roundType === 'accelerated') && (roundActive || isSolved) && currentTeam && (
                <div className="pz-points-island" style={{ '--island-color': teamColor }}>
                    <span className="pz-points-num">{currentTeam.roundPoints} pkt</span>
                </div>
            )}

            {/* R3 timer overlay */}
            {accTimerActive && displayTimer > 0 && (
                <div className="pz-timer-overlay" style={{ color: teamColor }}>
                    <span className="pz-timer-num">{displayTimer}</span>
                </div>
            )}

            {/* The board frame — fills viewport */}
            <div className="pz-frame" style={frameStyle}>
                <div className="pz-grid" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}>
                    {grid.map((row, ri) =>
                        row.map((cell, ci) => {
                            if (cell.type === 'empty') {
                                return <span key={`${ri}-${ci}`} className="pz-tile pz-tile--empty" />;
                            }
                            if (cell.type === 'gap') {
                                return <span key={`${ri}-${ci}`} className="pz-tile pz-tile--gap" />;
                            }
                            if (cell.type === 'punct') {
                                return <span key={`${ri}-${ci}`} className="pz-tile pz-tile--open"><span className="pz-tile-inner">{cell.char}</span></span>;
                            }
                            // letter
                            return (
                                <span
                                    key={`${ri}-${ci}`}
                                    className={`pz-tile ${cell.revealed ? 'pz-tile--open' : 'pz-tile--closed'}`}
                                >
                                    <span className="pz-tile-inner">
                                        {cell.revealed ? cell.char : ''}
                                    </span>
                                </span>
                            );
                        })
                    )}
                </div>

                {/* Category (inverted Dynamic Island at bottom) */}
                <div className="pz-category-island">{category}</div>
            </div>

            <div className="pz-round-tag">{state.superfinale ? 'Superfinał' : `Runda ${round}/6`}</div>
        </div>
    );
}
