import { useGame } from '../context/GameContext';
import PlayerCard from './PlayerCard';
import QuestionPanel from './QuestionPanel';
import { useQuestions } from '../hooks/useQuestions';

export default function Stage1Screen() {
    const { state, dispatch } = useGame();
    const { players, currentPlayerIndex, stage1Round, stage1QuestionCount, stage1CorrectCount } = state;
    const { next: nextQuestion } = useQuestions();

    const stageDone = currentPlayerIndex === -1;
    const currentPlayer = !stageDone && currentPlayerIndex >= 0 && currentPlayerIndex < players.length
        ? players[currentPlayerIndex]
        : null;

    const answer = (correct) => {
        if (!currentPlayer) return;
        dispatch({ type: 'STAGE1_ANSWER', payload: { playerId: currentPlayer.id, correct } });
        nextQuestion();
    };

    const activePlayers = players.filter((p) => !p.isEliminated);
    const eliminatedCount = players.filter((p) => p.isEliminated).length;

    const adjustLife = (playerId, delta) => {
        dispatch({ type: 'ADJUST_LIFE', payload: { playerId, delta } });
    };

    return (
        <div className="screen">
            <header className="stage-hdr">
                <h2 className="stage-label">Etap I &mdash; Eliminacja</h2>
                <p className="stage-desc">
                    Dwie rundy pytań po kole. Brak poprawnej odpowiedzi na oba pytania eliminuje.
                </p>
                {!stageDone && <span className="stage-stat">Runda {stage1Round} / 2</span>}
            </header>

            {currentPlayer && !stageDone ? (
                <section className="action-panel">
                    <span className="tag">Runda {stage1Round}</span>
                    <PlayerCard player={currentPlayer} isActive size="large" />
                    <div className="controls">
                        <button className="btn btn--correct" onClick={() => answer(true)}>Dobrze</button>
                        <button className="btn btn--wrong" onClick={() => answer(false)}>Źle</button>
                    </div>
                </section>
            ) : (
                <section className="action-panel action-panel--done">
                    <h3>Etap I zakończony</h3>
                    <p>
                        Dalej przechodzi: <strong>{activePlayers.length}</strong>
                        {eliminatedCount > 0 && <> &middot; Odpadło: <strong>{eliminatedCount}</strong></>}
                    </p>
                    <button className="btn btn--accent btn--lg" onClick={() => dispatch({ type: 'START_STAGE2' })}>
                        Przejdź do Etapu II
                    </button>
                </section>
            )}

            {!stageDone && <QuestionPanel />}

            <div className="board">
                {players.map((p) => (
                    <PlayerCard key={p.id} player={p} isActive={currentPlayer && p.id === currentPlayer.id} compact onAdjustLife={adjustLife} />
                ))}
            </div>
        </div>
    );
}
