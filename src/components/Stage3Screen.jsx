import { useGame } from '../context/GameContext';
import PlayerCard from './PlayerCard';
import QuestionPanel from './QuestionPanel';
import { useQuestions } from '../hooks/useQuestions';

export default function Stage3Screen() {
    const { state, dispatch } = useGame();
    const { next: nextQuestion } = useQuestions();
    const {
        players,
        stage3Part,
        stage3DirectedBy,
        stage3QuestionNumber,
        buzzerActive,
        awaitingBuzzerAnswer,
        currentPlayerIndex,
        stage3SelfPick,
        stage3BuzzerCorrectCounts,
        stage3FallbackBuzzer,
    } = state;

    const activePlayers = players.filter((p) => !p.isEliminated);
    const currentPlayer = players[currentPlayerIndex];
    const director = players.find((p) => p.id === stage3DirectedBy);

    const MAX_QUESTIONS = 40;
    const questionsLeft = MAX_QUESTIONS - stage3QuestionNumber;
    const onlyOneLeft = activePlayers.length <= 1;
    const questionsExhausted = stage3QuestionNumber >= MAX_QUESTIONS;
    const gameOver = onlyOneLeft || questionsExhausted;

    const sorted = [...activePlayers].sort((a, b) => b.points - a.points);

    const endGame = () => dispatch({ type: 'END_GAME' });

    /* ── Part 1 handlers ── */
    const buzzerPress = (id) => dispatch({ type: 'STAGE3_BUZZER_PRESS', payload: { playerId: id } });
    const nobodyBuzzed = () => {
        dispatch({ type: 'STAGE3_NOBODY_BUZZED' });
        nextQuestion();
    };
    const buzzerAnswer = (correct) => {
        dispatch({ type: 'STAGE3_BUZZER_ANSWER', payload: { playerId: currentPlayer.id, correct } });
        nextQuestion();
    };

    /* ── Part 2 handlers ── */
    const directedSelect = (id) => dispatch({ type: 'STAGE3_DIRECTED_SELECT', payload: { playerId: id } });
    const directedAnswer = (correct) => {
        dispatch({ type: 'STAGE3_DIRECTED_ANSWER', payload: { playerId: currentPlayer.id, correct } });
        nextQuestion();
    };

    /* ── Rendering logic ── */
    const isBuzzerMode = stage3Part === 1 || stage3FallbackBuzzer;

    const adjustLife = (playerId, delta) => {
        dispatch({ type: 'ADJUST_LIFE', payload: { playerId, delta } });
    };

    return (
        <div className="screen screen--final">
            <header className="stage-hdr">
                <h2 className="stage-label">
                    Etap III &mdash; Finał
                    <span className="part-badge">
                        {stage3Part === 1 ? 'Część I' : 'Część II'}
                    </span>
                </h2>
                <div className="final-meta">
                    <span>Pytanie: {stage3QuestionNumber} / {MAX_QUESTIONS}</span>
                    <span>Pozostało: {questionsLeft}</span>
                </div>
            </header>

            {/* Scoreboard */}
            <div className="scoreboard">
                {sorted.map((p, i) => (
                    <div key={p.id} className={`sb-row ${i === 0 ? 'sb-row--first' : ''}`}>
                        <span className="sb-rank">{i + 1}.</span>
                        <span className="sb-name">#{p.number} {p.name}</span>
                        <span className="sb-pts">{p.points} pkt</span>
                        <span className="sb-lives">
                            {Array.from({ length: 3 }, (_, j) => (
                                <span key={j} className={`sb-life ${j < p.lives ? 'sb-life--on' : ''}`} />
                            ))}
                        </span>
                        <button className="btn-icon" onClick={() => adjustLife(p.id, 1)} title="+1 życie" style={{ fontSize: '.7rem' }}>+</button>
                        <button className="btn-icon" onClick={() => adjustLife(p.id, -1)} title="−1 życie" style={{ fontSize: '.7rem' }}>−</button>
                        {stage3Part === 1 && (
                            <span className="sb-buzz-count" title="Poprawne odpowiedzi (buzzer)">
                                {stage3BuzzerCorrectCounts[p.id] || 0}/3
                            </span>
                        )}
                    </div>
                ))}
            </div>

            {!gameOver && <QuestionPanel hidden={state.stage3Selecting} />}

            {gameOver ? (
                <section className="action-panel action-panel--done">
                    <h3>{onlyOneLeft ? 'Gra zakończona' : 'Pytania wyczerpane'}</h3>
                    <button className="btn btn--accent btn--lg" onClick={endGame}>
                        Pokaż wyniki
                    </button>
                </section>
            ) : isBuzzerMode ? (
                /* ─── Buzzer Mode (Part 1 or fallback) ─── */
                <section className="action-panel">
                    {buzzerActive ? (
                        <>
                            <p className="buzzer-label">
                                {stage3FallbackBuzzer
                                    ? 'Pytanie otwarte — kto pierwszy się zgłosi:'
                                    : 'Kto się zgłasza?'}
                            </p>
                            <div className="buzzer-grid">
                                {activePlayers.map((p) => (
                                    <PlayerCard
                                        key={p.id}
                                        player={p}
                                        isSelectable
                                        showPoints
                                        onClick={() => buzzerPress(p.id)}
                                        size="large"
                                    />
                                ))}
                            </div>
                            <button className="btn btn--ghost btn--sm" onClick={nobodyBuzzed}>
                                Nikt się nie zgłosił (3 s)
                            </button>
                        </>
                    ) : awaitingBuzzerAnswer && currentPlayer ? (
                        <>
                            <PlayerCard player={currentPlayer} isActive showPoints size="large" />
                            <span className="reward-tag">+10 pkt</span>
                            <div className="controls">
                                <button className="btn btn--correct" onClick={() => buzzerAnswer(true)}>
                                    Dobrze
                                </button>
                                <button className="btn btn--wrong" onClick={() => buzzerAnswer(false)}>
                                    Źle
                                </button>
                            </div>
                        </>
                    ) : null}
                </section>
            ) : (
                /* ─── Directed Mode (Part 2) ─── */
                <section className="action-panel">
                    {state.stage3Selecting ? (
                        <>
                            <p className="directed-label">
                                <strong>{director?.name}</strong> — odpowiada sam (+20) lub wskazuje przeciwnika (+10):
                            </p>
                            <div className="select-grid">
                                {activePlayers.map((p) => (
                                    <PlayerCard
                                        key={p.id}
                                        player={p}
                                        isSelectable
                                        showPoints
                                        onClick={() => directedSelect(p.id)}
                                        size="large"
                                    />
                                ))}
                            </div>
                        </>
                    ) : currentPlayer ? (
                        <>
                            <PlayerCard player={currentPlayer} isActive showPoints size="large" />
                            <span className="reward-tag">{stage3SelfPick ? '+20 pkt (sam)' : '+10 pkt'}</span>
                            <div className="controls">
                                <button className="btn btn--correct" onClick={() => directedAnswer(true)}>
                                    Dobrze
                                </button>
                                <button className="btn btn--wrong" onClick={() => directedAnswer(false)}>
                                    Źle
                                </button>
                            </div>
                        </>
                    ) : null}
                </section>
            )}


            <div className="end-area">
                <button className="btn btn--ghost btn--sm" onClick={endGame}>
                    Zakończ grę wcześniej
                </button>
            </div>
        </div>
    );
}
