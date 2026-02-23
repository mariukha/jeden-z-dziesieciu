import { useCallback, useSyncExternalStore } from 'react';
import allQuestions from '../data/questions.js';

// Module-level state — shared across all components, persists for the session
let _shuffled = null;
let _index = 0;
let _listeners = new Set();

function notify() {
    _listeners.forEach((fn) => fn());
}

function initDeck() {
    if (_shuffled) return;
    _shuffled = [...allQuestions];
    for (let i = _shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [_shuffled[i], _shuffled[j]] = [_shuffled[j], _shuffled[i]];
    }
    _index = 0;
}

function subscribe(listener) {
    initDeck();
    _listeners.add(listener);
    return () => _listeners.delete(listener);
}

function getSnapshot() {
    initDeck();
    return _index;
}

export function useQuestions() {
    const idx = useSyncExternalStore(subscribe, getSnapshot);

    const current = _shuffled?.[idx] || null;

    const next = useCallback(() => {
        if (_shuffled && _index < _shuffled.length - 1) {
            _index++;
            notify();
        }
    }, []);

    const prev = useCallback(() => {
        if (_shuffled && _index > 0) {
            _index--;
            notify();
        }
    }, []);

    return {
        question: current,
        remaining: _shuffled ? _shuffled.length - idx : 0,
        total: _shuffled ? _shuffled.length : 0,
        questionNum: idx + 1,
        next,
        prev,
    };
}
