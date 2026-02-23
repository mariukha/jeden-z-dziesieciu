import { GameProvider } from './context/GameContext';
import SetupScreen from './components/SetupScreen';
import Stage1Screen from './components/Stage1Screen';
import Stage2Screen from './components/Stage2Screen';
import Stage3Screen from './components/Stage3Screen';
import ResultsScreen from './components/ResultsScreen';
import DisplayScreen from './components/DisplayScreen';
import { useGame } from './context/GameContext';
import { useQuestions } from './hooks/useQuestions';
import { useEffect } from 'react';

const IS_DISPLAY = window.location.hash === '#display';

const THEMES = [
  { id: 'midnight', label: 'Midnight', color: '#3b82f6' },
  { id: 'emerald', label: 'Emerald', color: '#10b981' },
  { id: 'royal', label: 'Royal', color: '#8b5cf6' },
  { id: 'sunset', label: 'Sunset', color: '#f97316' },
  { id: 'spring', label: 'Spring', color: '#4ade80' },
  { id: 'arctic', label: 'Arctic', color: '#38bdf8' },
];

function applyTheme(id) {
  document.documentElement.setAttribute('data-theme', id);
  localStorage.setItem('jzd_theme', id);
}

function getInitialTheme() {
  return localStorage.getItem('jzd_theme') || 'midnight';
}

// Apply theme immediately (before React renders)
applyTheme(getInitialTheme());

function GameApp() {
  const { state, undo, canUndo } = useGame();
  const { prev: prevQuestion } = useQuestions();

  const handleUndo = () => {
    undo();
    prevQuestion();
  };

  const showUndo = state.stage !== 'setup' && state.stage !== 'results';

  const stageContent = (() => {
    switch (state.stage) {
      case 'setup': return <SetupScreen themes={THEMES} onTheme={applyTheme} currentTheme={getInitialTheme()} />;
      case 'stage1': return <Stage1Screen />;
      case 'stage2': return <Stage2Screen />;
      case 'stage3': return <Stage3Screen />;
      case 'results': return <ResultsScreen />;
      default: return <SetupScreen themes={THEMES} onTheme={applyTheme} currentTheme={getInitialTheme()} />;
    }
  })();

  return (
    <>
      {stageContent}
      {showUndo && (
        <button
          className="undo-btn"
          onClick={handleUndo}
          title="Cofnij ostatnią akcję"
        >
          ↩
        </button>
      )}
    </>
  );
}

export default function App() {
  // Keep theme in sync for display tab — instant via storage event + polling fallback
  useEffect(() => {
    if (!IS_DISPLAY) return;

    const syncTheme = () => {
      const theme = localStorage.getItem('jzd_theme') || 'midnight';
      if (document.documentElement.getAttribute('data-theme') !== theme) {
        document.documentElement.setAttribute('data-theme', theme);
      }
    };

    // Instant sync when host changes theme
    const onStorage = (e) => { if (e.key === 'jzd_theme') syncTheme(); };
    window.addEventListener('storage', onStorage);

    // Polling fallback (same-tab edge cases)
    const interval = setInterval(syncTheme, 300);

    return () => {
      window.removeEventListener('storage', onStorage);
      clearInterval(interval);
    };
  }, []);

  return (
    <GameProvider isDisplay={IS_DISPLAY}>
      {IS_DISPLAY ? (
        <DisplayScreen />
      ) : (
        <div className="game-container">
          <GameApp />
          <div className="display-link-bar">
            <a href="/#display" target="_blank" rel="noopener noreferrer">
              Otwórz widok dla graczy
            </a>
          </div>
        </div>
      )}
    </GameProvider>
  );
}
