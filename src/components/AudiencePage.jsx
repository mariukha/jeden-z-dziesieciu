import { useState, useEffect } from 'react';
import { useGame, ROUND_CONFIG, TEAM_COLORS } from '../context/GameContext';

function nbspMembers(str) {
    if (!str) return str;
    return str.split(',').map(name => {
        const trimmed = name.trim();
        return trimmed.replace(/^(\S{1,3})\s+/g, '$1\u00a0');
    }).join(', ');
}

export default function AudiencePage() {
    const { state } = useGame();
    const { stage, teams, round, currentTeamIndex, roundActive, roundType } = state;
    const cfg = ROUND_CONFIG[round] || {};

    const ranked = [...teams].map((t, i) => ({ ...t, _origIdx: i }));
    // In Superfinał results: solver first, then by points (matches ScoreDisplay)
    const solverId = state.superfinaleSolverId;
    if (stage === 'results' && state.superfinale && solverId != null) {
        ranked.sort((a, b) => {
            if (a._origIdx === solverId) return -1;
            if (b._origIdx === solverId) return 1;
            return b.totalPoints - a.totalPoints;
        });
    } else {
        ranked.sort((a, b) => b.totalPoints - a.totalPoints);
    }

    const isSetup = stage === 'setup';
    const isResults = stage === 'results' || stage === 'superfinaleSetup';
    const isSuperfinale = state.superfinale;
    const isAutoRound = roundType === 'auto';

    const winnerTeam = state.superfinaleWinnerTeam;

    // Poll buzz API for auto rounds (R1, R5)
    const [buzzedTeam, setBuzzedTeam] = useState(null);
    useEffect(() => {
        if (!isAutoRound || !roundActive) { setBuzzedTeam(null); return; }
        const poll = async () => {
            try {
                const res = await fetch('/api/buzz');
                const data = await res.json();
                setBuzzedTeam(data.buzzedTeam);
            } catch { /* */ }
        };
        poll();
        const id = setInterval(poll, 400);
        return () => clearInterval(id);
    }, [isAutoRound, roundActive]);

    // Determine which team to highlight
    const getHighlightIdx = () => {
        if (!roundActive || isResults || isSetup) return -1;
        if (isAutoRound) return buzzedTeam ?? -1;
        return currentTeamIndex;
    };
    const highlightIdx = getHighlightIdx();

    return (
        <div className="aud-root">
            <header className="aud-header">
                <h1 className="aud-title">Koło Fortuny</h1>
                {!isSetup && (
                    <div className="aud-round-info">
                        {isResults && isSuperfinale
                            ? 'SUPERFINAŁ — Wyniki'
                            : isResults || stage === 'superfinaleSetup'
                                ? 'Wyniki po 6 rundach'
                                : isSuperfinale
                                    ? 'SUPERFINAŁ'
                                    : `Runda ${round} / 6`}
                        {!isResults && !isSetup && (
                            <span className="aud-round-type">{cfg.label}</span>
                        )}
                    </div>
                )}
            </header>

            {isSetup ? (
                <div className="aud-waiting">
                    <p>Oczekiwanie na rozpoczęcie gry</p>
                </div>
            ) : (
                <>
                    {isResults && isSuperfinale && solverId != null && (
                        <div className="aud-winner-banner">
                            <div className="aud-winner-label">Zwycięzca gry</div>
                            <div className="aud-winner-name">{teams[solverId]?.name}</div>
                        </div>
                    )}

                    {stage === 'superfinaleSetup' && winnerTeam && (
                        <div className="aud-winner-banner">
                            <div className="aud-winner-label">Lider po 6 rundach</div>
                            <div className="aud-winner-name">{winnerTeam.name}</div>
                        </div>
                    )}

                    <div className="aud-teams">
                        {ranked.map((t, i) => {
                            const color = TEAM_COLORS[t._origIdx] || '#888';
                            const isActive = t._origIdx === highlightIdx;
                            return (
                                <div key={t.id}
                                    className={`aud-card ${isActive ? 'aud-card--active' : ''}`}
                                    style={{ '--tc': color }}>
                                    <div className="aud-card-rank">{i + 1}</div>
                                    <div className="aud-card-dot" style={{ background: color }} />
                                    <div className="aud-card-info">
                                        <div className="aud-card-name">{t.name}</div>
                                        {t.members && (
                                            <div className="aud-card-members">{nbspMembers(t.members)}</div>
                                        )}
                                    </div>
                                    <div className="aud-card-points">
                                        <div className="aud-card-total">{t.totalPoints}</div>
                                        {t.roundPoints !== 0 && !isResults && (
                                            <div className={`aud-card-round ${t.roundPoints < 0 ? 'aud-card-round--neg' : ''}`}>
                                                {t.roundPoints > 0 ? '+' : ''}{t.roundPoints} w rundzie
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}
        </div>
    );
}
