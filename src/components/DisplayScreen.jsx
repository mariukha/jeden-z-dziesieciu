import { useGame } from '../context/GameContext';

export default function DisplayScreen() {
    const { state } = useGame();
    const { players, stage, currentPlayerIndex, stage3Part, stage3QuestionNumber,
        stage1Round, lastCorrectPlayer, stage3DirectedBy, selectingTarget,
        awaitingAnswer, awaitingBuzzerAnswer, awaitingDirectedAnswer, stage3Selecting } = state;

    const currentPlayer = currentPlayerIndex >= 0 && currentPlayerIndex < players.length
        ? players[currentPlayerIndex]
        : null;

    // Only highlight the active player when they are actually answering
    const highlightId = (() => {
        if (!currentPlayer) return null;
        if (stage === 'stage1') return currentPlayer.id;            // always answering
        if (stage === 'stage2' && awaitingAnswer) return currentPlayer.id;
        if (stage === 'stage3' && (awaitingBuzzerAnswer || awaitingDirectedAnswer)) return currentPlayer.id;
        return null;
    })();

    const activePlayers = players.filter((p) => !p.isEliminated);

    const stageLabels = {
        setup: '',
        stage1: `Etap I · Runda ${stage1Round || 1}`,
        stage2: 'Etap II · Pojedynek',
        stage3: `Finał · Część ${stage3Part || 1}`,
        results: 'Wyniki',
    };

    const isStage3 = stage === 'stage3';
    const isResults = stage === 'results';

    // Stage 2 is "done" when 3 or fewer active players remain
    const stage2Done = stage === 'stage2' && activePlayers.length <= 3;
    // Stage 1 done when both rounds are complete (host shows transition screen)
    const stage1Done = stage === 'stage1' && (state.stage1RoundDone || false);

    const sorted = isResults
        ? [...players].sort((a, b) => {
            if (a.isEliminated && !b.isEliminated) return 1;
            if (!a.isEliminated && b.isEliminated) return -1;
            return b.points - a.points;
        })
        : null;

    const stage3Sorted = isStage3
        ? [...activePlayers].sort((a, b) => b.points - a.points)
        : null;

    const chooserName = stage === 'stage2' && selectingTarget && lastCorrectPlayer && !stage2Done
        ? players.find((p) => p.id === lastCorrectPlayer)?.name
        : null;

    const directorName = isStage3 && stage3DirectedBy
        ? players.find((p) => p.id === stage3DirectedBy)?.name
        : null;

    return (
        <div className="display-root">
            <header className="display-header">
                <div className="display-header-row">
                    <img src="/icon.png" alt="" className="display-icon" />
                    <h1 className="display-logo">
                        <span className="logo-jeden">Jeden</span>
                        <span className="logo-z">z</span>
                        <span className="logo-dziesieciu">Dziesięciu</span>
                    </h1>
                </div>
                {stageLabels[stage] && <p className="display-stage">{stageLabels[stage]}</p>}
                {isStage3 && (
                    <p className="display-meta">Pyt. {stage3QuestionNumber}/40</p>
                )}
            </header>

            {stage === 'setup' && (
                <div className="display-waiting">Oczekiwanie na rozpoczęcie gry…</div>
            )}

            {/* Stage 1 & 2: Big board */}
            {(stage === 'stage1' || stage === 'stage2') && (
                <>
                    <div className="display-board">
                        {players.map((p) => {
                            const isActive = highlightId && p.id === highlightId;
                            return (
                                <div
                                    key={p.id}
                                    className={[
                                        'db-card',
                                        isActive ? 'db-card--active' : '',
                                        p.isEliminated ? 'db-card--out' : '',
                                    ].filter(Boolean).join(' ')}
                                >
                                    <span className="db-num">#{p.number}</span>
                                    <span className="db-name">{p.name}</span>
                                    <div className="db-lives">
                                        {[0, 1, 2].map((i) => (
                                            <span key={i} className={`db-heart ${i < p.lives ? 'db-heart--on' : ''}`}>♥</span>
                                        ))}
                                    </div>
                                    {p.isEliminated && <span className="db-out-x" />}
                                </div>
                            );
                        })}
                    </div>
                    <div className="display-info-spacer">
                        {chooserName && (
                            <div className="display-info-below">
                                <strong>{chooserName}</strong> wskazuje przeciwnika…
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* Stage 3: Scoreboard */}
            {isStage3 && stage3Sorted && (
                <>
                    <div className="display-final-board">
                        {stage3Sorted.map((p, i) => {
                            const isActive = highlightId && p.id === highlightId;
                            return (
                                <div
                                    key={p.id}
                                    className={[
                                        'df-card',
                                        i === 0 ? 'df-card--first' : '',
                                        isActive ? 'df-card--active' : '',
                                    ].filter(Boolean).join(' ')}
                                >
                                    <span className="df-rank">{i + 1}.</span>
                                    <span className="df-num">#{p.number}</span>
                                    <span className="df-name">{p.name}</span>
                                    <span className="df-pts">{p.points} pkt</span>
                                    <div className="df-lives">
                                        {[0, 1, 2].map((j) => (
                                            <span key={j} className={`df-heart ${j < p.lives ? 'df-heart--on' : ''}`}>♥</span>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    <div className="display-info-spacer">
                        {directorName && stage3Part === 2 && stage3Selecting && (
                            <div className="display-info-below">
                                <strong>{directorName}</strong> wybiera…
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* Results */}
            {isResults && sorted && (
                <div className="display-results">
                    <div className="dr-winner">
                        <h2>Zwycięzca</h2>
                        <div className="dr-winner-name">{sorted[0]?.name}</div>
                        <div className="dr-winner-pts">{sorted[0]?.points} pkt</div>
                    </div>
                    <div className="dr-list">
                        {sorted.map((p, i) => (
                            <div key={p.id} className={`dr-row ${p.isEliminated ? 'dr-row--out' : ''}`}>
                                <span className="dr-rank">{i + 1}.</span>
                                <span className="dr-name">#{p.number} {p.name}</span>
                                <span className="dr-pts">{p.points}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
