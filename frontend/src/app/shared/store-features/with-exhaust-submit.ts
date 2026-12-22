import { patchState, signalStoreFeature, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, exhaustMap, Observable, of, pipe, tap } from 'rxjs';

export interface ExhaustSubmitState {
  submitting: boolean;
  submitError: string | null;
}

/**
 * Reusable SignalStore trait combining `rxMethod` + `exhaustMap`
 * to guarantee single-flight submissions (blocks double-clicks until current request finishes).
 */
export function withExhaustSubmit<TInput, TResult>(
  handler: (input: TInput) => Observable<TResult>,
  onSuccess?: (result: TResult) => void,
) {
  return signalStoreFeature(
    withState<ExhaustSubmitState>({ submitting: false, submitError: null }),
    withMethods((store) => ({
      submit: rxMethod<TInput>(
        pipe(
          exhaustMap((payload) => {
            patchState(store, { submitting: true, submitError: null });
            return handler(payload).pipe(
              tap((res) => {
                patchState(store, { submitting: false });
                onSuccess?.(res);
              }),
              catchError((err: unknown) => {
                const msg = err instanceof Error ? err.message : 'Thao tác thất bại';
                patchState(store, { submitting: false, submitError: msg });
                return of(null);
              }),
            );
          }),
        ),
      ),
    })),
  );
}
