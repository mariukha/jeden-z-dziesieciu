import { useState, useEffect } from 'react';
import { useGame, ROUND_CONFIG, TEAM_COLORS } from '../context/GameContext';

// Keep short prefixes (dr, mgr, inż, etc.) on the same line as the next word
function nbspMembers(str) {
    if (!str) return str;
    // For each comma-separated name, replace space after short prefix with nbsp
    return str.split(',').map(name => {
        const trimmed = name.trim();
        // Match prefix ≤3 chars followed by space and more text
        return trimmed.replace(/^(\S{1,3})\s+/g, '$1\u00a0');
    }).join(', ');
}

export default function ScoreDisplay() {
    const { state } = useGame();
    const { stage, teams, currentTeamIndex, round, roundActive, roundType } = state;
    const cfg = ROUND_CONFIG[round] || {};

    // Poll buzz API for auto rounds to highlight buzzing team
    const [buzzedTeam, setBuzzedTeam] = useState(null);
    useEffect(() => {
        if (roundType !== 'auto' || stage !== 'playing') {
            setBuzzedTeam(null);
            return;
        }
        const poll = async () => {
            try {
                const res = await fetch('/api/buzz');
                const data = await res.json();
                setBuzzedTeam(data.buzzedTeam);
            } catch { /* ignore */ }
        };
        poll();
        const id = setInterval(poll, 300);
        return () => clearInterval(id);
    }, [roundType, stage]);

    // Check if phrase is solved
    const phrase = state.phrase || '';
    const revealedLetters = state.revealedLetters || [];
    const isSolved = !roundActive && stage === 'playing' && phrase &&
        revealedLetters.length >= new Set(phrase.replace(/[^A-ZĄĆĘŁŃÓŚŹŻ]/g, '').split('')).size;

    if (stage === 'setup') {
        return (
            <div className="sc-root">
                <div className="sc-center">
                    <h1 className="sc-logo">Koło Fortuny</h1>
                </div>
            </div>
        );
    }

    if (stage === 'superfinaleSetup') {
        const sorted = [...teams].sort((a, b) => b.totalPoints - a.totalPoints);
        const winnerTeam = state.superfinaleWinnerTeam;
        return (
            <div className="sc-root">
                <h1 className="sc-results-title" style={{ marginBottom: '8px', color: 'var(--gold, #fbbf24)' }}>Wyniki po 6 rundach</h1>
                <p style={{ textAlign: 'center', fontSize: '1.2rem', color: 'var(--gold, #fbbf24)', marginBottom: '24px' }}>
                    {winnerTeam?.name} przechodzi do Superfinału!
                </p>
                <div className="sc-teams">
                    {sorted.map((t, i) => {
                        const origIdx = teams.findIndex(ot => ot.id === t.id);
                        const color = TEAM_COLORS[origIdx] || '#888';
                        const isWinner = winnerTeam && t.id === winnerTeam.id;
                        return (
                            <div key={t.id}
                                className={`sc-card ${isWinner ? 'sc-card--active' : ''}`}
                                style={{
                                    borderColor: isWinner ? color : 'rgba(255,255,255,0.1)',
                                    '--tc': color,
                                    position: 'relative',
                                    paddingTop: '46px',
                                    minHeight: '220px'
                                }}>
                                <div style={{
                                    position: 'absolute',
                                    top: '-20px',
                                    background: isWinner ? 'var(--gold, #fbbf24)' : 'var(--bg3)',
                                    color: isWinner ? '#000' : 'var(--text2)',
                                    border: isWinner ? 'none' : '1px solid var(--border)',
                                    width: '40px',
                                    height: '40px',
                                    borderRadius: '50%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontFamily: 'var(--font-d)',
                                    fontWeight: '800',
                                    fontSize: '1.4rem',
                                    boxShadow: isWinner ? '0 4px 12px rgba(251, 191, 36, 0.4)' : 'none'
                                }}>
                                    {i + 1}
                                </div>
                                <div className="sc-card-dot" style={{ background: color, marginBottom: '12px', width: '14px', height: '14px' }} />
                                <span className="sc-card-name" style={{ fontSize: '1.5rem', marginBottom: '4px' }}>{t.name}</span>
                                {t.members && (
                                    <div style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.4)', textAlign: 'center', marginBottom: '8px', lineHeight: '1.2' }}>
                                        {nbspMembers(t.members)}
                                    </div>
                                )}
                                <div style={{ flex: 1 }} />
                                <span className="sc-card-round-pts" style={{ fontSize: '3rem' }}>
                                    {t.totalPoints}
                                </span>
                                <span className="sc-card-unit" style={{ marginTop: '4px', fontSize: '0.9rem' }}>punktów</span>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    }

    if (stage === 'results') {
        // Superfinał results: show individual winner
        if (state.superfinale) {
            const solverId = state.superfinaleSolverId;
            // Sort: solver first, then by points
            const ranked = [...teams].map((t, i) => ({ ...t, _idx: i }));
            ranked.sort((a, b) => {
                if (a._idx === solverId) return -1;
                if (b._idx === solverId) return 1;
                return b.totalPoints - a.totalPoints;
            });
            return (
                <div className="sc-root">
                    <h1 className="sc-results-title" style={{ marginBottom: '8px' }}>SUPERFINAŁ</h1>
                    <p style={{ textAlign: 'center', fontSize: '1.3rem', marginBottom: '20px' }}>
                        Zwycięzca gry — <span style={{ color: 'var(--gold, #fbbf24)', fontWeight: 700 }}>{solverId != null ? teams[solverId]?.name : '?'}</span>
                    </p>
                    <div className="sc-teams">
                        {ranked.map((t, i) => {
                            const color = TEAM_COLORS[t._idx % TEAM_COLORS.length] || '#888';
                            const isWinner = t._idx === solverId;
                            return (
                                <div key={t.id}
                                    className={`sc-card ${isWinner ? 'sc-card--active' : ''}`}
                                    style={{
                                        borderColor: isWinner ? 'var(--gold, #fbbf24)' : 'rgba(255,255,255,0.1)',
                                        '--tc': color,
                                        position: 'relative',
                                        paddingTop: '46px',
                                        minHeight: '220px'
                                    }}>
                                    <div style={{
                                        position: 'absolute',
                                        top: '-20px',
                                        background: isWinner ? 'var(--gold, #fbbf24)' : 'var(--bg3)',
                                        color: isWinner ? '#000' : 'var(--text2)',
                                        border: isWinner ? 'none' : '1px solid var(--border)',
                                        width: '40px',
                                        height: '40px',
                                        borderRadius: '50%',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontFamily: 'var(--font-d)',
                                        fontWeight: '800',
                                        fontSize: '1.4rem',
                                        boxShadow: isWinner ? '0 4px 12px rgba(251, 191, 36, 0.4)' : 'none'
                                    }}>
                                        {isWinner ? '🏆' : i + 1}
                                    </div>
                                    <span className="sc-card-name" style={{ fontSize: '1.5rem', marginBottom: '4px' }}>{t.name}</span>
                                    <div style={{ flex: 1 }} />
                                    <span className="sc-card-round-pts" style={{ fontSize: '3rem' }}>
                                        {t.totalPoints}
                                    </span>
                                    <span className="sc-card-unit" style={{ marginTop: '4px', fontSize: '0.9rem' }}>
                                        {isWinner ? 'ZWYCIĘZCA' : 'punktów'}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            );
        }

        // Normal team results
        const sorted = [...teams].sort((a, b) => b.totalPoints - a.totalPoints);
        const winnerPts = sorted[0]?.totalPoints || 0;
        return (
            <div className="sc-root">
                <h1 className="sc-results-title" style={{ marginBottom: '20px' }}>Wyniki końcowe</h1>
                <div className="sc-teams">
                    {sorted.map((t, i) => {
                        const origIdx = teams.findIndex(ot => ot.id === t.id);
                        const color = TEAM_COLORS[origIdx] || '#888';
                        const isWinner = t.totalPoints === winnerPts && winnerPts > 0;
                        return (
                            <div key={t.id}
                                className={`sc-card ${isWinner ? 'sc-card--active' : ''}`}
                                style={{
                                    borderColor: isWinner ? color : 'rgba(255,255,255,0.1)',
                                    '--tc': color,
                                    position: 'relative',
                                    paddingTop: '46px',
                                    minHeight: '220px'
                                }}>
                                <div style={{
                                    position: 'absolute',
                                    top: '-20px',
                                    background: isWinner ? 'var(--gold)' : 'var(--bg3)',
                                    color: isWinner ? '#000' : 'var(--text2)',
                                    border: isWinner ? 'none' : '1px solid var(--border)',
                                    width: '40px',
                                    height: '40px',
                                    borderRadius: '50%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontFamily: 'var(--font-d)',
                                    fontWeight: '800',
                                    fontSize: '1.4rem',
                                    boxShadow: isWinner ? '0 4px 12px rgba(251, 191, 36, 0.4)' : 'none'
                                }}>
                                    {i + 1}
                                </div>
                                <div className="sc-card-dot" style={{ background: color, marginBottom: '12px', width: '14px', height: '14px' }} />
                                <span className="sc-card-name" style={{ fontSize: '1.5rem', marginBottom: '4px' }}>{t.name}</span>
                                {t.members && (
                                    <div style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.4)', textAlign: 'center', marginBottom: '8px', lineHeight: '1.2' }}>
                                        {nbspMembers(t.members)}
                                    </div>
                                )}
                                <div style={{ flex: 1 }} />
                                <span className="sc-card-round-pts" style={{ fontSize: '3rem' }}>
                                    {t.totalPoints}
                                </span>
                                <span className="sc-card-unit" style={{ marginTop: '4px', fontSize: '0.9rem' }}>punktów</span>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    }

    // Determine which team is highlighted
    const getActiveTeam = (i) => {
        // Auto rounds: highlight buzzed team
        if (roundType === 'auto') {
            if (buzzedTeam !== null && buzzedTeam !== undefined && buzzedTeam === i) return true;
            if (isSolved && i === currentTeamIndex) return true;
            return false;
        }
        // Standard/accelerated: highlight current team (active or solved)
        if (i === currentTeamIndex && stage === 'playing' && (roundActive || isSolved)) return true;
        return false;
    };

    return (
        <div className="sc-root">
            <div className="sc-header">
                <span className="sc-round">{state.superfinale ? 'Superfinał' : `Runda ${round}`}</span>
                <span className="sc-round-name">{cfg.label}</span>
            </div>

            <div className="sc-teams">
                {teams.map((t, i) => {
                    const color = TEAM_COLORS[i] || '#888';
                    const isActive = getActiveTeam(i);
                    return (
                        <div key={t.id}
                            className={`sc-card ${isActive ? 'sc-card--active' : ''}`}
                            style={{
                                borderColor: isActive ? color : 'transparent',
                                '--tc': color,
                            }}>
                            <div className="sc-card-dot" style={{ background: color }} />
                            <div className="sc-card-name" style={{ marginBottom: t.members ? '0' : '10px' }}>{t.name}</div>
                            {t.members && (
                                <div style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.4)', textAlign: 'center', marginBottom: '8px', lineHeight: '1.2' }}>
                                    {nbspMembers(t.members)}
                                </div>
                            )}

                            <div style={{ flex: 1 }}></div>

                            <div className="sc-card-round-pts">
                                {isSolved && !state.superfinale && currentTeamIndex !== i ? '0' : (t.roundPoints > 0 ? `+${t.roundPoints}` : t.roundPoints)}
                            </div>
                            <div className="sc-card-unit">w tej rundzie</div>
                            <div className="sc-card-total">Σ {t.totalPoints}</div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
