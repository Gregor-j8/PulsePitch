import { useCallback, useRef, useState } from 'react';

interface History<T> {
  past: T[];
  present: T;
  future: T[];
}

type Update<T> = (current: T) => T;

const HISTORY_LIMIT = 100;

const pushPresent = <T>(history: History<T>, next: T): History<T> => ({
  past: [...history.past, history.present].slice(-HISTORY_LIMIT),
  present: next,
  future: [],
});

// A gesture (one drag, one typing session) becomes a single undo step: only its first change records history.
export const useDraftHistory = <T>(createInitial: () => T) => {
  const [history, setHistory] = useState<History<T>>(() => ({
    past: [],
    present: createInitial(),
    future: [],
  }));
  const gestureRef = useRef<'idle' | 'pending' | 'recorded'>('idle');

  const commit = useCallback((update: Update<T>) => {
    setHistory((current) => {
      const next = update(current.present);
      return next === current.present ? current : pushPresent(current, next);
    });
  }, []);

  const replace = useCallback((update: Update<T>) => {
    const shouldRecord = gestureRef.current === 'pending';
    if (shouldRecord) gestureRef.current = 'recorded';

    setHistory((current) => {
      const next = update(current.present);
      if (next === current.present) return current;
      return shouldRecord ? pushPresent(current, next) : { ...current, present: next };
    });
  }, []);

  const beginGesture = useCallback(() => {
    gestureRef.current = 'pending';
  }, []);

  const endGesture = useCallback(() => {
    gestureRef.current = 'idle';
  }, []);

  const undo = useCallback(() => {
    setHistory((current) => {
      const previous = current.past[current.past.length - 1];
      if (previous === undefined) return current;
      return { past: current.past.slice(0, -1), present: previous, future: [current.present, ...current.future] };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((current) => {
      const [next, ...rest] = current.future;
      if (next === undefined) return current;
      return { past: [...current.past, current.present], present: next, future: rest };
    });
  }, []);

  return {
    present: history.present,
    commit,
    replace,
    beginGesture,
    endGesture,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
};
