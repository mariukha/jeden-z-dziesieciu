import { useGame } from '../context/GameContext';

export default function ResultsScreen() {
    const { state, dispatch } = useGame();
    const { players } = state;

    const sorted = [...players].sort((a, b) => {
        if (a.isEliminated && !b.isEliminated) return 1;
        if (!a.isEliminated && b.isEliminated) return -1;
        return b.points - a.points;
    });

    const winner = sorted[0];

    return (
        <div className="screen results-screen">
            {winner && (
                <div className="winner-block">
                    <h1 className="winner-heading">Zwycięzca</h1>
                    <div className="winner-card">
                        <span className="winner-num">#{winner.number}</span>
                        <span className="winner-name">{winner.name}</span>
                        <span className="winner-pts">{winner.points} punktów</span>
                    </div>
                </div>
            )}

            <table className="results-table">
                <thead>
                    <tr>
                        <th>Miejsce</th>
                        <th>Nr</th>
                        <th>Gracz</th>
                        <th>Punkty</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    {sorted.map((p, i) => (
                        <tr key={p.id} className={p.isEliminated ? 'row--out' : ''}>
                            <td>{i + 1}</td>
                            <td>#{p.number}</td>
                            <td>{p.name}</td>
                            <td className="td-pts">{p.points}</td>
                            <td>{p.isEliminated ? 'Odpadł' : 'Ukończył'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            <button className="btn btn--ghost btn--lg" onClick={() => dispatch({ type: 'RESET' })}>
                Nowa gra
            </button>
        </div>
    );
}
