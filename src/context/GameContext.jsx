import { createContext, useContext, useReducer, useEffect, useRef } from 'react';

const GameContext = createContext(null);
const STORAGE_KEY = 'jzd_state';

const INITIAL_STATE = {
  stage: 'setup',
  players: [],
  currentPlayerIndex: 0,
  stage1Round: 1,
  stage1QuestionCount: {},
  stage1CorrectCount: {},
  lastCorrectPlayer: null,
  selectingTarget: false,
  awaitingAnswer: false,
  stage2FirstPickDone: false,
  stage3Part: 1,
  stage3BuzzerCorrectCounts: {},
  stage3QuestionNumber: 0,
  stage3DirectedBy: null,
  stage3SelfPick: false,
  stage3Selecting: false,
  buzzerActive: false,
  awaitingBuzzerAnswer: false,
  stage3FallbackBuzzer: false,
  awaitingDirectedAnswer: false,
};

let nextId = 1;

function readSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Restore nextId based on existing players
      if (parsed.players && parsed.players.length > 0) {
        nextId = Math.max(...parsed.players.map((p) => p.id)) + 1;
      }
      return parsed;
    }
  } catch (e) { /* ignore */ }
  return null;
}

function writeSavedState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) { /* ignore */ }
}

function getNextActiveIndex(players, afterIndex) {
  for (let i = afterIndex + 1; i < players.length; i++) {
    if (!players[i].isEliminated) return i;
  }
  return -1;
}

function gameReducer(state, action) {
  switch (action.type) {
    case 'ADD_PLAYER': {
      const player = {
        id: nextId++,
        number: state.players.length + 1,
        name: action.payload.name,
        lives: 3,
        points: 0,
        isEliminated: false,
      };
      return { ...state, players: [...state.players, player] };
    }

    case 'REMOVE_PLAYER': {
      const filtered = state.players.filter((p) => p.id !== action.payload.id);
      return { ...state, players: filtered.map((p, i) => ({ ...p, number: i + 1 })) };
    }

    case 'ADJUST_LIFE': {
      const { playerId, delta } = action.payload;
      const np = state.players.map((p) => {
        if (p.id !== playerId) return p;
        const nl = Math.max(0, Math.min(3, p.lives + delta));
        return { ...p, lives: nl, isEliminated: nl <= 0 };
      });
      return { ...state, players: np };
    }

    case 'START_GAME': {
      const qc = {};
      const cc = {};
      state.players.forEach((p) => { qc[p.id] = 0; cc[p.id] = 0; });
      nextId = Math.max(...state.players.map((p) => p.id)) + 1;
      return { ...state, stage: 'stage1', currentPlayerIndex: 0, stage1Round: 1, stage1QuestionCount: qc, stage1CorrectCount: cc };
    }

    case 'STAGE1_ANSWER': {
      const { playerId, correct } = action.payload;
      const newQC = { ...state.stage1QuestionCount, [playerId]: (state.stage1QuestionCount[playerId] || 0) + 1 };
      const newCC = { ...state.stage1CorrectCount, [playerId]: (state.stage1CorrectCount[playerId] || 0) + (correct ? 1 : 0) };
      let newPlayers = state.players.map((p) => {
        if (p.id === playerId && !correct) return { ...p, lives: p.lives - 1 };
        return p;
      });
      let newRound = state.stage1Round;
      let newIndex = state.currentPlayerIndex;
      const nextActive = getNextActiveIndex(newPlayers, newIndex);
      if (nextActive >= 0) {
        newIndex = nextActive;
      } else if (newRound === 1) {
        newRound = 2;
        const first = newPlayers.findIndex((p) => !p.isEliminated);
        newIndex = first >= 0 ? first : 0;
      } else {
        newPlayers = newPlayers.map((p) => {
          if (!p.isEliminated && newCC[p.id] === 0 && newQC[p.id] >= 2) return { ...p, isEliminated: true };
          return p;
        });
        newIndex = -1;
      }
      return { ...state, players: newPlayers, currentPlayerIndex: newIndex, stage1Round: newRound, stage1QuestionCount: newQC, stage1CorrectCount: newCC };
    }

    case 'START_STAGE2': {
      const first = state.players.findIndex((p) => !p.isEliminated);
      return { ...state, stage: 'stage2', currentPlayerIndex: first >= 0 ? first : 0, lastCorrectPlayer: null, selectingTarget: false, awaitingAnswer: true, stage2FirstPickDone: false };
    }

    case 'STAGE2_ANSWER': {
      const { playerId, correct } = action.payload;
      let newPlayers = [...state.players];
      let newLastCorrect = state.lastCorrectPlayer;
      let newSelecting = false;
      let newAwaiting = false;
      let newIdx = state.currentPlayerIndex;
      if (correct) {
        newLastCorrect = playerId;
        newSelecting = true;
      } else {
        newPlayers = newPlayers.map((p) => {
          if (p.id === playerId) { const nl = p.lives - 1; return { ...p, lives: nl, isEliminated: nl <= 0 }; }
          return p;
        });
        if (newLastCorrect) {
          newSelecting = true;
        } else {
          let found = false;
          for (let i = newIdx + 1; i < newPlayers.length; i++) {
            if (!newPlayers[i].isEliminated) { newIdx = i; found = true; break; }
          }
          if (!found) {
            for (let i = 0; i <= newIdx; i++) {
              if (!newPlayers[i].isEliminated) { newIdx = i; break; }
            }
          }
          newAwaiting = true;
        }
      }
      return { ...state, players: newPlayers, lastCorrectPlayer: newLastCorrect, selectingTarget: newSelecting, awaitingAnswer: newAwaiting, currentPlayerIndex: newIdx };
    }

    case 'STAGE2_SELECT_PLAYER':
      return { ...state, currentPlayerIndex: state.players.findIndex((p) => p.id === action.payload.playerId), selectingTarget: false, awaitingAnswer: true, stage2FirstPickDone: true };

    case 'START_STAGE3': {
      const bc = {};
      const np = state.players.map((p) => {
        if (!p.isEliminated) { bc[p.id] = 0; return { ...p, points: p.lives, lives: 3 }; }
        return p;
      });
      return { ...state, stage: 'stage3', players: np, stage3Part: 1, stage3BuzzerCorrectCounts: bc, stage3QuestionNumber: 0, stage3DirectedBy: null, stage3SelfPick: false, stage3Selecting: false, buzzerActive: true, awaitingBuzzerAnswer: false, stage3FallbackBuzzer: false };
    }

    case 'STAGE3_BUZZER_PRESS':
      return { ...state, currentPlayerIndex: state.players.findIndex((p) => p.id === action.payload.playerId), buzzerActive: false, awaitingBuzzerAnswer: true };

    case 'STAGE3_NOBODY_BUZZED':
      return { ...state, stage3QuestionNumber: state.stage3QuestionNumber + 1, buzzerActive: true };

    case 'STAGE3_BUZZER_ANSWER': {
      const { playerId, correct } = action.payload;
      const isFallback = state.stage3FallbackBuzzer;
      let np = state.players.map((p) => {
        if (p.id === playerId) {
          if (correct) return { ...p, points: p.points + 10 };
          const nl = p.lives - 1; return { ...p, lives: nl, isEliminated: nl <= 0 };
        }
        return p;
      });
      let bc = { ...state.stage3BuzzerCorrectCounts };
      let part = state.stage3Part;
      let dir = state.stage3DirectedBy;
      let ba = true;
      let fb = false;
      let selecting = false;
      if (correct) {
        if (isFallback) { part = 2; dir = playerId; ba = false; selecting = true; }
        else if (part === 1) { bc[playerId] = (bc[playerId] || 0) + 1; if (bc[playerId] >= 3) { part = 2; dir = playerId; ba = false; selecting = true; } }
      } else {
        // Wrong buzzer answer — do NOT reset counter (rules: first to 3 total correct, not consecutive)
        // Keep fallback flag if we're in fallback mode so next correct answer still assigns director
        if (isFallback) fb = true;
      }
      return { ...state, players: np, stage3QuestionNumber: state.stage3QuestionNumber + 1, stage3BuzzerCorrectCounts: bc, stage3Part: part, stage3DirectedBy: dir, buzzerActive: ba, awaitingBuzzerAnswer: false, stage3FallbackBuzzer: fb, stage3Selecting: selecting, awaitingDirectedAnswer: false };
    }

    case 'STAGE3_DIRECTED_SELECT':
      return { ...state, currentPlayerIndex: state.players.findIndex((p) => p.id === action.payload.playerId), stage3SelfPick: action.payload.playerId === state.stage3DirectedBy, stage3Selecting: false, buzzerActive: false, awaitingBuzzerAnswer: false, awaitingDirectedAnswer: true };

    case 'STAGE3_DIRECTED_ANSWER': {
      const { playerId, correct } = action.payload;
      const isSelf = state.stage3SelfPick;
      let np = state.players.map((p) => {
        if (p.id === playerId) {
          if (correct) return { ...p, points: p.points + (isSelf ? 20 : 10) };
          const nl = p.lives - 1; return { ...p, lives: nl, isEliminated: nl <= 0 };
        }
        return p;
      });
      let dir = state.stage3DirectedBy;
      let ba = false;
      let fb = false;
      let selecting = false;
      if (correct) { dir = playerId; selecting = true; } else if (isSelf) { ba = true; fb = true; }
      const alive = np.find((p) => p.id === dir && !p.isEliminated);
      if (!alive) { const f = np.find((p) => !p.isEliminated); dir = f ? f.id : null; }
      if (!correct && !isSelf) { selecting = true; } // Wrong but not self-pick: director picks again
      return { ...state, players: np, stage3DirectedBy: dir, stage3QuestionNumber: state.stage3QuestionNumber + 1, stage3SelfPick: false, stage3Selecting: selecting, buzzerActive: ba, stage3FallbackBuzzer: fb, awaitingDirectedAnswer: false };
    }

    case 'END_GAME': {
      const np = state.players.map((p) => {
        if (!p.isEliminated && state.stage === 'stage3') return { ...p, points: p.points + p.lives * 10 };
        return p;
      });
      return { ...state, stage: 'results', players: np };
    }

    case '_SYNC':
      return { ...action.payload };

    case 'RESET': {
      nextId = 1;
      localStorage.removeItem(STORAGE_KEY);
      return { ...INITIAL_STATE, players: [] };
    }

    default:
      return state;
  }
}

export function GameProvider({ children, isDisplay = false }) {
  const [state, rawDispatch] = useReducer(gameReducer, INITIAL_STATE, () => {
    const saved = readSavedState();
    return saved || INITIAL_STATE;
  });

  const prevStateRef = useRef(null);
  const currentStateRef = useRef(state);
  currentStateRef.current = state;

  const dispatch = (action) => {
    if (action.type !== '_SYNC') {
      prevStateRef.current = currentStateRef.current;
    }
    rawDispatch(action);
  };

  const undo = () => {
    if (prevStateRef.current) {
      rawDispatch({ type: '_SYNC', payload: prevStateRef.current });
      prevStateRef.current = null;
    }
  };

  const canUndo = prevStateRef.current !== null;

  // HOST: persist every state change to localStorage
  useEffect(() => {
    if (!isDisplay) {
      writeSavedState(state);
    }
  }, [state, isDisplay]);

  // DISPLAY: poll localStorage for changes every 200ms
  useEffect(() => {
    if (!isDisplay) return;

    let lastRaw = '';

    const tick = () => {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw && raw !== lastRaw) {
        lastRaw = raw;
        try {
          rawDispatch({ type: '_SYNC', payload: JSON.parse(raw) });
        } catch (e) { /* ignore */ }
      }
    };

    tick();

    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [isDisplay]);

  return (
    <GameContext.Provider value={{ state, dispatch, undo, canUndo, isDisplay }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
}
