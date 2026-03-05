import { useState, useEffect } from 'react';
import { useGame, ROUND_CONFIG } from '../context/GameContext';
import phrases from '../data/phrases';

function pickRandom(usedPhrases) {
    const available = phrases.filter(p => !usedPhrases.includes(p.phrase));
    if (available.length === 0) return phrases[Math.floor(Math.random() * phrases.length)];
    return available[Math.floor(Math.random() * available.length)];
}

export default function RoundSetup() {
    const { state, dispatch } = useGame();
    const cfg = ROUND_CONFIG[state.round] || ROUND_CONFIG[2];
    const usedPhrases = state.usedPhrases || [];

    const [phrase, setPhrase] = useState('');
    const [category, setCategory] = useState('');
    const [startTeam, setStartTeam] = useState(state.currentTeamIndex);

    // Auto-pick on mount
    useEffect(() => {
        const p = pickRandom(usedPhrases);
        setPhrase(p.phrase);
        setCategory(p.category);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const handleStart = () => {
        if (!phrase.trim() || !category.trim()) return;
        if (startTeam !== state.currentTeamIndex) {
            dispatch({ type: 'SET_TEAM', payload: { index: startTeam } });
        }
        dispatch({ type: 'START_ROUND', payload: { phrase: phrase.trim(), category: category.trim() } });
    };

    const reroll = () => {
        const p = pickRandom([...usedPhrases, phrase]);
        setPhrase(p.phrase);
        setCategory(p.category);
    };

    return (
        <div className="screen screen--round-setup">
            <header className="stage-hdr">
                <h2 className="stage-label">{state.superfinale ? 'Superfinał' : `Runda ${state.round} / 6`}</h2>
                <p className="round-type-label">{cfg.label}</p>
                <p className="round-type-desc">
                    {state.superfinale && 'Uczestnicy grają indywidualnie. Kto odgadnie hasło — wygrywa!'}
                    {!state.superfinale && cfg.type === 'auto' && `Litery odsłaniają się automatycznie. Nagroda: ${cfg.prize} pkt`}
                    {!state.superfinale && cfg.type === 'standard' && 'Drużyny kręcą kołem i zgadują litery'}
                    {!state.superfinale && cfg.type === 'accelerated' && 'Prowadzący kręci raz. 3 sekundy na odgadnięcie po trafieniu'}
                </p>
            </header>

            <section className="setup-box">
                <div className="round-setup-form">
                    <label className="form-label">
                        Kategoria
                        <input
                            className="input"
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            placeholder="np. Nauka i Technika"
                        />
                    </label>
                    <label className="form-label">
                        Hasło
                        <input
                            className="input input--wide"
                            value={phrase}
                            onChange={(e) => setPhrase(e.target.value.toUpperCase())}
                            placeholder="np. SZTUCZNA INTELIGENCJA"
                            style={{ textTransform: 'uppercase', letterSpacing: '0.1em' }}
                        />
                    </label>
                    <button className="btn btn--ghost btn--sm" onClick={reroll}>
                        Inne hasło
                    </button>

                    {cfg.type !== 'auto' && (
                        <label className="form-label">
                            Drużyna rozpoczynająca
                            <select
                                className="input"
                                value={startTeam}
                                onChange={(e) => setStartTeam(Number(e.target.value))}
                            >
                                {state.teams.map((t, i) => (
                                    <option key={t.id} value={i}>{t.name}</option>
                                ))}
                            </select>
                        </label>
                    )}
                </div>

                <button
                    className="btn btn--accent btn--lg"
                    onClick={handleStart}
                    disabled={!phrase.trim() || !category.trim()}
                >
                    Rozpocznij rundę
                </button>
            </section>

            {/* Mini scoreboard */}
            <div className="mini-scores">
                {state.teams.map(t => (
                    <div key={t.id} className="mini-score-card">
                        <span className="mini-name">{t.name}</span>
                        <span className="mini-pts">{t.totalPoints}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}
