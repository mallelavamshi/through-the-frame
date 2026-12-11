import type { AppEvent, AppState } from './types';

/** Pure app state transitions. Anything not listed leaves the state unchanged (input is ignored mid-transition). */
export function nextState(s: AppState, e: AppEvent): AppState {
  switch (s) {
    case 'intro': return e.type === 'intro-done' ? 'gallery' : s;
    case 'gallery': return e.type === 'click-painting' ? 'entering' : s;
    case 'entering':
      if (e.type === 'transition-done') return 'world';
      if (e.type === 'load-failed') return 'error';
      return s;
    case 'world': return e.type === 'exit' ? 'exiting' : s;
    case 'exiting': return e.type === 'transition-done' ? 'gallery' : s;
    case 'error': return e.type === 'dismiss-error' ? 'gallery' : s;
  }
}
