import { useState } from 'react';
import { GameProvider, useGame } from './context/GameContext';
import SetupScreen from './components/SetupScreen';
import RoundSetup from './components/RoundSetup';
import AdminPanel from './components/AdminPanel';
import PuzzleDisplay from './components/PuzzleDisplay';
import ScoreDisplay from './components/ScoreDisplay';
import BuzzerPage from './components/BuzzerPage';
import SuperfinaleSetup from './components/SuperfinaleSetup';
import AudiencePage from './components/AudiencePage';

const hash = window.location.hash.split('?')[0];
const IS_PUZZLE = hash === '#puzzle';
const IS_SCORE = hash === '#score';
const IS_BUZZER = hash === '#buzzer';
const IS_AUDIENCE = hash === '#audience';
const IS_DISPLAY = IS_PUZZLE || IS_SCORE || IS_AUDIENCE;

function GameApp() {
  const { state } = useGame();

  if (state.stage === 'setup') return <SetupScreen />;
  if (state.stage === 'superfinaleSetup') return <SuperfinaleSetup />;
  if (state.stage === 'roundSetup') return <RoundSetup />;
  return <AdminPanel />;
}

export default function App() {
  if (IS_BUZZER) {
    return <BuzzerPage />;
  }

  if (IS_PUZZLE) {
    return (
      <GameProvider isDisplay>
        <PuzzleDisplay />
      </GameProvider>
    );
  }

  if (IS_AUDIENCE) {
    return (
      <GameProvider isDisplay>
        <AudiencePage />
      </GameProvider>
    );
  }

  if (IS_SCORE) {
    return (
      <GameProvider isDisplay>
        <ScoreDisplay />
      </GameProvider>
    );
  }

  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(() => {
    const expiredStr = localStorage.getItem('admin_auth_expires');
    if (!expiredStr) return false;
    return parseInt(expiredStr, 10) > Date.now();
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  const checkPin = (e) => {
    e.preventDefault();
    if (pinInput.toUpperCase().trim() === 'START') {
      const expires = Date.now() + 30 * 24 * 60 * 60 * 1000;
      localStorage.setItem('admin_auth_expires', expires.toString());
      setIsAdminAuthenticated(true);
      setPinError(false);
    } else {
      setPinError(true);
      setPinInput('');
    }
  };

  if (!isAdminAuthenticated) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: '#0a0a1a', color: 'white', fontFamily: 'var(--font-s)' }}>
        <div style={{ textAlign: 'center', maxWidth: '320px', width: '100%' }}>
          <form onSubmit={checkPin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => { setPinInput(e.target.value); setPinError(false); }}
              placeholder="Hasło"
              autoComplete="off"
              style={{
                padding: '16px', fontSize: '1.5rem', textAlign: 'center', borderRadius: '12px',
                border: `2px solid ${pinError ? '#ef4444' : 'rgba(255,255,255,0.2)'}`,
                background: 'rgba(255,255,255,0.05)', color: 'white', outline: 'none',
                letterSpacing: '0.2em'
              }}
            />
            {pinError && <div style={{ color: '#ef4444', fontSize: '0.9rem', marginTop: '-8px' }}>Nieprawidłowe hasło</div>}
            <button type="submit" style={{ padding: '16px', borderRadius: '12px', background: '#1e3a8a', color: '#fff', fontSize: '1.2rem', fontWeight: '800', border: 'none', cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '1px' }}>
              Zaloguj
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <GameProvider>
      <div className="game-container">
        <GameApp />
        <footer className="app-footer" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', padding: '16px', flexWrap: 'wrap' }}>
          <a href="/#puzzle" target="_blank" rel="noopener">Tablica</a>
          <span style={{ opacity: 0.3 }}>•</span>
          <a href="/#score" target="_blank" rel="noopener">Wyniki</a>
          <span style={{ opacity: 0.3 }}>•</span>
          <a href="/#audience" target="_blank" rel="noopener">Widownia</a>
          <span style={{ opacity: 0.3 }}>•</span>
          <span style={{ opacity: 0.5, fontSize: '.75rem' }}>Buzzery: </span>
          <div style={{ display: 'flex', gap: '4px' }}>
            {[0, 1, 2, 3, 4].map(i => (
              <a key={i} href={`/#buzzer?team=${i}`} target="_blank" rel="noopener"
                style={{ fontSize: '.75rem' }}>
                D{i + 1}
              </a>
            ))}
          </div>
        </footer>
      </div>
    </GameProvider>
  );
}
