import { useGame } from '../context/GameContext';
import PlayerCard from './PlayerCard';
import QuestionPanel from './QuestionPanel';
import { useQuestions } from '../hooks/useQuestions';

export default function Stage2Screen() {
    const { state, dispatch } = useGame();
    const { next: nextQuestion } = useQuestions();
    const {
        players,
        currentPlayerIndex,
        selectingTarget,
        awaitingAnswer,
        lastCorrectPlayer,
    } = state;

    const activePlayers = players.filter((p) => !p.isEliminated);
    const currentPlayer = players[currentPlayerIndex];
    const shouldAdvance = activePlayers.length <= 3;

    const chooser = lastCorrectPlayer
        ? players.find((p) => p.id === lastCorrectPlayer)
        : null;

    const selectablePlayers = chooser
        ? activePlayers.filter((p) => p.id !== chooser.id)
        : [];

    const handleAnswer = (correct) => {
        if (!currentPlayer) return;
        dispatch({ type: 'STAGE2_ANSWER', payload: { playerId: currentPlayer.id, correct } });
        nextQuestion();
    };

    const handleSelect = (id) => {
        dispatch({ type: 'STAGE2_SELECT_PLAYER', payload: { playerId: id } });
    };

    const adjustLife = (playerId, delta) => {
        dispatch({ type: 'ADJUST_LIFE', payload: { playerId, delta } });
    };

    return (
        <div className="screen">
            <header className="stage-hdr">
                <h2 className="stage-label">Etap II &mdash; Pojedynek</h2>
                <p className="stage-desc">
                    Poprawna odpowiedź → wskaż przeciwnika. Gra do zostania 3 graczy.
                </p>
                <span className="stage-stat">Pozostało: {activePlayers.length} graczy</span>
            </header>

            {shouldAdvance ? (
                <section className="action-panel action-panel--done">
                    <h3>Etap II zakończony</h3>
                    <p>Do finału przechodzą {activePlayers.length} gracze:</p>
                    <div className="finalists">
                        {activePlayers.map((p) => (
                            <PlayerCard key={p.id} player={p} isActive size="large" />
                        ))}
                    </div>
                    <button className="btn btn--accent btn--lg" onClick={() => dispatch({ type: 'START_STAGE3' })}>
                        Przejdź do Finału
                    </button>
                </section>
            ) : selectingTarget && chooser ? (
                <section className="action-panel">
                    <div className="select-prompt">
                        <strong>{chooser.name}</strong> wskazuje przeciwnika:
                    </div>
                    <div className="select-grid">
                        {selectablePlayers.map((p) => (
                            <PlayerCard
                                key={p.id}
                                player={p}
                                isSelectable
                                onClick={() => handleSelect(p.id)}
                            />
                        ))}
                    </div>
                </section>
            ) : awaitingAnswer && currentPlayer ? (
                <section className="action-panel">
                    <PlayerCard player={currentPlayer} isActive size="large" />
                    <div className="controls">
                        <button className="btn btn--correct" onClick={() => handleAnswer(true)}>
                            Dobrze
                        </button>
                        <button className="btn btn--wrong" onClick={() => handleAnswer(false)}>
                            Źle
                        </button>
                    </div>
                </section>
            ) : null}

            {!shouldAdvance && <QuestionPanel hidden={selectingTarget} />}

            <div className="board">
                {players.map((p) => (
                    <PlayerCard
                        key={p.id}
                        player={p}
                        isActive={currentPlayer && p.id === currentPlayer.id}
                        compact
                        onAdjustLife={adjustLife}
                    />
                ))}
            </div>
        </div>
    );
}
