import { useState, useEffect, useCallback } from 'react';

const TEAM_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7'];

// Lock viewport zoom on buzzer page
function useLockViewport() {
    useEffect(() => {
        const meta = document.querySelector('meta[name="viewport"]');
        const original = meta?.getAttribute('content');
        if (meta) {
            meta.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no');
        }
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';

        // Disable pinch zoom
        const preventDefault = (e) => {
            if (e.touches && e.touches.length > 1) {
                e.preventDefault();
            }
        };
        document.addEventListener('touchmove', preventDefault, { passive: false });

        return () => {
            if (meta && original) meta.setAttribute('content', original);
            document.body.style.overflow = '';
            document.documentElement.style.overflow = '';
            document.removeEventListener('touchmove', preventDefault);
        };
    }, []);
}

function handleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
            console.log(`Error attempting to enable fullscreen: ${err.message}`);
        });
    } else {
        if (document.exitFullscreen) {
            document.exitFullscreen();
        }
    }
}

export default function BuzzerPage() {
    const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
    const teamIndex = parseInt(params.get('team') || '0', 10);
    useLockViewport();

    const PIN_CODES = ['KOT', 'DOM', 'LIS', 'LAS', 'BYK'];
    const storageKey = `buzzer_auth_${teamIndex}`;

    const [isAuthenticated, setIsAuthenticated] = useState(() => {
        return localStorage.getItem(storageKey) === 'true';
    });
    const [pinInput, setPinInput] = useState('');
    const [pinError, setPinError] = useState(false);

    const checkPin = (e) => {
        e.preventDefault();
        if (pinInput.toUpperCase().trim() === PIN_CODES[teamIndex]) {
            localStorage.setItem(storageKey, 'true');
            setIsAuthenticated(true);
            setPinError(false);
        } else {
            setPinError(true);
            setPinInput('');
        }
    };

    const [buzzState, setBuzzState] = useState(null);
    const [pressing, setPressing] = useState(false);

    const teamName = buzzState?.teams?.[teamIndex] || `Drużyna ${teamIndex + 1}`;
    const color = TEAM_COLORS[teamIndex] || '#888';

    // Poll buzz state every 300ms
    useEffect(() => {
        const poll = async () => {
            try {
                const res = await fetch('/api/buzz');
                const data = await res.json();
                setBuzzState(data);
            } catch { /* ignore */ }
        };
        poll();
        const id = setInterval(poll, 300);
        return () => clearInterval(id);
    }, []);

    const buzz = useCallback(async () => {
        if (pressing) return;
        setPressing(true);
        try {
            const res = await fetch('/api/buzz', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ teamIndex }),
            });
            const data = await res.json();
            setBuzzState(data);
        } catch { /* ignore */ }
        setTimeout(() => setPressing(false), 500);
    }, [teamIndex, pressing]);

    const isActive = buzzState?.active;
    const isLocked = buzzState?.lockedTeams?.includes(teamIndex);
    const someoneBuzzed = buzzState?.buzzedTeam !== null && buzzState?.buzzedTeam !== undefined;
    const weBuzzed = buzzState?.buzzedTeam === teamIndex;
    const canBuzz = isActive && !isLocked && !someoneBuzzed;
    const roundNum = buzzState?.round || 0;
    const gameActive = buzzState?.gameActive;

    let statusText = '';
    let statusClass = '';
    if (!gameActive) {
        statusText = 'Gra nie rozpoczęta';
        statusClass = 'bz-waiting';
    } else if (isLocked) {
        statusText = 'Zablokowano w tej rundzie';
        statusClass = 'bz-locked';
    } else if (weBuzzed) {
        statusText = 'Odpowiadasz!';
        statusClass = 'bz-answering';
    } else if (someoneBuzzed) {
        statusText = 'Inna drużyna odpowiada...';
        statusClass = 'bz-other';
    } else if (!isActive) {
        statusText = roundNum > 0 ? `Runda ${roundNum} — oczekiwanie...` : 'Oczekiwanie...';
        statusClass = 'bz-waiting';
    } else {
        statusText = 'Naciśnij!';
        statusClass = 'bz-ready';
    }

    if (!isAuthenticated) {
        return (
            <div className="bz-root" style={{ '--team-color': color, justifyContent: 'center' }}>
                <div style={{ textAlign: 'center', maxWidth: '300px', width: '100%' }}>
                    <div style={{ color: color, fontSize: '1.5rem', fontWeight: '800', marginBottom: '8px', fontFamily: 'var(--font-d)' }}>
                        {teamName}
                    </div>
                    <div style={{ color: 'rgba(255,255,255,0.8)', marginBottom: '24px', fontSize: '1.2rem', textTransform: 'uppercase', letterSpacing: '1px' }}>
                        Wprowadź PIN
                    </div>

                    <form onSubmit={checkPin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <input
                            type="text"
                            value={pinInput}
                            onChange={(e) => { setPinInput(e.target.value); setPinError(false); }}
                            placeholder="PIN"
                            autoComplete="off"
                            autoCapitalize="characters"
                            style={{
                                background: 'rgba(255,255,255,0.05)',
                                border: `2px solid ${pinError ? '#ef4444' : 'rgba(255,255,255,0.2)'}`,
                                borderRadius: '12px',
                                padding: '16px',
                                fontSize: '2rem',
                                textAlign: 'center',
                                color: 'white',
                                letterSpacing: '0.2em',
                                outline: 'none',
                                transition: 'border-color 0.2s',
                                fontFamily: 'monospace',
                                textTransform: 'uppercase'
                            }}
                        />
                        {pinError && <div style={{ color: '#ef4444', fontSize: '0.9rem', marginTop: '-8px' }}>Nieprawidłowy PIN</div>}
                        <button
                            type="submit"
                            style={{
                                background: '#1e3a8a',
                                color: '#ffffff',
                                border: 'none',
                                padding: '16px',
                                borderRadius: '12px',
                                fontSize: '1.2rem',
                                fontWeight: '800',
                                cursor: 'pointer',
                                marginTop: '8px',
                                textTransform: 'uppercase',
                                letterSpacing: '1px'
                            }}
                        >
                            Odblokuj
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="bz-root" style={{ '--team-color': color }}>
            {/* Fullscreen toggle button */}
            <button
                className="bz-fullscreen-btn"
                onClick={handleFullscreen}
                aria-label="Pełny ekran"
            >
                ⛶
            </button>
            <div className="bz-team-name" style={{ color }}>{teamName}</div>
            {roundNum > 0 && <div className="bz-round">Runda {roundNum}/6</div>}
            <div className={`bz-status ${statusClass}`}>{statusText}</div>
            <button
                className={`bz-button ${canBuzz ? 'bz-button--active' : ''} ${weBuzzed ? 'bz-button--buzzed' : ''} ${isLocked ? 'bz-button--locked' : ''}`}
                onClick={buzz}
                disabled={!canBuzz}
                style={{
                    '--btn-color': color,
                    '--btn-glow': color + '66',
                }}
            >
                <span className="bz-button-inner">
                    {isLocked ? '✕' : weBuzzed ? '!' : '⬤'}
                </span>
            </button>
            <p className="bz-hint">
                {isLocked
                    ? 'Czekaj na kolejną rundę'
                    : 'Naciśnij, gdy znasz hasło'}
            </p>
        </div>
    );
}
