import { createContext, useContext, useReducer, useEffect, useRef, useCallback } from 'react';

const GameContext = createContext(null);
const STORAGE_KEY = 'kf_state';

const POLISH_VOWELS = ['A', 'E', 'I', 'O', 'U', 'Y', 'Ą', 'Ę', 'Ó'];
const VOWEL_COST = 200;

const TEAM_COLORS = [
  '#ef4444', // red
  '#3b82f6', // blue
  '#22c55e', // green
  '#f59e0b', // amber
  '#a855f7', // purple
];

const WHEEL_VALUES = [100, 200, 400, 800, 1000];

const ROUND_CONFIG = {
  1: { type: 'auto', label: 'KTO PIERWSZY, TEN LEPSZY', prize: 500 },
  2: { type: 'standard', label: 'RUNDA STANDARDOWA' },
  3: { type: 'accelerated', label: 'RUNDA PRZYSPIESZONA' },
  4: { type: 'standard', label: 'RUNDA STANDARDOWA' },
  5: { type: 'auto', label: 'KTO PIERWSZY, TEN LEPSZY', prize: 1000 },
  6: { type: 'standard', label: 'WIELKI FINAŁ' },
  7: { type: 'standard', label: 'SUPERFINAŁ' },
};

const TOTAL_TEAM_ROUNDS = 6;

const INITIAL_STATE = {
  stage: 'setup',            // setup | roundSetup | playing | roundEnd | results | superfinaleSetup
  teams: [],                 // { id, name, totalPoints, roundPoints }
  currentTeamIndex: 0,
  round: 1,
  roundType: 'standard',     // auto | standard | accelerated
  roundLabel: '',

  // Phrase
  phrase: '',
  category: '',
  revealedLetters: [],       // which letters are currently shown
  guessedLetters: [],        // all letters tried

  // Wheel
  wheelValue: 0,
  doubleStakes: false,       // for round 6

  // Turn flow for standard rounds
  // 'spin' → 'consonant' → 'postHit' (can buy vowel or solve) → back to 'spin'
  turnPhase: 'spin',         // spin | consonant | postHit

  // Round control
  roundActive: false,
  autoRevealActive: false,
  autoRevealIndex: 0,        // tracks which unique letter to reveal next

  // Accelerated round (R3)
  acceleratedValue: 0,       // single wheel value for round 3
  freeVowels: false,
  accTimerActive: false,     // 3-second timer after hit in R3
  eliminatedTeams: [],       // teams eliminated in R3 (wrong answer)

  // History for undo (multi-step)
  _history: [],

  // Tracking used phrases
  usedPhrases: [],

  // Shuffled letter order for auto-reveal
  autoRevealOrder: [],

  // Superfinał
  superfinale: false,
  superfinaleWinnerTeam: null,  // original winning team data { name, members, totalPoints }
  originalTeams: null,          // saved teams from R1-R6 for reference
  superfinaleSolverId: null,    // index of the player who solved in R7
};

const MAX_HISTORY = 20;

function getUniqueLetters(phrase) {
  const seen = new Set();
  const result = [];
  for (const ch of phrase.toUpperCase()) {
    if (/[A-ZĄĆĘŁŃÓŚŹŻ]/.test(ch) && !seen.has(ch)) {
      seen.add(ch);
      result.push(ch);
    }
  }
  return result;
}

function countLetterInPhrase(phrase, letter) {
  let count = 0;
  for (const ch of phrase.toUpperCase()) {
    if (ch === letter.toUpperCase()) count++;
  }
  return count;
}

function isPhraseFullyRevealed(phrase, revealedLetters) {
  const revealed = new Set(revealedLetters.map(l => l.toUpperCase()));
  for (const ch of phrase.toUpperCase()) {
    if (/[A-ZĄĆĘŁŃÓŚŹŻ]/.test(ch) && !revealed.has(ch)) return false;
  }
  return true;
}

function isVowel(letter) {
  return POLISH_VOWELS.includes(letter.toUpperCase());
}

function nextTeamIndex(current, total, eliminated = []) {
  let next = (current + 1) % total;
  let tries = 0;
  while (eliminated.includes(next) && tries < total) {
    next = (next + 1) % total;
    tries++;
  }
  return next;
}

function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function gameReducer(state, action) {
  const withPrev = (newState) => {
    const { _history, ...snapshot } = state;
    const history = [...(_history || []), snapshot].slice(-MAX_HISTORY);
    return { ...newState, _history: history };
  };

  switch (action.type) {
    // ═══ SETUP ═══
    case 'SETUP_TEAMS': {
      const teams = action.payload.names.map((name, i) => ({
        id: i + 1,
        name,
        members: action.payload.members ? action.payload.members[i] : '',
        totalPoints: 0,
        roundPoints: 0,
      }));
      return withPrev({
        ...INITIAL_STATE,
        stage: 'roundSetup',
        teams,
        round: 1,
      });
    }

    // ═══ ROUND START ═══
    case 'START_ROUND': {
      const { phrase, category } = action.payload;
      const cfg = ROUND_CONFIG[state.round] || ROUND_CONFIG[2];
      const upperPhrase = phrase.toUpperCase();
      const shuffledLetters = shuffleArray(getUniqueLetters(upperPhrase));
      return withPrev({
        ...state,
        stage: 'playing',
        phrase: upperPhrase,
        category,
        roundType: cfg.type,
        roundLabel: cfg.label,
        revealedLetters: [],
        guessedLetters: [],
        wheelValue: 0,
        roundActive: true,
        autoRevealActive: false,
        autoRevealIndex: 0,
        autoRevealOrder: shuffledLetters,
        freeVowels: cfg.type === 'accelerated',
        acceleratedValue: 0,
        turnPhase: cfg.type === 'standard' ? 'spin' : 'consonant',
        accTimerActive: false,
        eliminatedTeams: [],
        teams: state.teams.map(t => ({ ...t, roundPoints: 0 })),
        usedPhrases: [...(state.usedPhrases || []), upperPhrase],
      });
    }

    // ═══ WHEEL ═══
    case 'SET_WHEEL_VALUE': {
      const val = action.payload.value * (state.doubleStakes ? 2 : 1);
      return withPrev({
        ...state,
        wheelValue: val,
        turnPhase: 'consonant',  // wheel spun → now pick a consonant
      });
    }

    case 'SET_ACCELERATED_VALUE': {
      return withPrev({
        ...state,
        acceleratedValue: action.payload.value,
        wheelValue: action.payload.value,
      });
    }

    case 'TOGGLE_DOUBLE_STAKES': {
      return withPrev({ ...state, doubleStakes: !state.doubleStakes });
    }

    // ═══ GUESS CONSONANT (standard & accelerated) ═══
    case 'GUESS_LETTER': {
      const letter = action.payload.letter.toUpperCase();
      if (state.guessedLetters.includes(letter)) return state;
      if (isVowel(letter)) return state; // consonants only here

      const newGuessed = [...state.guessedLetters, letter];
      const count = countLetterInPhrase(state.phrase, letter);
      const wv = state.roundType === 'accelerated' ? state.acceleratedValue : state.wheelValue;

      if (count > 0) {
        // HIT — reveal letter, award points
        const newRevealed = [...state.revealedLetters, letter];
        const pts = wv * count;
        const newTeams = state.teams.map((t, i) =>
          i === state.currentTeamIndex ? { ...t, roundPoints: t.roundPoints + pts } : t
        );
        const fullyRevealed = isPhraseFullyRevealed(state.phrase, newRevealed);

        if (state.roundType === 'accelerated') {
          // R3: after hit, team has 3 seconds to solve (admin controls this)
          return withPrev({
            ...state,
            revealedLetters: newRevealed,
            guessedLetters: newGuessed,
            teams: newTeams,
            roundActive: !fullyRevealed,
            accTimerActive: !fullyRevealed,  // start 3s countdown
          });
        }

        // Standard: go to postHit phase (can buy vowel or solve)
        return withPrev({
          ...state,
          revealedLetters: newRevealed,
          guessedLetters: newGuessed,
          teams: newTeams,
          turnPhase: 'postHit',
          roundActive: !fullyRevealed,
        });
      } else {
        // MISS — next team
        return withPrev({
          ...state,
          guessedLetters: newGuessed,
          currentTeamIndex: nextTeamIndex(state.currentTeamIndex, state.teams.length, state.eliminatedTeams),
          wheelValue: state.roundType === 'accelerated' ? state.wheelValue : 0,
          turnPhase: state.roundType === 'standard' ? 'spin' : 'consonant',
          accTimerActive: false,
        });
      }
    }

    // ═══ BUY VOWEL ═══
    // Two modes:
    //   1) fromWheel: player spun wheel ≥ VOWEL_COST, uses spin to buy vowel (no points earned/lost)
    //   2) normal: after hit (postHit), costs VOWEL_COST from roundPoints
    case 'BUY_VOWEL': {
      const letter = action.payload.letter.toUpperCase();
      const fromWheel = action.payload.fromWheel || false;
      if (!isVowel(letter)) return state;
      if (state.guessedLetters.includes(letter)) return state;

      const team = state.teams[state.currentTeamIndex];

      if (fromWheel) {
        // Buying with wheel spin — no points change
        if (state.wheelValue < VOWEL_COST) return state;
      } else {
        // Buying from accumulated points
        const cost = state.freeVowels ? 0 : VOWEL_COST;
        if (!state.freeVowels && team.roundPoints < VOWEL_COST) return state;
      }

      const newGuessed = [...state.guessedLetters, letter];
      const count = countLetterInPhrase(state.phrase, letter);

      // Only deduct from roundPoints if NOT from wheel and NOT free
      const cost = (fromWheel || state.freeVowels) ? 0 : VOWEL_COST;
      const newTeams = state.teams.map((t, i) =>
        i === state.currentTeamIndex ? { ...t, roundPoints: t.roundPoints - cost } : t
      );

      if (count > 0) {
        const newRevealed = [...state.revealedLetters, letter];
        const fullyRevealed = isPhraseFullyRevealed(state.phrase, newRevealed);
        return withPrev({
          ...state,
          revealedLetters: newRevealed,
          guessedLetters: newGuessed,
          teams: newTeams,
          roundActive: !fullyRevealed,
          // After wheel vowel buy: go to postHit (can continue spinning)
          turnPhase: fromWheel ? 'postHit' : state.turnPhase,
          wheelValue: fromWheel ? 0 : state.wheelValue,
          accTimerActive: state.roundType === 'accelerated' && !fullyRevealed,
        });
      } else {
        // Vowel miss — lose turn
        return withPrev({
          ...state,
          guessedLetters: newGuessed,
          teams: newTeams,
          currentTeamIndex: nextTeamIndex(state.currentTeamIndex, state.teams.length, state.eliminatedTeams),
          turnPhase: state.roundType === 'standard' ? 'spin' : 'consonant',
          wheelValue: fromWheel ? 0 : state.wheelValue,
          accTimerActive: false,
        });
      }
    }

    // ═══ CONTINUE TURN (after buying vowels, go back to spinning) ═══
    case 'CONTINUE_TURN': {
      return withPrev({
        ...state,
        turnPhase: 'spin',
        wheelValue: 0,
      });
    }

    // ═══ SOLVE / WRONG PHRASE ═══
    case 'SOLVE_PHRASE': {
      return withPrev({
        ...state,
        revealedLetters: getUniqueLetters(state.phrase),
        roundActive: false,
        accTimerActive: false,
        superfinaleSolverId: state.superfinale ? state.currentTeamIndex : state.superfinaleSolverId,
      });
    }

    case 'WRONG_PHRASE': {
      const isAcc = state.roundType === 'accelerated';
      const newEliminated = isAcc
        ? [...state.eliminatedTeams, state.currentTeamIndex]
        : state.eliminatedTeams;
      return withPrev({
        ...state,
        eliminatedTeams: newEliminated,
        currentTeamIndex: nextTeamIndex(state.currentTeamIndex, state.teams.length, newEliminated),
        wheelValue: isAcc ? state.wheelValue : 0,
        turnPhase: state.roundType === 'standard' ? 'spin' : 'consonant',
        accTimerActive: false,
        lastSoundEvent: 'wrongSolve',
        soundSeq: (state.soundSeq || 0) + 1,
      });
    }

    // ═══ BANKRUPT ═══
    case 'BANKRUPT': {
      return withPrev({
        ...state,
        teams: state.teams.map((t, i) =>
          i === state.currentTeamIndex ? { ...t, roundPoints: 0 } : t
        ),
        currentTeamIndex: nextTeamIndex(state.currentTeamIndex, state.teams.length, state.eliminatedTeams),
        wheelValue: 0,
        turnPhase: 'spin',
        lastSoundEvent: 'bankrut',
        soundSeq: (state.soundSeq || 0) + 1,
      });
    }

    // ═══ BONUS ═══ (reveal letter, no points)
    case 'BONUS_LETTER': {
      const letter = action.payload.letter.toUpperCase();
      if (state.guessedLetters.includes(letter)) return state;
      const newGuessed = [...state.guessedLetters, letter];
      const count = countLetterInPhrase(state.phrase, letter);
      if (count > 0) {
        const newRevealed = [...state.revealedLetters, letter];
        const fullyRevealed = isPhraseFullyRevealed(state.phrase, newRevealed);
        return withPrev({
          ...state,
          revealedLetters: newRevealed,
          guessedLetters: newGuessed,
          roundActive: !fullyRevealed,
          turnPhase: 'postHit',
        });
      }
      // miss — next team
      return withPrev({
        ...state,
        guessedLetters: newGuessed,
        currentTeamIndex: nextTeamIndex(state.currentTeamIndex, state.teams.length, state.eliminatedTeams),
        wheelValue: 0,
        turnPhase: 'spin',
      });
    }

    // ═══ LOSE TURN / NEXT TEAM ═══
    case 'LOSE_TURN': {
      return withPrev({
        ...state,
        currentTeamIndex: nextTeamIndex(state.currentTeamIndex, state.teams.length, state.eliminatedTeams),
        wheelValue: state.roundType === 'accelerated' ? state.wheelValue : 0,
        turnPhase: state.roundType === 'standard' ? 'spin' : 'consonant',
        accTimerActive: false,
        lastSoundEvent: state.roundType === 'standard' ? 'bankrut' : null,
        soundSeq: (state.soundSeq || 0) + 1,
      });
    }

    // R3: Admin confirms team wants to answer — stop timer
    case 'STOP_ACC_TIMER': {
      return withPrev({
        ...state,
        accTimerActive: false,
        turnPhase: 'answering',
      });
    }

    // R3: 3-second timer expired — keep prompt, admin decides
    case 'ACC_TIMER_EXPIRED': {
      return {
        ...state,
        accTimerActive: false,
        turnPhase: 'timerExpired',
      };
    }

    case 'NEXT_TEAM': {
      return withPrev({
        ...state,
        currentTeamIndex: nextTeamIndex(state.currentTeamIndex, state.teams.length, state.eliminatedTeams),
      });
    }

    case 'SET_TEAM': {
      return withPrev({
        ...state,
        currentTeamIndex: action.payload.index,
      });
    }

    // ═══ AUTO-REVEAL (R1 & R5) ═══
    case 'START_AUTO_REVEAL': {
      return withPrev({
        ...state,
        autoRevealActive: true,
        autoRevealIndex: 0,
      });
    }

    case 'STOP_AUTO_REVEAL': {
      return withPrev({ ...state, autoRevealActive: false });
    }

    case 'AUTO_REVEAL_TICK': {
      const order = state.autoRevealOrder || getUniqueLetters(state.phrase);
      const idx = state.autoRevealIndex;
      if (idx >= order.length) {
        return { ...state, autoRevealActive: false, roundActive: false };
      }
      const letter = order[idx];
      const newRevealed = [...state.revealedLetters, letter];
      return {
        ...state,
        revealedLetters: newRevealed,
        autoRevealIndex: idx + 1,
      };
    }

    case 'BUZZ': {
      // Team buzzes — correct answer
      const teamIndex = action.payload.teamIndex;
      const cfg = ROUND_CONFIG[state.round];
      const prize = cfg?.prize || 500;
      return withPrev({
        ...state,
        autoRevealActive: false,
        roundActive: false,
        currentTeamIndex: teamIndex,
        revealedLetters: getUniqueLetters(state.phrase),
        teams: state.teams.map((t, i) =>
          i === teamIndex ? { ...t, roundPoints: t.roundPoints + prize } : t
        ),
      });
    }

    case 'WRONG_BUZZ': {
      // Team buzzed but wrong answer — continue auto-reveal
      return withPrev({
        ...state,
        autoRevealActive: true,
      });
    }

    // ═══ END ROUND ═══
    case 'END_ROUND': {
      // In Superfinał: ALL participants keep their round points (individual scoring)
      // In normal rounds: only the winning team (currentTeamIndex) keeps round points
      const newTeams = state.superfinale
        ? state.teams.map(t => ({
          ...t,
          totalPoints: t.totalPoints + Math.max(0, t.roundPoints),
          roundPoints: 0,
        }))
        : state.teams.map((t, i) => ({
          ...t,
          totalPoints: i === state.currentTeamIndex
            ? t.totalPoints + Math.max(0, t.roundPoints)
            : t.totalPoints,
          roundPoints: 0,
        }));
      const nextRound = state.round + 1;

      // After Round 7 (Superfinał) → final results
      if (state.superfinale) {
        return withPrev({
          ...state,
          stage: 'results',
          teams: newTeams,
          roundActive: false,
        });
      }

      // After Round 6 → Superfinale setup
      if (nextRound > TOTAL_TEAM_ROUNDS) {
        // Find which team won (highest totalPoints)
        let winnerIdx = 0;
        let maxPts = newTeams[0].totalPoints;
        for (let i = 1; i < newTeams.length; i++) {
          if (newTeams[i].totalPoints > maxPts) {
            maxPts = newTeams[i].totalPoints;
            winnerIdx = i;
          }
        }
        return withPrev({
          ...state,
          stage: 'superfinaleSetup',
          teams: newTeams,
          roundActive: false,
          superfinaleWinnerTeam: { ...newTeams[winnerIdx], originalIndex: winnerIdx },
        });
      }

      return withPrev({
        ...state,
        stage: 'roundSetup',
        teams: newTeams,
        round: nextRound,
        roundActive: false,
        phrase: '',
        category: '',
        revealedLetters: [],
        guessedLetters: [],
        wheelValue: 0,
        doubleStakes: false,
        turnPhase: 'spin',
        accTimerActive: false,
      });
    }

    // ═══ START SUPERFINALE ═══
    case 'START_SUPERFINALE': {
      const memberNames = action.payload.members; // array of strings
      const superfinaleTeams = memberNames.map((name, i) => ({
        id: i + 1,
        name,
        members: '',
        totalPoints: 0,
        roundPoints: 0,
      }));
      return withPrev({
        ...state,
        stage: 'roundSetup',
        teams: superfinaleTeams,
        originalTeams: state.teams,
        round: 7,
        currentTeamIndex: 0,
        superfinale: true,
        superfinaleSolverId: null,
        phrase: '',
        category: '',
        revealedLetters: [],
        guessedLetters: [],
        wheelValue: 0,
        doubleStakes: false,
        turnPhase: 'spin',
        accTimerActive: false,
        eliminatedTeams: [],
      });
    }

    case 'CANCEL_ROUND': {
      return withPrev({
        ...state,
        stage: 'roundSetup',
        teams: state.teams.map(t => ({ ...t, roundPoints: 0 })),
        roundActive: false,
        phrase: '',
        category: '',
        revealedLetters: [],
        guessedLetters: [],
        accTimerActive: false,
      });
    }

    case 'RESET_GAME': {
      return { ...INITIAL_STATE };
    }

    case 'UNDO': {
      const history = state._history || [];
      if (history.length === 0) return state;
      const prev = history[history.length - 1];
      return { ...prev, _history: history.slice(0, -1) };
    }

    case '_SYNC': {
      return action.payload;
    }

    default:
      return state;
  }
}

// Persistence
function readSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return null;
}

function writeSavedState(state) {
  const { _history, ...rest } = state;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
}

export function GameProvider({ children, isDisplay = false }) {
  const [state, rawDispatch] = useReducer(gameReducer, INITIAL_STATE, () => {
    const saved = readSavedState();
    return saved || INITIAL_STATE;
  });

  const dispatch = useCallback((action) => {
    rawDispatch(action);
  }, []);

  const undo = useCallback(() => {
    rawDispatch({ type: 'UNDO' });
  }, []);

  // HOST: persist state to localStorage + push to server for audience sync
  useEffect(() => {
    if (!isDisplay) {
      writeSavedState(state);
      // Push to server for cross-device audience sync
      fetch('/api/game-state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state),
      }).catch(() => { /* server might not be available */ });
    }
  }, [state, isDisplay]);

  // DISPLAY: poll server for cross-device sync, fall back to localStorage
  useEffect(() => {
    if (!isDisplay) return;
    let lastRaw = '';
    const tick = async () => {
      try {
        // Try server first (works cross-device)
        const res = await fetch('/api/game-state');
        const raw = await res.text();
        if (raw && raw !== '{}' && raw !== lastRaw) {
          lastRaw = raw;
          rawDispatch({ type: '_SYNC', payload: JSON.parse(raw) });
          return;
        }
      } catch { /* server unavailable, fall back */ }
      // Fallback: localStorage (same browser only)
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw && raw !== lastRaw) {
        lastRaw = raw;
        try { rawDispatch({ type: '_SYNC', payload: JSON.parse(raw) }); } catch { /* */ }
      }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [isDisplay]);

  // Auto-reveal timer for rounds 1 & 5
  useEffect(() => {
    if (isDisplay || !state.autoRevealActive) return;
    // First tick immediately
    dispatch({ type: 'AUTO_REVEAL_TICK' });
    const id = setInterval(() => {
      dispatch({ type: 'AUTO_REVEAL_TICK' });
    }, 2000);
    return () => clearInterval(id);
  }, [state.autoRevealActive, isDisplay, dispatch]);

  // R3: 3-second timer after hit
  useEffect(() => {
    if (isDisplay || !state.accTimerActive) return;
    const id = setTimeout(() => {
      dispatch({ type: 'ACC_TIMER_EXPIRED' });
    }, 3000);
    return () => clearTimeout(id);
  }, [state.accTimerActive, isDisplay, dispatch]);

  return (
    <GameContext.Provider value={{ state, dispatch, undo, isDisplay }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
}

export { POLISH_VOWELS, ROUND_CONFIG, TEAM_COLORS, WHEEL_VALUES, VOWEL_COST, TOTAL_TEAM_ROUNDS };
