import { useState } from 'react';
import { useGame, TEAM_COLORS } from '../context/GameContext';

export default function SetupScreen() {
    const { dispatch } = useGame();
    const [teamCount, setTeamCount] = useState(4);
    const [names, setNames] = useState(['WEAiI', 'WMiBM', 'WZIMK', 'Energis', '']);
    // Each team gets an array of individual member names
    const [members, setMembers] = useState([
        ['Pani Ania', 'Pan Jakub', 'dr Strączyński', 'dr Kaźmierczyk'],
        ['Pan Wojtek', 'Pani Żaneta', 'prof Takosoglu', 'dr Piotrowska'],
        ['Pan Jakub', 'Pani Asia', 'prof Bojczuk', 'dr Kruk'],
        ['Pani Julia', 'Pan Sebastian', 'dr Cieńciała', 'prof Kozłowski'],
        ['', ''],
    ]);

    const updateName = (i, value) => {
        const copy = [...names];
        copy[i] = value;
        setNames(copy);
    };

    const updateMember = (teamIdx, memberIdx, value) => {
        const copy = members.map(m => [...m]);
        copy[teamIdx][memberIdx] = value;
        setMembers(copy);
    };

    const addMember = (teamIdx) => {
        const copy = members.map(m => [...m]);
        copy[teamIdx].push('');
        setMembers(copy);
    };

    const removeMember = (teamIdx, memberIdx) => {
        if (members[teamIdx].length <= 1) return;
        const copy = members.map(m => [...m]);
        copy[teamIdx].splice(memberIdx, 1);
        setMembers(copy);
    };

    const canStart = names.slice(0, teamCount).every(n => n.trim().length > 0);

    const handleStart = () => {
        // Join individual member names into comma-separated strings
        const activeNames = names.slice(0, teamCount).map(n => n.trim());
        const memberStrings = members.slice(0, teamCount).map(teamMembers =>
            teamMembers.map(m => m.trim()).filter(Boolean).join(', ')
        );
        dispatch({
            type: 'SETUP_TEAMS', payload: {
                names: activeNames,
                members: memberStrings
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
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '16px' }}>
                    {[3, 4, 5].map(n => (
                        <button key={n}
                            className={`btn btn--sm ${teamCount === n ? 'btn--accent' : 'btn--ghost'}`}
                            onClick={() => setTeamCount(n)}
                            style={{ minWidth: '60px' }}
                        >{n} drużyn{n === 3 ? 'y' : ''}</button>
                    ))}
                </div>
                <div className="setup-teams-grid">
                    {names.slice(0, teamCount).map((name, i) => (
                        <div key={i} className="setup-team-row" style={{
                            display: 'flex', flexDirection: 'column', gap: '8px',
                            marginBottom: '20px',
                            padding: '16px',
                            borderRadius: '12px',
                            border: `1px solid ${TEAM_COLORS[i]}33`,
                            background: `${TEAM_COLORS[i]}08`,
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span className="setup-team-num" style={{ color: TEAM_COLORS[i], fontWeight: 800 }}>{i + 1}.</span>
                                <input
                                    className="input"
                                    value={name}
                                    onChange={(e) => updateName(i, e.target.value)}
                                    placeholder={`Nazwa drużyny ${i + 1}`}
                                    autoFocus={i === 0}
                                    style={{ fontWeight: 700 }}
                                />
                            </div>
                            <div style={{ paddingLeft: '28px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <span style={{ fontSize: '0.8rem', opacity: 0.5, marginBottom: '2px' }}>Uczestnicy:</span>
                                {members[i].map((member, j) => (
                                    <div key={j} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <input
                                            className="input"
                                            value={member}
                                            onChange={(e) => updateMember(i, j, e.target.value)}
                                            placeholder={`Uczestnik ${j + 1}`}
                                            style={{ fontSize: '0.85rem', padding: '6px 10px' }}
                                        />
                                        {members[i].length > 1 && (
                                            <button
                                                className="btn btn--ghost btn--sm"
                                                onClick={() => removeMember(i, j)}
                                                style={{ padding: '2px 8px', fontSize: '0.9rem', minWidth: 'auto' }}
                                            >✕</button>
                                        )}
                                    </div>
                                ))}
                                <button
                                    className="btn btn--ghost btn--sm"
                                    onClick={() => addMember(i)}
                                    style={{ alignSelf: 'flex-start', fontSize: '0.8rem', padding: '2px 10px' }}
                                >+ dodaj</button>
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
