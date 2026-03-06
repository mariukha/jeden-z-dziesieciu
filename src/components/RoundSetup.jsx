import { useState, useEffect } from 'react';
import { useGame, ROUND_CONFIG } from '../context/GameContext';

const ROUND_PHRASES = {
    1: { category: 'Powiedzenie', phrase: 'CICHA WODA BRZEGI RWIE' },
    2: { category: 'Geografia', phrase: 'PRZYROST NATURALNY LUDNOŚCI' },
    3: { category: 'Życie codzienne', phrase: 'SPÓŹNIENIE DO PRACY RANO' },
    4: { category: 'Wyrażenia', phrase: 'SIÓDME NIEBO SZCZĘŚCIA' },
    5: { category: 'Powiedzenie', phrase: 'FORTUNA KOŁEM SIĘ TOCZY' },
    6: { category: 'Życie codzienne', phrase: 'OGLĄDANIE SERIALU WIECZOREM' },
    7: { category: 'Wyrażenia', phrase: 'WĘZEŁ GORDYJSKI PROBLEMU' },
};

export default function RoundSetup() {
    const { state, dispatch } = useGame();
    const cfg = ROUND_CONFIG[state.round] || ROUND_CONFIG[2];

    const fixed = ROUND_PHRASES[state.round] || ROUND_PHRASES[1];
    const [phrase, setPhrase] = useState(fixed.phrase);
    const [category, setCategory] = useState(fixed.category);
    const [startTeam, setStartTeam] = useState(state.currentTeamIndex);

    // Set phrase on round change
    useEffect(() => {
        const p = ROUND_PHRASES[state.round] || ROUND_PHRASES[1];
        setPhrase(p.phrase);
        setCategory(p.category);
    }, [state.round]);

    const handleStart = () => {
        if (!phrase.trim() || !category.trim()) return;
        if (startTeam !== state.currentTeamIndex) {
            dispatch({ type: 'SET_TEAM', payload: { index: startTeam } });
        }
        dispatch({ type: 'START_ROUND', payload: { phrase: phrase.trim(), category: category.trim() } });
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
