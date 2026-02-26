import { useState, useEffect } from 'react';
import { useGame, ROUND_CONFIG, TEAM_COLORS } from '../context/GameContext';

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

    if (stage === 'results') {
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
                                        {t.members}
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
                <span className="sc-round">Runda {round}</span>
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
                                    {t.members}
                                </div>
                            )}

                            <div style={{ flex: 1 }}></div>

                            <div className="sc-card-round-pts">
                                {isSolved && currentTeamIndex !== i ? '0' : (t.roundPoints > 0 ? `+${t.roundPoints}` : t.roundPoints)}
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
