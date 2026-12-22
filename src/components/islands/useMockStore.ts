import { useEffect, useState } from 'preact/hooks';
import { apply, initialState, type Action, type State } from '@/lib/mock/store';
// Imported here so every island starts from the same seed, whichever page is opened first.
import seed from '../../../content/forum.json';

const KEY = 'locuyen-mock-v2';

function load(): State {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved) as State;
  } catch {
    // Storage blocked or corrupted: start from the seed.
  }
  return initialState(seed);
}

function save(state: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private mode: the demo still works until the page is closed.
  }
}

export function useMockStore() {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState('');

  useEffect(() => setState(load()), []);

  const dispatch = (action: Action): boolean => {
    try {
      const next = apply(load(), action);
      save(next);
      setState(next);
      setError('');
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Có lỗi xảy ra.');
      return false;
    }
  };

  const reset = () => {
    const next = initialState(seed);
    save(next);
    setState(next);
  };

  return { state, error, dispatch, reset };
}
