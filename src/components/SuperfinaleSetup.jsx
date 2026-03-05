import { useState } from 'react';
import { useGame, TEAM_COLORS } from '../context/GameContext';

export default function SuperfinaleSetup() {
    const { state, dispatch } = useGame();
    const winner = state.superfinaleWinnerTeam;
    const winnerColor = TEAM_COLORS[winner?.originalIndex] || '#fbbf24';

    // Pre-fill members from team setup (comma-separated)
    const initialMembers = winner?.members
        ? winner.members.split(',').map(m => m.trim()).filter(Boolean)
        : [''];

    const [members, setMembers] = useState(
        initialMembers.length > 0 ? initialMembers : ['']
    );

    const addMember = () => setMembers([...members, '']);
    const removeMember = (i) => {
        if (members.length <= 1) return;
        setMembers(members.filter((_, idx) => idx !== i));
    };
    const updateMember = (i, value) => {
        const copy = [...members];
        copy[i] = value;
        setMembers(copy);
    };

    const validMembers = members.map(m => m.trim()).filter(Boolean);
    const canStart = validMembers.length >= 2;

    const handleStart = () => {
        dispatch({ type: 'START_SUPERFINALE', payload: { members: validMembers } });
    };

    // Final R1-R6 standings
    const sorted = [...state.teams].sort((a, b) => b.totalPoints - a.totalPoints);

    return (
        <div className="screen screen--round-setup">
            <header className="stage-hdr">
                <h2 className="stage-label" style={{ fontSize: '1.2rem', opacity: 0.6 }}>Po 6 rundach</h2>
                <p className="round-type-label" style={{ fontSize: '2rem', color: winnerColor }}>
                    🏆 {winner?.name}
                </p>
                <p className="round-type-desc" style={{ fontSize: '1.1rem' }}>
                    wygrywa i przechodzi do Superfinału!
                </p>
            </header>

            {/* Final team standings */}
            <div className="mini-scores" style={{ marginBottom: '24px' }}>
                {sorted.map((t, i) => {
                    const origIdx = state.teams.findIndex(ot => ot.id === t.id);
                    const isWinner = t.id === winner?.id;
                    return (
                        <div key={t.id} className="mini-score-card" style={{
                            borderColor: isWinner ? TEAM_COLORS[origIdx] : 'transparent',
                            borderWidth: '2px',
                            borderStyle: 'solid',
                            borderRadius: '8px',
                        }}>
                            <span className="mini-name">{i + 1}. {t.name}</span>
                            <span className="mini-pts">{t.totalPoints}</span>
                        </div>
                    );
                })}
            </div>

            {/* Members input */}
            <section className="setup-box">
                <h2 style={{ fontSize: '1.3rem', marginBottom: '12px' }}>Uczestnicy Superfinału</h2>
                <p style={{ fontSize: '0.9rem', opacity: 0.5, marginBottom: '16px' }}>
                    Każdy członek drużyny gra indywidualnie
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px', maxWidth: '400px', margin: '0 auto 16px' }}>
                    {members.map((name, i) => (
                        <div key={i} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <span style={{ opacity: 0.5, minWidth: '24px' }}>{i + 1}.</span>
                            <input
                                className="input"
                                value={name}
                                onChange={(e) => updateMember(i, e.target.value)}
                                placeholder={`Uczestnik ${i + 1}`}
                                autoFocus={i === 0}
                            />
                            {members.length > 1 && (
                                <button className="btn btn--ghost btn--sm" onClick={() => removeMember(i)}
                                    style={{ padding: '4px 8px', fontSize: '1rem' }}>✕</button>
                            )}
                        </div>
                    ))}
                    <button className="btn btn--ghost btn--sm" onClick={addMember}
                        style={{ alignSelf: 'center' }}>
                        + Dodaj uczestnika
                    </button>
                </div>

                <button
                    className="btn btn--accent btn--lg"
                    onClick={handleStart}
                    disabled={!canStart}
                >
                    Rozpocznij Superfinał
                </button>
                {!canStart && (
                    <p style={{ color: '#ef4444', fontSize: '0.85rem', marginTop: '8px' }}>
                        Wymaganych minimum 2 uczestników
                    </p>
                )}
            </section>
        </div>
    );
}
