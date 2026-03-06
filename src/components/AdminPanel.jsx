import { useState, useEffect, useMemo, useRef } from 'react';
import { useGame, POLISH_VOWELS, ROUND_CONFIG, TEAM_COLORS, WHEEL_VALUES, VOWEL_COST } from '../context/GameContext';

const CONSONANTS = 'BCĆDFGHJKLŁMNŃPRSŚTWZŹŻ'.split('');
const ALL_VOWELS = [...POLISH_VOWELS];
const COLS = 14;
const ROWS = 4;

function buildGrid(phrase, revealedSet) {
    const rawWords = phrase.split(' ');
    // Group short words (≤3 chars) with the next word (prefixes like "dr", "mgr")
    const words = [];
    for (let i = 0; i < rawWords.length; i++) {
        if (rawWords[i].length <= 3 && i + 1 < rawWords.length) {
            words.push(rawWords[i] + ' ' + rawWords[i + 1]);
            i++;
        } else {
            words.push(rawWords[i]);
        }
    }
    const rg = []; let cr = []; let cl = 0;
    for (const w of words) {
        const n = cl === 0 ? w.length : w.length + 1;
        if (cl + n > COLS && cr.length > 0) { rg.push(cr); cr = [w]; cl = w.length; }
        else { if (cl > 0) cl++; cr.push(w); cl += w.length; }
    }
    if (cr.length > 0) rg.push(cr);
    const grid = []; const tp = Math.floor((ROWS - rg.length) / 2);
    for (let r = 0; r < ROWS; r++) {
        const row = []; const gi = r - tp;
        if (gi < 0 || gi >= rg.length) { for (let c = 0; c < COLS; c++) row.push({ type: 'empty' }); }
        else {
            const cells = [];
            for (let w = 0; w < rg[gi].length; w++) {
                if (w > 0) cells.push({ type: 'gap' });
                for (const ch of rg[gi][w]) {
                    if (ch === ' ') { cells.push({ type: 'gap' }); continue; }
                    const u = ch.toUpperCase();
                    cells.push(/[A-ZĄĆĘŁŃÓŚŹŻ]/.test(u) ? { type: 'letter', char: u, revealed: revealedSet.has(u) } : { type: 'punct', char: ch });
                }
            }
            const pL = Math.floor((COLS - cells.length) / 2);
            for (let i = 0; i < pL; i++) row.push({ type: 'empty' });
            row.push(...cells);
            for (let i = 0; i < COLS - cells.length - pL; i++) row.push({ type: 'empty' });
        }
        grid.push(row);
    }
    return grid;
}

export default function AdminPanel() {
    const { state, dispatch, undo } = useGame();
    const { teams, currentTeamIndex, round, roundType, roundLabel,
        phrase, category, revealedLetters, guessedLetters, wheelValue,
        roundActive, autoRevealActive, doubleStakes, freeVowels, acceleratedValue,
        turnPhase, accTimerActive, _history } = state;

    const [accTimer, setAccTimer] = useState(3);
    const [guessMode, setGuessMode] = useState(false);
    const [bonusMode, setBonusMode] = useState(false);
    const [buzzState, setBuzzState] = useState(null);
    const lastBuzzTs = useRef(0);
    const currentTeam = teams[currentTeamIndex];
    const teamColor = TEAM_COLORS[currentTeamIndex] || '#888';
    const cfg = ROUND_CONFIG[round] || {};
    const canUndo = (_history || []).length > 0;

    const revealedSet = useMemo(() => new Set(revealedLetters), [revealedLetters]);
    const grid = useMemo(() => phrase ? buildGrid(phrase, revealedSet) : [], [phrase, revealedSet]);

    const canBuyVowelFromPoints = roundType === 'standard'
        ? turnPhase === 'postHit' && (currentTeam?.roundPoints || 0) >= VOWEL_COST
        : freeVowels;
    const canBuyVowelFromWheel = roundType === 'standard'
        && turnPhase === 'consonant' && wheelValue >= VOWEL_COST;
    const canBuyVowel = canBuyVowelFromPoints || canBuyVowelFromWheel;

    useEffect(() => {
        if (!accTimerActive) { setAccTimer(3); return; }
        setAccTimer(3);
        const id = setInterval(() => setAccTimer(p => Math.max(0, p - 1)), 1000);
        return () => clearInterval(id);
    }, [accTimerActive]);

    // Buzz polling — poll every 300ms during auto rounds
    useEffect(() => {
        if (roundType !== 'auto' || !roundActive) {
            // Deactivate buzzers when round ends
            if (roundType === 'auto') {
                fetch('/api/buzz-control', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'deactivate' }),
                }).catch(() => { });
            }
            return;
        }
        const poll = async () => {
            try {
                const res = await fetch('/api/buzz');
                const data = await res.json();
                setBuzzState(data);
                // Only stop on genuinely NEW buzzes (prevents race condition after wrong answer)
                if (data.buzzedTeam !== null && data.timestamp > lastBuzzTs.current && autoRevealActive) {
                    lastBuzzTs.current = data.timestamp;
                    dispatch({ type: 'STOP_AUTO_REVEAL' });
                }
            } catch { /* ignore */ }
        };
        poll();
        const id = setInterval(poll, 300);
        return () => clearInterval(id);
    }, [roundType, roundActive, autoRevealActive, dispatch]);

    // Buzz control helpers
    const buzzControl = async (action, extra = {}) => {
        try {
            const res = await fetch('/api/buzz-control', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action, teams: teams.map(t => t.name), ...extra }),
            });
            const data = await res.json();
            setBuzzState(data);
        } catch { /* ignore */ }
    };

    // Reset buzz state on round change or game reset
    useEffect(() => {
        if (state.stage === 'setup') {
            buzzControl('reset', { teams: [] });
        } else if (state.stage === 'playing' || state.stage === 'roundSetup') {
            buzzControl('new-round', { round, roundType, teams: teams.map(t => t.name) });
        }
    }, [round, state.stage]); // eslint-disable-line react-hooks/exhaustive-deps

    const startAutoWithBuzz = () => {
        dispatch({ type: 'START_AUTO_REVEAL' });
        buzzControl('activate', {
            lockedTeams: buzzState?.lockedTeams || [],
            round,
            roundType,
        });
    };

    const handleBuzzCorrect = (teamIndex) => {
        dispatch({ type: 'BUZZ', payload: { teamIndex } });
        buzzControl('correct');
    };

    const handleBuzzWrong = () => {
        buzzControl('wrong');
        dispatch({ type: 'WRONG_PHRASE' });
        // Don't auto-resume — admin presses Start manually
        // Just stop the auto-reveal if it's running
        if (autoRevealActive) {
            dispatch({ type: 'STOP_AUTO_REVEAL' });
        }
        // Clear local buzz state immediately so Start button appears
        setBuzzState(prev => prev ? { ...prev, buzzedTeam: null } : prev);
    };

    const handleLetter = (letter) => {
        if (!roundActive || guessedLetters.includes(letter)) return;
        if (bonusMode) {
            dispatch({ type: 'BONUS_LETTER', payload: { letter } });
            setBonusMode(false);
        } else {
            dispatch({ type: 'GUESS_LETTER', payload: { letter } });
        }
    };
    const handleVowel = (letter) => {
        if (!roundActive || guessedLetters.includes(letter)) return;
        dispatch({ type: 'BUY_VOWEL', payload: { letter, fromWheel: canBuyVowelFromWheel && turnPhase === 'consonant' } });
    };
    const setWheel = (val) => {
        if (roundType === 'accelerated' && acceleratedValue === 0) {
            dispatch({ type: 'SET_ACCELERATED_VALUE', payload: { value: val } });
        } else {
            dispatch({ type: 'SET_WHEEL_VALUE', payload: { value: val } });
        }
    };

    const handleGuess = (correct) => {
        if (correct) dispatch({ type: 'SOLVE_PHRASE' });
        else dispatch({ type: 'WRONG_PHRASE' });
    };

    return (
        <div className="adm">
            {/* ═══ TOP ═══ */}
            <div className="adm-top">
                <span className="adm-round">{state.superfinale ? 'SUPERFINAŁ' : `R${round}/6`}</span>
                <span className="adm-round-name">{roundLabel}</span>
                <span className="adm-cat">{category}</span>
            </div>

            {/* ═══ TEAMS ═══ */}
            <div className="adm-teams">
                {teams.map((t, i) => {
                    const c = TEAM_COLORS[i];
                    const active = i === currentTeamIndex;
                    // Define simple deterministic PINs for the 5 teams
                    const pins = ['KOT', 'DOM', 'LIS', 'LAS', 'BYK'];
                    return (
                        <button key={t.id}
                            className={`adm-team ${active ? 'adm-team--active' : ''}`}
                            style={{ borderColor: active ? c : 'transparent', '--team-color': c }}
                            onClick={() => dispatch({ type: 'SET_TEAM', payload: { index: i } })}>
                            <span className="adm-team-dot" style={{ background: c }} />
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                                <span className="adm-team-name">{t.name}</span>
                                <span style={{ fontSize: '0.75rem', opacity: 0.5, marginTop: '2px', fontFamily: 'monospace' }}>
                                    Hasło: {pins[i]}
                                </span>
                            </div>
                            <span className="adm-team-scores">
                                <span className="adm-team-rnd-val">{t.roundPoints}</span>
                                <span className="adm-team-total-val">Σ {t.totalPoints}</span>
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* ═══ PHRASE ═══ */}
            <div className="adm-phrase">
                <span className="adm-phrase-label">Hasło:</span>
                <span className="adm-phrase-text">{phrase}</span>
            </div>

            {/* ═══ MINI PREVIEW ═══ */}
            {phrase && (
                <div className="adm-preview" style={{ borderColor: teamColor }}>
                    <div className="adm-preview-grid" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}>
                        {grid.map((row, ri) =>
                            row.map((cell, ci) => {
                                if (cell.type === 'empty') return <span key={`${ri}-${ci}`} className="adm-cell adm-cell--empty" />;
                                if (cell.type === 'gap') return <span key={`${ri}-${ci}`} className="adm-cell adm-cell--gap" />;
                                if (cell.type === 'punct') return <span key={`${ri}-${ci}`} className="adm-cell adm-cell--open">{cell.char}</span>;
                                return (
                                    <span key={`${ri}-${ci}`} className={`adm-cell ${cell.revealed ? 'adm-cell--open' : 'adm-cell--closed'}`}>
                                        {cell.revealed ? cell.char : ''}
                                    </span>
                                );
                            })
                        )}
                    </div>
                </div>
            )}

            {/* ═══ WHEEL + SPECIAL ═══ */}
            {(roundType === 'standard' || roundType === 'accelerated') && (
                <div className="adm-wheel-section">
                    <div className="adm-wheel-row">
                        <span className="adm-wheel-label">
                            {roundType === 'accelerated' && acceleratedValue > 0
                                ? `${acceleratedValue} pkt/rundę`
                                : wheelValue > 0
                                    ? `${wheelValue} pkt`
                                    : 'Wybierz wartość'}
                            {bonusMode && <span className="adm-bonus-badge">BONUS</span>}
                        </span>
                        <div className="adm-wheel-btns">
                            <div className="adm-wv-values">
                                {WHEEL_VALUES.map(v => (
                                    <button key={v}
                                        className={`adm-wv ${wheelValue === v ? 'adm-wv--active' : ''}`}
                                        onClick={() => setWheel(v)}
                                        disabled={!roundActive || bonusMode ||
                                            (roundType === 'standard' && turnPhase !== 'spin') ||
                                            (roundType === 'accelerated' && acceleratedValue > 0)}>
                                        {v}
                                    </button>
                                ))}
                            </div>
                            <div className="adm-wv-special">
                                {/* ═══ GUESS PHRASE ═══ */}
                                <div className="adm-guess" style={{ flexDirection: 'column', alignItems: 'stretch', position: 'relative' }}>
                                    <button className="btn btn--accent btn--sm" style={{ opacity: guessMode ? 0 : 1, pointerEvents: guessMode ? 'none' : 'auto' }} onClick={() => setGuessMode(true)}>
                                        Podają hasło
                                    </button>
                                    {guessMode && (
                                        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, display: 'flex', flexDirection: 'column', gap: '6px', background: 'var(--bg3)', zIndex: 10, padding: '8px', borderRadius: '8px', border: '1px solid var(--border2)', boxShadow: '0 4px 12px rgba(0,0,0,0.5)' }}>
                                            <span className="adm-guess-label" style={{ textAlign: 'center' }}>Hasło poprawne?</span>
                                            <div style={{ display: 'flex', gap: '6px' }}>
                                                <button className="btn btn--correct btn--sm" style={{ flex: 1 }} onClick={() => {
                                                    handleGuess(true);
                                                    setGuessMode(false);
                                                }}>
                                                    Dobrze
                                                </button>
                                                <button className="btn btn--wrong btn--sm" style={{ flex: 1 }} onClick={() => {
                                                    handleGuess(false);
                                                    setGuessMode(false);
                                                }}>
                                                    Źle
                                                </button>
                                            </div>
                                            <button className="btn btn--ghost btn--sm" onClick={() => setGuessMode(false)}>
                                                Anuluj
                                            </button>
                                        </div>
                                    )}
                                </div>
                                <div style={{ display: 'flex', gap: '6px' }}>
                                    <button className="adm-wv adm-wv--bankrupt"
                                        style={{ flex: 1 }}
                                        onClick={() => dispatch({ type: 'BANKRUPT' })}
                                        disabled={!roundActive || (roundType === 'standard' && turnPhase !== 'spin')}>
                                        Bankrut
                                    </button>
                                    <button className="adm-wv adm-wv--stop"
                                        style={{ flex: 1 }}
                                        onClick={() => dispatch({ type: 'LOSE_TURN' })}
                                        disabled={!roundActive || (roundType === 'standard' && turnPhase !== 'spin')}>
                                        Stop
                                    </button>
                                    <button className={`adm-wv adm-wv--bonus ${bonusMode ? 'adm-wv--active' : ''}`}
                                        style={{ flex: 1 }}
                                        onClick={() => { setBonusMode(!bonusMode); if (!bonusMode) setWheel(0); }}
                                        disabled={!roundActive || (roundType === 'standard' && turnPhase !== 'spin')}>
                                        Bonus
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══ CONSONANTS ═══ */}
            {(roundType === 'standard' || roundType === 'accelerated') && (
                <div className="adm-letters">
                    <div className="adm-letters-header">
                        <span className="adm-letters-title">Spółgłoski</span>
                    </div>
                    <div className="adm-letter-grid">
                        {CONSONANTS.map(l => (
                            <button key={l}
                                className={`adm-ltr ${guessedLetters.includes(l) ? (revealedLetters.includes(l) ? 'adm-ltr--hit' : 'adm-ltr--miss') : ''}`}
                                onClick={() => handleLetter(l)}
                                disabled={guessedLetters.includes(l) || !roundActive ||
                                    (!bonusMode && roundType === 'standard' && turnPhase !== 'consonant') ||
                                    (!bonusMode && roundType === 'accelerated' && acceleratedValue === 0)}>
                                {l}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* ═══ VOWELS ═══ */}
            {(roundType === 'standard' || roundType === 'accelerated') && (
                <div className="adm-letters">
                    <div className="adm-letters-header">
                        <span className="adm-letters-title">Samogłoski</span>
                        <span className="adm-letters-hint">
                            {canBuyVowelFromWheel ? '(z koła — za darmo!)' : freeVowels ? '(darmowe)' : `(${VOWEL_COST} pkt)`}
                        </span>
                    </div>
                    <div className="adm-letter-grid">
                        {ALL_VOWELS.map(l => (
                            <button key={l}
                                className={`adm-ltr adm-ltr--vowel ${guessedLetters.includes(l) ? (revealedLetters.includes(l) ? 'adm-ltr--hit' : 'adm-ltr--miss') : ''}`}
                                onClick={() => handleVowel(l)}
                                disabled={guessedLetters.includes(l) || !roundActive}>
                                {l}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* ═══ POST-HIT BAR ═══ */}
            {roundType === 'standard' && (
                <div className={`adm-posthit ${turnPhase === 'postHit' ? 'adm-posthit--visible' : ''}`}>
                    <button className="btn btn--accent btn--sm" onClick={() => dispatch({ type: 'CONTINUE_TURN' })}
                        disabled={turnPhase !== 'postHit'}>Kręć dalej →</button>
                </div>
            )}

            {/* R3: Timer + Confirm (during timer AND after expiry) */}
            {(accTimerActive || turnPhase === 'timerExpired') && (
                <div className="acc-timer-panel">
                    <div className="acc-timer">
                        <span className="acc-timer-num">{accTimerActive ? accTimer : '0'}</span>
                        <span className="acc-timer-label">sek.</span>
                    </div>
                    <div className="acc-confirm">
                        <span className="acc-confirm-label">Czy odpowiada?</span>
                        <div className="acc-confirm-btns">
                            <button className="btn btn--accent btn--sm" onClick={() => {
                                dispatch({ type: 'STOP_ACC_TIMER' });
                            }}>Tak</button>
                            <button className="btn btn--ghost btn--sm" onClick={() => {
                                dispatch({ type: 'LOSE_TURN' });
                            }}>Nie</button>
                        </div>
                    </div>
                </div>
            )}

            {/* R3: After "Tak" — confirm correct or wrong */}
            {roundType === 'accelerated' && !accTimerActive && roundActive && turnPhase === 'answering' && (
                <div className="acc-answer-panel">
                    <span className="acc-answer-label">Odpowiedź:</span>
                    <button className="btn btn--correct btn--sm" onClick={() => dispatch({ type: 'SOLVE_PHRASE' })}>
                        Dobrze
                    </button>
                    <button className="btn btn--wrong btn--sm" onClick={() => dispatch({ type: 'WRONG_PHRASE' })}>
                        Źle
                    </button>
                </div>
            )}


            {/* ═══ AUTO-REVEAL ═══ */}
            {roundType === 'auto' && (
                <>
                    <div className="adm-auto-section">
                        <div className="adm-auto-btns">
                            {roundActive && !autoRevealActive && (buzzState?.buzzedTeam === null || buzzState?.buzzedTeam === undefined) && (
                                <button className="btn btn--accent" onClick={startAutoWithBuzz}>Start</button>
                            )}
                            {autoRevealActive && (
                                <button className="btn btn--danger" onClick={() => {
                                    dispatch({ type: 'STOP_AUTO_REVEAL' });
                                    buzzControl('deactivate');
                                }}>Stop</button>
                            )}
                        </div>

                        {/* Buzz incoming */}
                        {buzzState?.buzzedTeam !== null && buzzState?.buzzedTeam !== undefined && roundActive && (
                            <div className="adm-buzz-alert">
                                <span className="adm-buzz-alert-team"
                                    style={{ color: TEAM_COLORS[buzzState.buzzedTeam] }}>
                                    {teams[buzzState.buzzedTeam]?.name || `Drużyna ${buzzState.buzzedTeam + 1}`}
                                </span>
                                <span> odpowiada!</span>
                                <div className="adm-buzz-alert-btns">
                                    <button className="btn btn--accent btn--sm"
                                        onClick={() => handleBuzzCorrect(buzzState.buzzedTeam)}>
                                        Dobrze
                                    </button>
                                    <button className="btn btn--danger btn--sm"
                                        onClick={handleBuzzWrong}>
                                        Źle
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Locked teams display */}
                        {buzzState?.lockedTeams?.length > 0 && (
                            <div className="adm-locked">
                                Zablokowane: {buzzState.lockedTeams.map(i => teams[i]?.name).filter(Boolean).join(', ')}
                            </div>
                        )}
                    </div>

                    {/* Manual buzzer fallback outside the main auto section to prevent jumps */}
                    <div className="adm-auto-section adm-manual-buzz-section">
                        <span className="adm-buzz-label">Ręczny buzzer:</span>
                        <div className="adm-buzz">
                            {teams.map((t, i) => (
                                <button key={t.id} className="adm-buzz-btn"
                                    style={{ borderColor: TEAM_COLORS[i], color: TEAM_COLORS[i] }}
                                    onClick={() => handleBuzzCorrect(i)}
                                    disabled={!roundActive}>
                                    {t.name}
                                </button>
                            ))}
                        </div>
                    </div>
                </>
            )}


            {/* ═══ FOOTER ═══ */}
            <div className="adm-footer">
                {state.stage === 'results' && (
                    <button className="btn btn--accent" onClick={() => dispatch({ type: 'RESET_GAME' })}>
                        Nowa gra
                    </button>
                )}
                {state.stage !== 'results' && !roundActive && (
                    <button className="btn btn--accent" onClick={() => dispatch({ type: 'END_ROUND' })}>
                        {(state.superfinale || round >= 6) ? 'Zakończ grę' : 'Następna runda →'}
                    </button>
                )}
                {state.stage !== 'results' && (
                    <button className="btn btn--ghost btn--sm" onClick={() => dispatch({ type: 'CANCEL_ROUND' })}>Anuluj rundę</button>
                )}
            </div>

            {/* Undo (multi-step) */}
            <button className={`undo-btn ${canUndo ? '' : 'undo-btn--disabled'}`} onClick={undo} title="Cofnij" disabled={!canUndo}>↩</button>
        </div>
    );
}
