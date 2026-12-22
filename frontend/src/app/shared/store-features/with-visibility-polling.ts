import { patchState, signalStoreFeature, withHooks, withState } from '@ngrx/signals';
import { EMPTY, fromEvent, interval, map, startWith, Subscription, switchMap } from 'rxjs';

export interface VisibilityPollingState {
  pollingActive: boolean;
  lastPollTick: number;
}

function pollWhenVisible(intervalMs: number) {
  if (typeof document === 'undefined') {
    return EMPTY;
  }
  return fromEvent(document, 'visibilitychange').pipe(
    startWith(null),
    map(() => document.visibilityState === 'visible'),
    switchMap((visible) => (visible ? interval(intervalMs) : EMPTY)),
  );
}

/**
 * Reusable SignalStore trait that polls only while the browser tab is visible
 * (SSR-safe) and automatically unsubscribes on store destroy.
 */
export function withVisibilityPolling(intervalMs: number, onTick: () => void) {
  let sub: Subscription | null = null;

  return signalStoreFeature(
    withState<VisibilityPollingState>({ pollingActive: false, lastPollTick: 0 }),
    withHooks({
      onInit(store) {
        patchState(store, { pollingActive: true });
        sub = pollWhenVisible(intervalMs).subscribe((tick) => {
          patchState(store, { lastPollTick: tick + 1 });
          onTick();
        });
      },
      onDestroy(store) {
        sub?.unsubscribe();
        sub = null;
        patchState(store, { pollingActive: false });
      },
    }),
  );
}
