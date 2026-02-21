import { useState } from 'react';
import { useGame } from '../context/GameContext';

export default function SetupScreen({ themes = [], onTheme, currentTheme = 'midnight' }) {
    const { state, dispatch } = useGame();
    const [name, setName] = useState('');
    const [activeTheme, setActiveTheme] = useState(currentTheme);

    const addPlayer = () => {
        const trimmed = name.trim();
        if (trimmed) {
            dispatch({ type: 'ADD_PLAYER', payload: { name: trimmed } });
            setName('');
        }
    };

    const handleKey = (e) => {
        if (e.key === 'Enter') addPlayer();
    };

    const pickTheme = (id) => {
        setActiveTheme(id);
        if (onTheme) onTheme(id);
    };

    const loadPreset = () => {
        const names = [
            'Anna', 'Bartek', 'Celina', 'Dawid', 'Ewa',
            'Prof. Kowalski', 'Dr Nowak', 'Prof. Wiśniewska', 'Dr Zając', 'Mgr Lewandowski',
        ];
        names.forEach((n) => dispatch({ type: 'ADD_PLAYER', payload: { name: n } }));
    };

    const canStart = state.players.length >= 4;

    return (
        <div className="screen setup-screen">
            <header className="setup-header">
                <img src="/icon.png" alt="" className="setup-icon" />
                <h1 className="logo">
                    <span className="logo-jeden">Jeden</span>
                    <span className="logo-z">z</span>
                    <span className="logo-dziesieciu">Dziesięciu</span>
                </h1>
            </header>

            {/* Theme selector */}
            {themes.length > 0 && (
                <div className="theme-picker">
                    <span className="theme-label">Motyw:</span>
                    <div className="theme-swatches">
                        {themes.map((t) => (
                            <button
                                key={t.id}
                                className={`theme-swatch ${activeTheme === t.id ? 'theme-swatch--active' : ''}`}
                                style={{ '--swatch': t.color }}
                                onClick={() => pickTheme(t.id)}
                                title={t.label}
                                aria-label={t.label}
                            />
                        ))}
                    </div>
                </div>
            )}

            <div className="setup-form">
                <input
                    className="input"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={handleKey}
                    placeholder="Imię i nazwisko uczestnika"
                    autoFocus
                />
                <button className="btn btn--accent" onClick={addPlayer} disabled={!name.trim()}>
                    Dodaj
                </button>
            </div>

            {state.players.length === 0 && (
                <button className="btn btn--ghost btn--sm" onClick={loadPreset}>
                    Załaduj przykładowych graczy
                </button>
            )}

            <div className="setup-players">
                {state.players.map((p) => (
                    <div key={p.id} className="setup-row">
                        <span className="setup-num">#{p.number}</span>
                        <span className="setup-name">{p.name}</span>
                        <button
                            className="btn-icon btn-icon--danger"
                            onClick={() => dispatch({ type: 'REMOVE_PLAYER', payload: { id: p.id } })}
                            aria-label="Usuń"
                        >
                            &times;
                        </button>
                    </div>
                ))}
            </div>

            <footer className="setup-footer">
                <span className="setup-count">
                    Graczy: <strong>{state.players.length}</strong>
                    {state.players.length < 4 && <span className="muted"> (min. 4)</span>}
                </span>
                <button
                    className="btn btn--primary btn--lg"
                    disabled={!canStart}
                    onClick={() => dispatch({ type: 'START_GAME' })}
                >
                    Rozpocznij grę
                </button>
            </footer>
        </div>
    );
}
