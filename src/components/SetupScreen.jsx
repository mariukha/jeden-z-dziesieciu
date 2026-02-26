import { useState } from 'react';
import { useGame } from '../context/GameContext';

export default function SetupScreen() {
    const { dispatch } = useGame();
    const [names, setNames] = useState(['', '', '', '', '']);
    const [members, setMembers] = useState(['', '', '', '', '']);

    const updateName = (i, value) => {
        const copy = [...names];
        copy[i] = value;
        setNames(copy);
    };

    const updateMembers = (i, value) => {
        const copy = [...members];
        copy[i] = value;
        setMembers(copy);
    };

    const canStart = names.every(n => n.trim().length > 0);

    const handleStart = () => {
        dispatch({
            type: 'SETUP_TEAMS', payload: {
                names: names.map(n => n.trim()),
                members: members.map(m => m.trim())
            }
        });
    };

    return (
        <div className="screen screen--setup">
            <header className="stage-hdr">
                <h1 className="game-title">
                    <span className="title-kolo">Koło</span>{' '}
                    <span className="title-fortuny">Fortuny</span>
                </h1>
            </header>

            <section className="setup-box">
                <h2>Drużyny</h2>
                <div className="setup-teams-grid">
                    {names.map((name, i) => (
                        <div key={i} className="setup-team-row" style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span className="setup-team-num">{i + 1}.</span>
                                <input
                                    className="input"
                                    value={name}
                                    onChange={(e) => updateName(i, e.target.value)}
                                    placeholder={`Nazwa drużyny ${i + 1}`}
                                    autoFocus={i === 0}
                                />
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span className="setup-team-num" style={{ opacity: 0 }}>{i + 1}.</span>
                                <input
                                    className="input"
                                    value={members[i]}
                                    onChange={(e) => updateMembers(i, e.target.value)}
                                    placeholder={`Imiona uczestników`}
                                    style={{ fontSize: '0.9rem', padding: '8px 12px' }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
                <button
                    className="btn btn--accent btn--lg"
                    onClick={handleStart}
                    disabled={!canStart}
                >
                    Rozpocznij grę
                </button>
            </section>
        </div>
    );
}
