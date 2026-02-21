import LivesDisplay from './LivesDisplay';

export default function PlayerCard({
    player,
    isActive,
    isSelectable,
    onClick,
    showPoints,
    size = 'normal',
    compact = false,
    onAdjustLife,
}) {
    const cls = [
        'player-card',
        player.isEliminated ? 'eliminated' : '',
        isActive ? 'active' : '',
        isSelectable ? 'selectable' : '',
        size === 'large' ? 'player-card--lg' : '',
        compact ? 'player-card--compact' : '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <div className={cls} onClick={isSelectable ? onClick : undefined}>
            <span className="player-number">#{player.number}</span>
            <span className="player-name">{player.name}</span>
            <LivesDisplay lives={player.lives} maxLives={3} />
            {showPoints && <span className="player-points">{player.points} pkt</span>}
            {player.isEliminated && <span className="eliminated-x" />}
            {onAdjustLife && (
                <>
                    <button
                        className="life-adj life-adj--plus"
                        onClick={(e) => { e.stopPropagation(); onAdjustLife(player.id, 1); }}
                        title="Dodaj życie"
                    >+</button>
                    <button
                        className="life-adj life-adj--minus"
                        onClick={(e) => { e.stopPropagation(); onAdjustLife(player.id, -1); }}
                        title="Odejmij życie"
                    >−</button>
                </>
            )}
        </div>
    );
}
