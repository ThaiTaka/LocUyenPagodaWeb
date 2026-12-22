import { useEffect, useState } from 'preact/hooks';
import { apply, initialState, type Action, type SeedTopic, type State } from '@/lib/mock/store';

const KEY = 'locuyen-mock-v1';

function load(seed: SeedTopic[]): State {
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

export function useMockStore(seed: SeedTopic[] = []) {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState('');

  useEffect(() => setState(load(seed)), []);

  const dispatch = (action: Action): boolean => {
    try {
      const next = apply(load(seed), action);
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
